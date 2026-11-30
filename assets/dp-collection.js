/* Don Piton — collection / search / 404 behaviours: filter sheet, AJAX filtering via Section Rendering API, sort, 404 scramble.
   Idempotent (loaded by several sections). Vanilla ES2020. */
(() => {
  if (window.__dpCollectionLoaded) return;
  window.__dpCollectionLoaded = true;

  const reduced = () => window.DonPiton ? !!window.DonPiton.reducedMotion : matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  function init(root) {
    if (root.__dpInit) return; root.__dpInit = true;
    const sectionId = root.dataset.sectionId;

    async function load(url, push = true) {
      root.classList.add('is-loading');
      const u = new URL(url, location.origin);
      u.searchParams.set('section_id', sectionId);
      try {
        const res = await fetch(u.toString(), { headers: { 'X-Requested-With': 'fetch' } });
        if (!res.ok) throw new Error(res.status);
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const fresh = doc.querySelector(`[data-section-id="${sectionId}"][data-dp-collection]`) || doc.querySelector('[data-dp-collection]');
        const body = $('[data-dp-col-body]', root), freshBody = fresh && $('[data-dp-col-body]', fresh);
        if (!freshBody) throw new Error('no body');
        body.replaceChildren(...Array.from(freshBody.childNodes));
        const count = $('[data-dp-count]', root), fcount = $('[data-dp-count]', fresh);
        if (count && fcount && !body.contains(count)) count.textContent = fcount.textContent;
        const clean = new URL(url, location.origin); clean.searchParams.delete('section_id');
        if (push) history.pushState({ dpFilter: true }, '', clean.pathname + clean.search);
        bind();
        if (root.dataset.dpScrollto === 'true') root.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
      } catch (e) {
        location.href = url; // graceful fallback: normal navigation
        return;
      } finally { root.classList.remove('is-loading'); }
    }

    function formUrl(form) {
      const fd = new FormData(form);
      const params = new URLSearchParams();
      for (const [k, v] of fd.entries()) { if (v !== '' && v != null) params.append(k, v); }
      const sort = $('[data-dp-sort]', root);
      if (sort && sort.value) params.set('sort_by', sort.value);
      return (form.getAttribute('action') || location.pathname) + '?' + params.toString();
    }

    function bind() {
      const dlg = $('[data-dp-fsheet]', root);
      const form = $('[data-dp-filter-form]', root);
      const openBtn = $('[data-dp-fsheet-open]', root);
      const sort = $('[data-dp-sort]', root);

      if (dlg && openBtn) {
        const closeSheet = () => {
          dlg.classList.remove('is-open');
          const done = () => { if (dlg.open) dlg.close(); };
          if (reduced()) done(); else setTimeout(done, 520);
        };
        openBtn.addEventListener('click', () => {
          dlg.showModal();
          if (window.DonPiton) window.DonPiton.lockScroll(true);
          requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.add('is-open')));
        });
        $('[data-dp-fsheet-close]', dlg).addEventListener('click', closeSheet);
        dlg.addEventListener('click', (e) => { if (e.target === dlg) closeSheet(); });
        dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(); });
        dlg.addEventListener('close', () => { dlg.classList.remove('is-open'); if (window.DonPiton) window.DonPiton.lockScroll(false); openBtn.focus(); });
        if (form) form.addEventListener('submit', (e) => { e.preventDefault(); closeSheet(); load(formUrl(form)); });
      }
      if (sort) sort.addEventListener('change', () => {
        const url = form ? formUrl(form) : (() => { const u = new URL(location.href); u.searchParams.set('sort_by', sort.value); u.searchParams.delete('page'); return u.pathname + u.search; })();
        load(url);
      });
      $$('[data-dp-filter-link], [data-dp-pager] a', root).forEach((a) => a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
        e.preventDefault(); load(a.href);
        if (a.closest('[data-dp-pager]')) root.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
      }));
    }
    bind();
    window.addEventListener('popstate', () => load(location.pathname + location.search, false));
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
})();
