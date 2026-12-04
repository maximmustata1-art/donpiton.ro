/* Don Piton — collection / search / 404 behaviours: filter sheet, AJAX filtering via Section Rendering API, sort, 404 scramble.
   Idempotent (loaded by several sections). Vanilla ES2020.
   Without JavaScript the same controls submit a plain GET form (see dp-product-filters.liquid). */
(() => {
  if (window.__dpCollectionLoaded) return;
  window.__dpCollectionLoaded = true;

  const TIMEOUT_MS = 10000;
  const reduced = () => window.DonPiton ? !!window.DonPiton.reducedMotion : matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const here = () => location.pathname + location.search;

  function init(root) {
    if (root.__dpInit) return;
    root.__dpInit = true;
    const sectionId = root.dataset.sectionId;
    let controller = null;
    let rendered = here(); // URL whose results are on screen; popstate only reloads when it differs

    /* focus: 'filter' = the filter button, 'sort' = the sort select, 'grid' = the results */
    function placeFocus(target) {
      let el = null;
      if (target === 'filter') el = $('[data-dp-fsheet-open]', root);
      else if (target === 'sort') el = $('[data-dp-sort]', root);
      if (!el) el = $('[data-dp-grid]', root);
      if (el) el.focus({ preventScroll: true });
    }

    function announce() {
      const live = $('[data-dp-live]', root);
      const body = $('[data-dp-col-body]', root);
      if (!live || !body) return;
      // clear first so the same text twice in a row is still announced
      live.textContent = '';
      window.setTimeout(() => { live.textContent = body.dataset.dpLiveText || ''; }, 60);
    }

    async function load(url, opts = {}) {
      const { push = true, focus = null, scroll = false } = opts;
      if (controller) controller.abort();
      const ctl = new AbortController();
      controller = ctl;
      const timer = window.setTimeout(() => ctl.abort(), TIMEOUT_MS);
      const clean = new URL(url, location.origin);
      clean.searchParams.delete('section_id');
      const u = new URL(clean.toString());
      u.searchParams.set('section_id', sectionId);
      root.classList.add('is-loading');
      root.setAttribute('aria-busy', 'true');
      try {
        const res = await fetch(u.toString(), { headers: { 'X-Requested-With': 'fetch' }, signal: ctl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const html = await res.text();
        if (ctl !== controller) return; // a newer request owns the screen
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const fresh = doc.querySelector(`[data-section-id="${sectionId}"][data-dp-collection]`) || doc.querySelector('[data-dp-collection]');
        const body = $('[data-dp-col-body]', root);
        const freshBody = fresh && $('[data-dp-col-body]', fresh);
        if (!body || !freshBody) throw new Error('no body');
        body.replaceChildren(...Array.from(freshBody.childNodes));
        if (freshBody.dataset.dpLiveText != null) body.dataset.dpLiveText = freshBody.dataset.dpLiveText;
        else delete body.dataset.dpLiveText;
        const count = $('[data-dp-count]', root);
        const fcount = $('[data-dp-count]', fresh);
        if (count && fcount && !body.contains(count)) count.textContent = fcount.textContent;
        const path = clean.pathname + clean.search;
        if (push && path !== here()) history.pushState({ dpFilter: true }, '', path);
        rendered = path;
        bind();
        announce();
        if (scroll || root.dataset.dpScrollto === 'true') root.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
        if (focus) placeFocus(focus);
      } catch (e) {
        if (ctl !== controller) return; // superseded by a newer request, which handles the screen
        location.href = clean.pathname + clean.search; // timeout, network or server error: normal navigation
      } finally {
        window.clearTimeout(timer);
        if (ctl === controller) {
          controller = null;
          root.classList.remove('is-loading');
          root.removeAttribute('aria-busy');
        }
      }
    }

    function formUrl(form) {
      const fd = new FormData(form);
      const params = new URLSearchParams();
      for (const [k, v] of fd.entries()) { if (v !== '' && v != null) params.append(k, v); }
      // the store's default order needs no parameter; keeps URLs (and "clear all") clean
      const sort = $('[data-dp-sort]', root);
      if (sort && sort.dataset.dpDefaultSort && params.get('sort_by') === sort.dataset.dpDefaultSort) params.delete('sort_by');
      return (form.getAttribute('action') || location.pathname) + (params.toString() ? '?' + params.toString() : '');
    }

    function bind() {
      const dlg = $('[data-dp-fsheet]', root);
      const sheetForm = dlg && $('[data-dp-filter-form]', dlg);
      const form = sheetForm || $('[data-dp-filter-form]', root);
      const openBtn = $('[data-dp-fsheet-open]', root);
      const sort = $('[data-dp-sort]', root);

      if (dlg && openBtn) {
        const closeSheet = () => {
          dlg.classList.remove('is-open');
          const done = () => { if (dlg.open) dlg.close(); };
          if (reduced()) done(); else window.setTimeout(done, 520);
        };
        openBtn.addEventListener('click', () => {
          if (dlg.open) return;
          dlg.showModal();
          if (window.DonPiton) window.DonPiton.lockScroll(true);
          requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.add('is-open')));
        });
        const closeBtn = $('[data-dp-fsheet-close]', dlg);
        if (closeBtn) closeBtn.addEventListener('click', closeSheet);
        dlg.addEventListener('click', (e) => { if (e.target === dlg) closeSheet(); });
        dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(); });
        dlg.addEventListener('close', () => {
          dlg.classList.remove('is-open');
          if (window.DonPiton) window.DonPiton.lockScroll(false);
          if (openBtn.isConnected) openBtn.focus();
        });
        if (sheetForm) sheetForm.addEventListener('submit', (e) => { e.preventDefault(); closeSheet(); load(formUrl(sheetForm), { focus: 'filter' }); });
      }
      if (sort) sort.addEventListener('change', () => {
        let url;
        if (form) url = formUrl(form);
        else { const u = new URL(location.href); u.searchParams.set('sort_by', sort.value); u.searchParams.delete('page'); url = u.pathname + u.search; }
        load(url, { focus: 'sort' });
      });
      $$('[data-dp-filter-link], [data-dp-pager] a', root).forEach((a) => a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        const isPager = !!a.closest('[data-dp-pager]');
        load(a.href, isPager ? { focus: 'grid', scroll: true } : { focus: 'filter' });
      }));
    }

    const onPop = () => {
      if (!root.isConnected) return;
      if (here() === rendered) return; // hash-only navigation (e.g. skip link): nothing to reload
      load(here(), { push: false });
    };
    bind();
    window.addEventListener('popstate', onPop);
    root.__dpTeardown = () => {
      window.removeEventListener('popstate', onPop);
      if (controller) controller.abort();
      controller = null;
      const dlg = $('[data-dp-fsheet]', root);
      if (dlg && dlg.open) dlg.close();
    };
  }

  /* 404: glyph scramble on the headline using the shared helper (no-op under reduced motion). */
  function scramble404() {
    const el = $('[data-dp-404] [data-dp-scramble]');
    if (!el || !window.DonPiton || !window.DonPiton.scramble || reduced()) return;
    window.DonPiton.scramble(el, el.textContent, { duration: 1100, mode: 'in' });
  }

  function boot() { $$('[data-dp-collection]').forEach(init); scramble404(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  document.addEventListener('shopify:section:load', boot);
  document.addEventListener('shopify:section:unload', (e) => {
    $$('[data-dp-collection]', e.target).forEach((root) => { if (root.__dpTeardown) root.__dpTeardown(); });
  });
})();
