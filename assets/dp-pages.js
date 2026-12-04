/* dp-pages.js | don piton content pages
   - scroll reveal, scramble-in headings (DonPiton.scramble when present), giant-word drift
   - <dp-tabs> (guide), <dp-faq> (search + deep links), <dp-withdrawal> (EU withdrawal function)
   - form drafts kept across a server-side error, copy-link button
   Vanilla ES2020, no dependencies. Everything degrades to plain, readable HTML without JS.
   Reduced motion: no reveal, no scramble, no drift (looping films are handled by dp-global). */
(() => {
  if (window.__dpPagesLoaded) return;
  window.__dpPagesLoaded = true;

  const doc = document;
  const root = doc.documentElement;
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => mqReduce.matches || (window.DonPiton && window.DonPiton.reducedMotion === true);
  const $ = (s, c = doc) => c.querySelector(s);
  const $$ = (s, c = doc) => Array.from(c.querySelectorAll(s));
  const store = {
    get(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (_) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* storage blocked: nothing to keep */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch (_) { /* ignore */ } },
  };
  const toast = (msg) => { if (msg && window.DonPiton && typeof window.DonPiton.toast === 'function') window.DonPiton.toast(msg); };

  /* ---------------------------------------------------------------- reveal */
  let revealIO = null;
  function initReveal() {
    const els = $$('.dpg [data-dp-reveal]:not(.is-in)');
    if (!els.length) return;
    if (reduced() || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-in')); return; }
    root.classList.add('dpg-js');
    if (!revealIO) {
      revealIO = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          en.target.classList.add('is-in');
          revealIO.unobserve(en.target);
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    }
    els.forEach((e, i) => { e.style.setProperty('--dpg-delay', ((i % 4) * 70) + 'ms'); revealIO.observe(e); });
  }

  /* -------------------------------------------------------------- scramble */
  let scrambleIO = null;
  function initScramble() {
    if (reduced() || !('IntersectionObserver' in window)) return;
    const fn = window.DonPiton && window.DonPiton.scramble;
    if (typeof fn !== 'function') return;
    // scoped to the page sections: header/footer [data-dp-scramble] spans are dp-global's hover decode
    const els = $$('.dpg [data-dp-scramble]').filter((e) => !e.dataset.dpgScrambleReady);
    if (!els.length) return;
    if (!scrambleIO) {
      scrambleIO = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          scrambleIO.unobserve(en.target);
          const vis = en.target.querySelector('[aria-hidden]');
          if (vis) window.DonPiton.scramble(vis, vis.dataset.text, { duration: 900, mode: 'in' });
        });
      }, { threshold: 0.4 });
    }
    els.forEach((el) => {
      const text = el.textContent.trim().replace(/\s+/g, ' ');
      if (!text) return;
      el.dataset.dpgScrambleReady = '1';
      // screen readers get the real text; the animated copy is aria-hidden. The element keeps its own lang attribute.
      el.textContent = '';
      const sr = doc.createElement('span'); sr.className = 'dpg-sr'; sr.textContent = text;
      const vis = doc.createElement('span'); vis.setAttribute('aria-hidden', 'true'); vis.dataset.text = text; vis.textContent = text;
      el.append(sr, vis);
      scrambleIO.observe(el);
    });
  }

  /* ----------------------------------------------------------- giant drift */
  // One scroll listener for the whole page; the word list is re-read after the theme editor reloads a section.
  let driftWords = [];
  let driftTicking = false;
  let driftBound = false;
  function driftUpdate() {
    driftTicking = false;
    const vh = window.innerHeight;
    driftWords.forEach((w) => {
      if (!w.isConnected) return;
      const r = w.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const d = r.top + r.height / 2 - vh / 2;
      w.style.setProperty('--dpg-k', String(0.11 * Number(w.dataset.dpDrift || 1)));
      w.style.setProperty('--dpg-d', d.toFixed(1));
    });
  }
  function driftRequest() { if (!driftTicking && driftWords.length && !reduced()) { driftTicking = true; requestAnimationFrame(driftUpdate); } }
  function initDrift() {
    driftWords = $$('[data-dp-drift]');
    if (!driftWords.length || reduced()) return;
    if (!driftBound) {
      driftBound = true;
      window.addEventListener('scroll', driftRequest, { passive: true });
      window.addEventListener('resize', driftRequest, { passive: true });
    }
    driftUpdate();
  }

  /* ----------------------------------------------------------- copy link */
  function initCopy() {
    doc.addEventListener('click', async (e) => {
      const b = e.target.closest('.dpg [data-dp-copy]');
      if (!b) return;
      const value = b.dataset.dpCopy || location.href;
      try {
        if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('no clipboard');
        await navigator.clipboard.writeText(value);
        toast(b.dataset.done);
      } catch (_) {
        // clipboard refused: show the link in a selected field so it can be copied by hand
        let field = b.parentElement && b.parentElement.querySelector('[data-dp-copy-field]');
        if (!field) {
          field = doc.createElement('input');
          field.type = 'text'; field.readOnly = true; field.className = 'dpg-input dpg-copyfield';
          field.setAttribute('data-dp-copy-field', '');
          if (b.dataset.fieldLabel) field.setAttribute('aria-label', b.dataset.fieldLabel);
          b.insertAdjacentElement('afterend', field);
        }
        field.value = value;
        field.focus(); field.select();
        toast(b.dataset.manual);
      }
    });
  }

  /* ------------------------------------------------- form drafts (errors) */
  // Shopify re-renders a form after a server-side error without the custom fields the customer typed.
  // The values are kept in sessionStorage for this tab only and restored when the error page loads.
  const DRAFT = 'dp-form-draft:';
  const draftFields = (scope) => $$('input[name], textarea[name], select[name]', scope)
    .filter((el) => !['hidden', 'password', 'checkbox', 'radio', 'submit', 'button'].includes(el.type));
  function saveDraft(key, scope) {
    const data = {};
    draftFields(scope).forEach((el) => { if (el.value) data[el.name] = el.value; });
    store.set(DRAFT + key, data);
  }
  function restoreDraft(key, scope) {
    const data = store.get(DRAFT + key);
    if (!data) return;
    draftFields(scope).forEach((el) => {
      if (!(el.name in data)) return;
      if (el.tagName === 'SELECT') { if (!el.value) el.value = data[el.name]; return; }
      if (!el.value) el.value = data[el.name];
    });
  }
  function initDrafts() {
    $$('[data-dp-persist]').forEach((box) => {
      if (box.dataset.dpPersistReady) return;
      box.dataset.dpPersistReady = '1';
      const form = box.closest('form');
      const key = box.dataset.dpPersist;
      if (!form || !key) return;
      if (box.dataset.posted === 'true') { store.del(DRAFT + key); return; }
      if (box.dataset.errors === 'true') restoreDraft(key, form);
      form.addEventListener('submit', () => saveDraft(key, form));
    });
  }

  /* ---------------------------------------------------------------- <dp-tabs> */
  class DpTabs extends HTMLElement {
    connectedCallback() {
      this.tabs = $$('[role="tab"]', this);
      this.panels = this.tabs.map((t) => doc.getElementById(t.getAttribute('aria-controls')));
      if (!this.tabs.length) return;
      this.ac = new AbortController();
      const opt = { signal: this.ac.signal };
      this.tabs.forEach((t, i) => {
        t.addEventListener('click', () => this.select(i, true), opt);
        t.addEventListener('keydown', (e) => {
          const n = this.tabs.length; let j = null;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % n;
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + n) % n;
          else if (e.key === 'Home') j = 0;
          else if (e.key === 'End') j = n - 1;
          if (j === null) return;
          e.preventDefault(); this.select(j, true); this.tabs[j].focus();
        }, opt);
      });
      const fromHash = this.indexOf(location.hash);
      this.select(fromHash >= 0 ? fromHash : 0, false);
      window.addEventListener('hashchange', () => { const k = this.indexOf(location.hash); if (k >= 0) this.select(k, false); }, opt);
    }
    disconnectedCallback() { if (this.ac) this.ac.abort(); }
    indexOf(hash) { return this.panels.findIndex((p) => p && ('#' + p.id) === hash); }
    selectPanel(panel) { const k = this.panels.indexOf(panel); if (k >= 0) this.select(k, false); }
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
      this.byFilter = new Set();
      this.ac = new AbortController();
      const opt = { signal: this.ac.signal };
      const box = $('[data-faq-search-box]', this);
      if (box) box.hidden = false; // the search only works with JavaScript
      if (this.input) this.input.addEventListener('input', () => this.filter(), opt);
      const open = (hash) => {
        if (!hash || hash.length < 2) return;
        let t = null; try { t = doc.getElementById(decodeURIComponent(hash.slice(1))); } catch (_) { /* malformed hash */ }
        if (t && t.matches('details')) { t.open = true; t.scrollIntoView({ block: 'start' }); }
      };
      open(location.hash);
      window.addEventListener('hashchange', () => open(location.hash), opt);
    }
    disconnectedCallback() { if (this.ac) this.ac.abort(); }
    countText(n) {
      let cat = 'other';
      try { cat = new Intl.PluralRules(root.lang || 'ro').select(n); } catch (_) { cat = n === 1 ? 'one' : 'other'; }
      const tpl = this.dataset['count' + cat.charAt(0).toUpperCase() + cat.slice(1)] || this.dataset.countOther || '[[count]]';
      return tpl.replace(/\[\[count\]\]/g, String(n));
    }
    filter() {
      const q = this.input.value.trim().toLowerCase();
      let shown = 0;
      this.qs.forEach((d) => {
        const hit = !q || d.textContent.toLowerCase().includes(q);
        d.hidden = !hit; if (hit) shown++;
        if (q && hit && !d.open) { d.open = true; this.byFilter.add(d); }
        // close what the search opened once it no longer matches or the search is cleared
        if ((!q || !hit) && this.byFilter.has(d)) { d.open = false; this.byFilter.delete(d); }
      });
      $$('.dpg-faq-group', this).forEach((g) => { g.hidden = !$$('details.dpg-q:not([hidden])', g).length; });
      if (this.empty) this.empty.hidden = !q || shown > 0;
      if (this.live) this.live.textContent = q ? this.countText(shown) : '';
    }
  }
  if (!customElements.get('dp-faq')) customElements.define('dp-faq', DpFaq);

  /* ---------------------------------------------------------- <dp-withdrawal> */
  const ACK_KEY = 'dp-withdrawal-ack';
  const DRAFT_KEY = 'withdrawal';
  const pad = (n) => String(n).padStart(2, '0');
  const tz = (d) => { const o = -d.getTimezoneOffset(); const s = o >= 0 ? '+' : '-'; const a = Math.abs(o); return `UTC${s}${pad(Math.floor(a / 60))}:${pad(a % 60)}`; };
  const stamp = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} (${tz(d)})`;
  const fmtDate = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : (v || ''); };
  const rowsInto = (list, fields) => {
    list.textContent = '';
    fields.forEach((f) => {
      const row = doc.createElement('div'); row.className = 'dpg-sum__row';
      const dt = doc.createElement('dt'); dt.textContent = f.label;
      const dd = doc.createElement('dd'); dd.textContent = f.value || '—';
      row.append(dt, dd); list.append(row);
    });
  };

  class DpWithdrawal extends HTMLElement {
    connectedCallback() {
      if (this.ac) this.ac.abort();
      this.ac = new AbortController();
      const opt = { signal: this.ac.signal };
      this.form = this.closest('form') || $('form', this);
      this.s1 = $('[data-wd-step="1"]', this);
      this.s2 = $('[data-wd-step="2"]', this);
      this.inds = $$('[data-wd-ind]', this);
      $$('[data-wd-js]', this).forEach((el) => { el.hidden = false; });
      if (this.dataset.posted === 'true') { this.showAck(opt); return; }
      if (!this.form || !this.s1 || !this.s2) return;
      // With JavaScript the review step is the confirmation, so the no-JS checkbox goes away.
      $$('[data-wd-nojs]', this).forEach((el) => el.remove());
      if (this.dataset.errors === 'true') restoreDraft(DRAFT_KEY, this.s1);
      this.go(1, false);
      const next = $('[data-wd-next]', this);
      const back = $('[data-wd-back]', this);
      if (next) next.addEventListener('click', () => this.next(), opt);
      if (back) back.addEventListener('click', () => this.go(1, true), opt);
      this.form.addEventListener('submit', (e) => this.onSubmit(e), opt);
      const dt = $('[data-wd-date]', this);
      if (dt) dt.max = new Date().toISOString().slice(0, 10);
    }
    disconnectedCallback() { if (this.ac) this.ac.abort(); }
    fields() {
      return $$('[data-wd-field]', this.s1).map((el) => ({
        key: el.name, label: el.dataset.label || el.name,
        value: (el.type === 'date' ? fmtDate(el.value) : el.value).trim() || el.dataset.empty || '',
      }));
    }
    setInd(n) { this.inds.forEach((li) => { if (Number(li.dataset.wdInd) === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); }); }
    go(n, moveFocus) {
      this.s1.hidden = n !== 1; this.s2.hidden = n !== 2;
      this.setInd(n);
      if (!moveFocus) return;
      const target = $('[data-wd-focus]', n === 1 ? this.s1 : this.s2);
      if (target) { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); target.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); }
    }
    next() {
      for (const el of $$('[data-wd-field]', this.s1)) {
        if (!el.checkValidity()) { el.setAttribute('aria-invalid', 'true'); el.reportValidity(); return; }
        el.removeAttribute('aria-invalid');
      }
      const list = $('[data-wd-summary]', this);
      if (list) { rowsInto(list, this.fields()); list.hidden = false; }
      const late = $('[data-wd-late]', this);
      if (late) {
        const d = $('[data-wd-date]', this);
        // The 14 days start the day after receipt and end at the end of the 14th day,
        // so the note appears only from the 15th day after receipt (local midnight).
        let late15 = false;
        if (d && d.value) {
          const end = new Date(d.value + 'T00:00:00');
          end.setDate(end.getDate() + 15);
          late15 = Date.now() >= end.getTime();
        }
        late.hidden = !late15;
      }
      this.go(2, true);
    }
    onSubmit(e) {
      if (this.s2.hidden) { e.preventDefault(); this.next(); return; } // Enter key on step 1 opens the review
      if (this.sending) { e.preventDefault(); return; }
      this.prepareSubmit();
      const endpoint = (this.dataset.ackEndpoint || '').trim();
      if (!endpoint) return; // plain Shopify contact form
      e.preventDefault();
      this.sending = true;
      const btn = $('button[type="submit"]', this); if (btn) btn.disabled = true;
      this.sendCopy(endpoint).finally(() => {
        try { HTMLFormElement.prototype.submit.call(this.form); }
        catch (_) { this.sending = false; if (btn) btn.disabled = false; }
      });
    }
    prepareSubmit() {
      const sent = stamp(new Date());
      const decl = this.dataset.declaration || '';
      const f = this.fields();
      const lines = [
        (this.dataset.title || '').toUpperCase(),
        ...f.map((x) => `${x.label}: ${x.value || '-'}`),
        '', decl, '', `${this.dataset.sentLabel || ''}: ${sent}`,
      ];
      const set = (sel, v) => { const el = $(sel, this); if (el) el.value = v; };
      set('[data-wd-body]', lines.join('\n'));
      set('[data-wd-declaration]', decl);
      set('[data-wd-sent]', sent);
      store.set(ACK_KEY, { sent, fields: f.map(({ label, value }) => ({ label, value })), decl });
      saveDraft(DRAFT_KEY, this.s1);
    }
    /* Durable-medium acknowledgement (art. 11a): posts the same content to an optional email-copy
       service; never blocks the Shopify submission. */
    sendCopy(endpoint) {
      const f = this.fields();
      const fd = new FormData();
      const email = (f.find((x) => x.key === 'contact[email]') || {}).value || '';
      fd.append('email', email); fd.append('_replyto', email);
      fd.append('_subject', this.dataset.title || '');
      fd.append('message', ($('[data-wd-body]', this) || {}).value || '');
      const ctl = 'AbortController' in window ? new AbortController() : null;
      const t = setTimeout(() => ctl && ctl.abort(), 8000);
      return fetch(endpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined })
        .then((r) => {
          // only a service that the founder confirmed emails the customer may lead to the "copy emailed" line
          if (r.ok && this.dataset.ackCopy === 'true') { const d = store.get(ACK_KEY); if (d) { d.emailed = true; store.set(ACK_KEY, d); } }
        })
        .catch(() => { /* service down: the shop still receives the statement; on-screen acknowledgement remains */ })
        .finally(() => clearTimeout(t));
    }
    showAck(opt) {
      this.setInd(3);
      store.del(DRAFT + DRAFT_KEY);
      const data = store.get(ACK_KEY);
      const list = $('[data-wd-ack-summary]', this);
      if (data && list && Array.isArray(data.fields)) {
        rowsInto(list, data.fields);
        list.hidden = false;
        const nod = $('[data-wd-ack-nodata]', this); if (nod) nod.hidden = true;
        const decl = $('[data-wd-ack-decl]', this); if (decl && data.decl) decl.textContent = data.decl;
        const time = $('[data-wd-ack-time]', this); if (time && data.sent) time.textContent = data.sent;
        const mail = $('[data-wd-ack-email]', this); if (mail) mail.hidden = !(data.emailed === true);
      }
      const h = $('[data-wd-focus]', this);
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      const pr = $('[data-wd-print]', this);
      if (pr) pr.addEventListener('click', () => window.print(), opt);
    }
  }
  if (!customElements.get('dp-withdrawal')) customElements.define('dp-withdrawal', DpWithdrawal);

  /* ------------------------------------------------------ theme editor */
  // Selecting a FAQ question or a guide block in the editor opens it.
  doc.addEventListener('shopify:block:select', (e) => {
    const el = e.target;
    if (!el || !el.closest || !el.closest('.dpg')) return;
    const panel = el.closest('[role="tabpanel"]');
    const tabs = panel && panel.closest('dp-tabs');
    if (tabs && typeof tabs.selectPanel === 'function') tabs.selectPanel(panel);
    const det = el.matches('details') ? el : el.closest('details');
    if (det) det.open = true;
  });

  /* ------------------------------------------------------------------ boot */
  function refresh() { initReveal(); initScramble(); initDrift(); initDrafts(); }
  function boot() {
    const f = $('[data-dp-focus]');
    if (f) f.focus({ preventScroll: false });
    refresh(); initCopy();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
  doc.addEventListener('shopify:section:load', refresh);
  doc.addEventListener('shopify:section:unload', () => { setTimeout(() => { driftWords = driftWords.filter((w) => w.isConnected); }, 0); });
})();
