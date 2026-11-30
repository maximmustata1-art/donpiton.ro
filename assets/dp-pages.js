/* dp-pages.js | Don Piton content pages (agent F)
   - scroll reveal, scramble-in headings (DonPiton.scramble when present), giant-word drift
   - <dp-tabs> (guide), <dp-faq> (search + deep links), <dp-withdrawal> (3-step EU withdrawal function)
   Vanilla ES2020, no dependencies. Everything degrades to plain, readable HTML without JS.
   Reduced motion: no reveal, no scramble, no drift, autoplay videos paused. */
(() => {
  if (window.__dpPagesLoaded) return;
  window.__dpPagesLoaded = true;

  const doc = document;
  const root = doc.documentElement;
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => mqReduce.matches || (window.DonPiton && window.DonPiton.reducedMotion === true);
  const $ = (s, c = doc) => c.querySelector(s);
  const $$ = (s, c = doc) => Array.from(c.querySelectorAll(s));

  /* ---------------------------------------------------------------- reveal */
  function initReveal() {
    const els = $$('[data-dp-reveal]');
    if (!els.length) return;
    if (reduced() || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-in')); return; }
    root.classList.add('dpg-js');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach((e, i) => { e.style.setProperty('--dpg-delay', ((i % 4) * 70) + 'ms'); io.observe(e); });
  }

  /* -------------------------------------------------------------- scramble */
  function initScramble() {
    if (reduced() || !('IntersectionObserver' in window)) return;
    // scoped to the page sections: header/footer [data-dp-scramble] spans are dp-global's hover decode
    const els = $$('.dpg [data-dp-scramble]').filter((e) => !e.dataset.dpgScrambleReady);
    if (!els.length) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        const fn = window.DonPiton && window.DonPiton.scramble;
        const vis = en.target.querySelector('[aria-hidden]');
        if (typeof fn === 'function' && vis) fn(vis, vis.dataset.text, { duration: 900, mode: 'in' });
      });
    }, { threshold: 0.4 });
    els.forEach((el) => {
      if (!(window.DonPiton && typeof window.DonPiton.scramble === 'function')) return;
      const text = el.textContent.trim().replace(/\s+/g, ' ');
      if (!text) return;
      el.dataset.dpgScrambleReady = '1';
      // screen readers get the real text; the animated copy is aria-hidden
      el.innerHTML = '';
      const sr = doc.createElement('span'); sr.className = 'dpg-sr'; sr.textContent = text;
      const vis = doc.createElement('span'); vis.setAttribute('aria-hidden', 'true'); vis.dataset.text = text; vis.textContent = text;
      el.append(sr, vis);
      io.observe(el);
    });
  }

  /* ----------------------------------------------------------- giant drift */
  function initDrift() {
    const words = $$('[data-dp-drift]');
    if (!words.length || reduced()) return;
    let ticking = false;
    const update = () => {
      ticking = false;
      const vh = window.innerHeight;
      words.forEach((w) => {
        const r = w.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        const d = r.top + r.height / 2 - vh / 2;
        w.style.setProperty('--dpg-k', String(0.11 * Number(w.dataset.dpDrift || 1)));
        w.style.setProperty('--dpg-d', d.toFixed(1));
      });
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();
  }

  /* ----------------------------------------------------- reduced-motion video */
  function initVideos() {
    const apply = () => {
      if (!reduced()) return;
      $$('.dpg video').forEach((v) => { v.removeAttribute('autoplay'); v.pause(); v.controls = true; });
    };
    apply();
    if (mqReduce.addEventListener) mqReduce.addEventListener('change', apply);
  }

  /* ----------------------------------------------------------- copy link */
  function initCopy() {
    doc.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-dp-copy]');
      if (!b) return;
      const done = b.dataset.done || 'Copiat';
      try { await navigator.clipboard.writeText(b.dataset.dpCopy || location.href); } catch (_) { return; }
      if (window.DonPiton && window.DonPiton.toast) window.DonPiton.toast(done);
      else { const t = b.textContent; b.textContent = done; setTimeout(() => { b.textContent = t; }, 1800); }
    });
  }

  /* ---------------------------------------------------------------- <dp-tabs> */
  class DpTabs extends HTMLElement {
    connectedCallback() {
      this.tabs = $$('[role="tab"]', this);
      this.panels = this.tabs.map((t) => doc.getElementById(t.getAttribute('aria-controls')));
      if (!this.tabs.length) return;
      this.tabs.forEach((t, i) => {
        t.addEventListener('click', () => this.select(i, true));
        t.addEventListener('keydown', (e) => {
          const n = this.tabs.length; let j = null;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % n;
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + n) % n;
          else if (e.key === 'Home') j = 0;
          else if (e.key === 'End') j = n - 1;
          if (j === null) return;
          e.preventDefault(); this.select(j, true); this.tabs[j].focus();
        });
      });
      const fromHash = this.panels.findIndex((p) => p && ('#' + p.id) === location.hash);
      this.select(fromHash >= 0 ? fromHash : 0, false);
      window.addEventListener('hashchange', () => {
        const k = this.panels.findIndex((p) => p && ('#' + p.id) === location.hash);
        if (k >= 0) this.select(k, false);
      });
    }
    select(i, updateHash) {
      this.tabs.forEach((t, k) => {
        const on = k === i;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        if (this.panels[k]) this.panels[k].hidden = !on;
      });
      if (updateHash && this.panels[i] && history.replaceState) history.replaceState(null, '', '#' + this.panels[i].id);
    }
  }
  if (!customElements.get('dp-tabs')) customElements.define('dp-tabs', DpTabs);

  /* ---------------------------------------------------------------- <dp-faq> */
  class DpFaq extends HTMLElement {
    connectedCallback() {
      this.qs = $$('details.dpg-q', this);
      this.input = $('[data-faq-search]', this);
      this.empty = $('[data-faq-empty]', this);
      this.live = $('[data-faq-live]', this);
      if (this.input) this.input.addEventListener('input', () => this.filter());
      const open = (hash) => {
        if (!hash || hash.length < 2) return;
        let t = null; try { t = doc.getElementById(decodeURIComponent(hash.slice(1))); } catch (_) { /* ignore */ }
        if (t && t.matches('details')) { t.open = true; t.scrollIntoView({ block: 'start' }); }
      };
      open(location.hash);
      window.addEventListener('hashchange', () => open(location.hash));
    }
    filter() {
      const q = this.input.value.trim().toLowerCase();
      let shown = 0;
      this.qs.forEach((d) => {
        const hit = !q || d.textContent.toLowerCase().includes(q);
        d.hidden = !hit; if (hit) shown++;
        if (q && hit) d.open = true;
      });
      $$('.dpg-faq-group', this).forEach((g) => { g.hidden = !$$('details.dpg-q:not([hidden])', g).length; });
      if (this.empty) this.empty.hidden = shown > 0;
      if (this.live) this.live.textContent = q ? String(shown) : '';
    }
  }
  if (!customElements.get('dp-faq')) customElements.define('dp-faq', DpFaq);

  /* ---------------------------------------------------------- <dp-withdrawal> */
  const STORE_KEY = 'dp-withdrawal-ack';
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const fmtDate = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : (v || ''); };

  class DpWithdrawal extends HTMLElement {
    connectedCallback() {
      this.form = this.closest('form') || $('form', this);
      this.s1 = $('[data-wd-step="1"]', this);
      this.s2 = $('[data-wd-step="2"]', this);
      this.s3 = $('[data-wd-step="3"]', this);
      this.inds = $$('[data-wd-ind]', this);
      this.posted = this.dataset.posted === 'true';
      if (this.posted) { this.showAck(); return; }
      if (!this.form || !this.s2) return;
      this.s2.hidden = true;
      this.s1.hidden = false;
      this.setInd(1);
      $('[data-wd-next]', this).addEventListener('click', () => this.next());
      $('[data-wd-back]', this).addEventListener('click', () => this.go(1));
      this.form.addEventListener('submit', (e) => {
        if (this.s2.hidden) { e.preventDefault(); this.next(); return; } // Enter key on step 1
        this.prepareSubmit();                                            // step 2: genuine submit
        const endpoint = (this.dataset.ackEndpoint || '').trim();
        if (!endpoint || this.sending) return;                          // plain Shopify contact form
        e.preventDefault();
        this.sending = true;
        const btn = $('button[type="submit"]', this); if (btn) btn.disabled = true;
        this.sendCopy(endpoint).finally(() => { HTMLFormElement.prototype.submit.call(this.form); });
      });
      const email = $('[name="contact[email]"]', this);
      const dt = $('[data-wd-date]', this);
      if (dt) dt.max = new Date().toISOString().slice(0, 10);
      if (email && !email.value && this.dataset.email) email.value = this.dataset.email;
    }
    fields() {
      return $$('[data-wd-field]', this.s1).map((el) => ({
        key: el.name, label: el.dataset.label || el.name,
        value: (el.type === 'date' ? fmtDate(el.value) : el.value).trim(),
        raw: el.value.trim(), optional: el.required === false,
      }));
    }
    setInd(n) { this.inds.forEach((li) => { if (Number(li.dataset.wdInd) === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); }); }
    go(n) {
      this.s1.hidden = n !== 1; this.s2.hidden = n !== 2;
      this.setInd(n);
      const target = $('[data-wd-focus]', n === 1 ? this.s1 : this.s2);
      if (target) { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); target.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); }
    }
    next() {
      const required = $$('[data-wd-field]', this.s1);
      for (const el of required) {
        if (!el.checkValidity()) { el.reportValidity(); el.setAttribute('aria-invalid', 'true'); return; }
        el.removeAttribute('aria-invalid');
      }
      const list = $('[data-wd-summary]', this);
      list.innerHTML = '';
      this.fields().forEach((f) => {
        const row = doc.createElement('div'); row.className = 'dpg-sum__row';
        const dt = doc.createElement('dt'); dt.textContent = f.label;
        const dd = doc.createElement('dd'); dd.textContent = f.value || '—';
        row.append(dt, dd); list.append(row);
      });
      const late = $('[data-wd-late]', this);
      if (late) {
        const d = $('[data-wd-date]', this);
        const diff = d && d.value ? (Date.now() - new Date(d.value + 'T00:00:00').getTime()) / 86400000 : 0;
        late.hidden = !(diff > 14);
      }
      this.go(2);
    }
    prepareSubmit() {
      const now = new Date();
      const sent = stamp(now);
      const decl = this.dataset.declaration || '';
      const f = this.fields();
      const lines = [
        (this.dataset.title || 'Retragere din contract').toUpperCase(),
        ...f.map((x) => `${x.label}: ${x.value || '-'}`),
        '', decl, '', `${this.dataset.sentLabel || 'Trimis la'}: ${sent}`,
      ];
      const set = (sel, v) => { const el = $(sel, this); if (el) el.value = v; };
      set('[data-wd-body]', lines.join('\n'));
      set('[data-wd-declaration]', decl);
      set('[data-wd-sent]', sent);
      try { sessionStorage.setItem(STORE_KEY, JSON.stringify({ sent, fields: f.map(({ label, value }) => ({ label, value })), decl })); } catch (_) { /* storage blocked: ack falls back to server time */ }
    }
    /* EU art. 11a: durable-medium acknowledgement. Posts the same content to an email-copy
       service (Formspree-style JSON endpoint); never blocks the Shopify submission. */
    sendCopy(endpoint) {
      const f = this.fields();
      const fd = new FormData();
      const email = (f.find((x) => x.key === 'contact[email]') || {}).value || '';
      fd.append('email', email); fd.append('_replyto', email);
      fd.append('_subject', this.dataset.title || 'Retragere din contract');
      fd.append('message', ($('[data-wd-body]', this) || {}).value || '');
      const ctl = 'AbortController' in window ? new AbortController() : null;
      const t = setTimeout(() => ctl && ctl.abort(), 8000);
      return fetch(endpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined })
        .then((r) => { if (r.ok) this.markEmailed(); })
        .catch(() => { /* service down: the shop still receives the request; on-screen ack + print remain */ })
        .finally(() => clearTimeout(t));
    }
    markEmailed() {
      try { const d = JSON.parse(sessionStorage.getItem(STORE_KEY) || 'null'); if (d) { d.emailed = true; sessionStorage.setItem(STORE_KEY, JSON.stringify(d)); } } catch (_) { /* ignore */ }
    }
    showAck() {
      if (this.s1) this.s1.hidden = true;
      if (this.s2) this.s2.hidden = true;
      this.setInd(3);
      let data = null; try { data = JSON.parse(sessionStorage.getItem(STORE_KEY) || 'null'); } catch (_) { /* ignore */ }
      const list = $('[data-wd-ack-summary]', this);
      const time = $('[data-wd-ack-time]', this);
      if (data && list) {
        list.innerHTML = '';
        data.fields.forEach((f) => {
          const row = doc.createElement('div'); row.className = 'dpg-sum__row';
          const dt = doc.createElement('dt'); dt.textContent = f.label;
          const dd = doc.createElement('dd'); dd.textContent = f.value || '—';
          row.append(dt, dd); list.append(row);
        });
        const decl = $('[data-wd-ack-decl]', this); if (decl && data.decl) decl.textContent = data.decl;
        if (time && data.sent) time.textContent = data.sent;
        const mail = $('[data-wd-ack-email]', this); if (mail && data.emailed) mail.hidden = false;
      } else {
        const fb = $('[data-wd-ack-nodata]', this); if (fb) fb.hidden = false;
        if (list) list.hidden = true;
      }
      const h = $('[data-wd-focus]', this);
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      const pr = $('[data-wd-print]', this);
      if (pr) pr.addEventListener('click', () => window.print());
    }
  }
  if (!customElements.get('dp-withdrawal')) customElements.define('dp-withdrawal', DpWithdrawal);

  /* ------------------------------------------------------------------ boot */
  function boot() { const f = $('[data-dp-focus]'); if (f) f.focus({ preventScroll: false }); initReveal(); initScramble(); initDrift(); initVideos(); initCopy(); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
  // theme editor: re-run when a section is (re)loaded
  doc.addEventListener('shopify:section:load', () => { initReveal(); initScramble(); initDrift(); });
})();
