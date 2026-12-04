/* Don Piton — product page: gallery, 360° scrub, variants, add to cart, sticky bar, related products.
   Vanilla ES2020, custom elements <dp-product>, <dp-related>. Uses window.DonPiton (dp-global.js) when present.
   Each element sets itself up in connectedCallback and tears down in disconnectedCallback, so the theme
   editor can re-render the section (shopify:section:load / unload) without doubled listeners. */
(() => {
  if (window.__dpProductLoaded) return;
  window.__dpProductLoaded = true;

  const reduced = () => window.DonPiton ? !!window.DonPiton.reducedMotion : matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const money = (c) => (window.DonPiton && window.DonPiton.formatMoney) ? window.DonPiton.formatMoney(c) : (c / 100).toFixed(2);

  /* ---------- 360° scrub (mouse/drag scrubs a turntable video; seek guard + lerp) ---------- */
  class Scrub {
    constructor(root, signal) {
      this.root = root;
      this.signal = signal;
      this.video = $('video', root);
      this.range = $('[data-dp-scrub-range]', root);
      this.hint = $('.dp-scrub__hint', root);
      this.src = root.dataset.src;
      this.anchors = null;
      try { if (root.dataset.anchors) this.anchors = JSON.parse(root.dataset.anchors); } catch (e) { this.anchors = null; }
      this.lr = !!(this.anchors && 'leftMax' in this.anchors);
      this.pos = this.lr ? 0.5 : 0;       // 0..1 across the stage
      this.target = 0; this.current = 0;   // seconds
      this.raf = 0; this.loaded = false; this.full = false; this.active = false; this.drag = null;
      if (this.range) this.range.value = String(Math.round(this.pos * 1000));
      this.bind();
    }
    /* Attach the source with metadata only; the whole file is fetched once the customer actually turns the piece. */
    load() {
      if (this.loaded || !this.src || !this.video) return;
      this.loaded = true;
      this.video.preload = 'metadata';
      this.video.src = this.src;
      this.video.addEventListener('loadedmetadata', () => { this.setPos(this.pos, true); }, { once: true, signal: this.signal });
      this.video.load();
    }
    engage() {
      this.load();
      if (!this.full && this.video) { this.full = true; this.video.preload = 'auto'; }
    }
    time(pos) {
      const d = this.video.duration || 0;
      const a = this.anchors || {};
      if (this.lr) {
        const fl = a.fwdL ?? 0, lm = a.leftMax ?? 0, fr = a.fwdR ?? 0, rm = a.rightMax ?? d;
        return pos < 0.5 ? lerp(fl, lm, (0.5 - pos) * 2) : lerp(fr, rm, (pos - 0.5) * 2);
      }
      const s = a.start ?? 0, e = a.end ?? d;
      return lerp(s, e, pos);
    }
    setPos(pos, snap) {
      this.pos = clamp(pos, 0, 1);
      this.target = clamp(this.time(this.pos), 0, Math.max(0, (this.video.duration || 0) - 0.05));
      if (this.range) this.range.value = String(Math.round(this.pos * 1000));
      if (snap || reduced()) this.current = this.target;
      this.tick();
    }
    tick() {
      if (this.raf) return;
      const step = () => {
        this.raf = 0;
        const diff = this.target - this.current;
        this.current = Math.abs(diff) < 0.004 ? this.target : this.current + diff * 0.18; // lerp
        const v = this.video;
        if (v.readyState >= 1 && !v.seeking && Math.abs(v.currentTime - this.current) > 0.012) v.currentTime = this.current; // seek guard
        if (this.current !== this.target) this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    }
    bind() {
      const r = this.root;
      const opt = { signal: this.signal };
      r.addEventListener('pointermove', (e) => {
        if (!this.active) return;
        if (e.pointerType === 'mouse' && !reduced()) {
          this.engage();
          const b = r.getBoundingClientRect();
          this.setPos((e.clientX - b.left) / b.width);
          this.hideHint();
        } else if (this.drag && e.pointerType !== 'mouse') {
          const b = r.getBoundingClientRect();
          this.setPos(this.drag.pos + (e.clientX - this.drag.x) / b.width * 1.2);
          this.hideHint();
        }
      }, opt);
      r.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') return;
        this.engage();
        this.drag = { x: e.clientX, pos: this.pos };
        try { r.setPointerCapture(e.pointerId); } catch (_) {}
      }, opt);
      const end = () => { this.drag = null; };
      r.addEventListener('pointerup', end, opt); r.addEventListener('pointercancel', end, opt);
      if (this.range) this.range.addEventListener('input', () => { this.engage(); this.setPos(Number(this.range.value) / 1000); this.hideHint(); }, opt);
    }
    hideHint() { if (this.hint) this.hint.classList.add('is-hidden'); }
    activate(on) { this.active = on; }
    destroy() {
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      if (this.video) { try { this.video.pause(); } catch (_) {} }
    }
  }

  /* ---------- Lightbox zoom (one native modal dialog per page) ---------- */
  const PAN_STEP = 10; // % of the image per arrow key press when zoomed
  class Lightbox {
    constructor(labels) {
      this.dlg = document.createElement('dialog');
      this.dlg.className = 'dp-lightbox';
      this.dlg.setAttribute('aria-label', labels.lightbox || '');
      this.dlg.innerHTML = '<button type="button" class="dp-lightbox__close"><span aria-hidden="true">×</span></button><div class="dp-lightbox__stage" role="button" tabindex="0" aria-pressed="false"><img alt="" draggable="false"></div>';
      document.body.appendChild(this.dlg);
      this.closeBtn = $('.dp-lightbox__close', this.dlg);
      this.closeBtn.setAttribute('aria-label', labels.close || '');
      this.img = $('img', this.dlg);
      this.stage = $('.dp-lightbox__stage', this.dlg);
      this.stage.setAttribute('aria-label', labels.zoom || '');
      this.zoomed = false; this.ox = 50; this.oy = 50;
      this.closeBtn.addEventListener('click', () => this.close());
      this.dlg.addEventListener('click', (e) => { if (e.target === this.dlg) this.close(); });
      this.dlg.addEventListener('close', () => { this.set(false); if (window.DonPiton) window.DonPiton.lockScroll(false); if (this.opener && this.opener.isConnected) this.opener.focus(); });
      this.stage.addEventListener('click', () => this.set(!this.zoomed));
      this.stage.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.set(!this.zoomed); return; }
        if (!this.zoomed) return;
        const d = { ArrowLeft: [-PAN_STEP, 0], ArrowRight: [PAN_STEP, 0], ArrowUp: [0, -PAN_STEP], ArrowDown: [0, PAN_STEP] }[e.key];
        if (!d) return;
        e.preventDefault();
        this.origin(this.ox + d[0], this.oy + d[1]);
      });
      this.stage.addEventListener('pointermove', (e) => {
        if (!this.zoomed) return;
        const b = this.stage.getBoundingClientRect();
        this.origin(((e.clientX - b.left) / b.width) * 100, ((e.clientY - b.top) / b.height) * 100);
      });
    }
    origin(x, y) {
      this.ox = clamp(x, 0, 100); this.oy = clamp(y, 0, 100);
      this.img.style.transformOrigin = `${this.ox}% ${this.oy}%`;
    }
    set(z) {
      this.zoomed = z;
      this.dlg.classList.toggle('is-zoomed', z);
      this.stage.setAttribute('aria-pressed', z ? 'true' : 'false');
      if (!z) this.origin(50, 50);
    }
    open(src, alt, opener) {
      this.opener = opener; this.img.src = src; this.img.alt = alt || '';
      this.dlg.showModal(); if (window.DonPiton) window.DonPiton.lockScroll(true);
    }
    close() { if (this.dlg.open) this.dlg.close(); }
  }
  let lightbox = null;

  /* ---------- Gallery ---------- */
  class Gallery {
    constructor(root, signal) {
      this.root = root;
      const opt = { signal };
      this.track = $('[data-dp-gallery-track]', root);
      this.slides = $$('[data-dp-slide]', root);
      this.thumbs = $$('[data-dp-thumb]', root);
      this.counter = $('[data-dp-counter-cur]', root);
      this.scrub = null;
      this.observers = [];
      const sr = $('[data-dp-scrub]', root);
      if (sr) {
        this.scrub = new Scrub(sr, signal);
        // Only attach the 360° source once the view is actually on screen.
        const seen = new IntersectionObserver((entries) => {
          if (!entries.some((en) => en.isIntersecting)) return;
          seen.disconnect();
          if (this.slides[this.index] && this.slides[this.index].dataset.mediaType === 'scrub') this.scrub.load();
        });
        seen.observe(sr);
        this.observers.push(seen);
      }
      this.index = 0;
      if (this.track) {
        const io = new IntersectionObserver((entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting && en.intersectionRatio > 0.6) this.setCurrent(this.slides.indexOf(en.target));
          });
        }, { root: this.track, threshold: [0.6] });
        this.slides.forEach((s) => io.observe(s));
        this.observers.push(io);
        this.track.addEventListener('keydown', (e) => {
          if (e.target !== this.track) return;
          if (e.key === 'ArrowRight') { e.preventDefault(); this.go(this.index + 1); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); this.go(this.index - 1); }
        }, opt);
      }
      this.thumbs.forEach((t) => t.addEventListener('click', () => this.goToId(t.dataset.dpThumb), opt));
      const prev = $('[data-dp-prev]', root), next = $('[data-dp-next]', root);
      if (prev) prev.addEventListener('click', () => this.go(this.index - 1), opt);
      if (next) next.addEventListener('click', () => this.go(this.index + 1), opt);
      root.addEventListener('click', (e) => {
        const z = e.target.closest('[data-dp-zoom]');
        if (!z || z.disabled) return;
        lightbox = lightbox || new Lightbox({ close: root.dataset.labelClose, lightbox: root.dataset.labelLightbox, zoom: root.dataset.labelZoom });
        lightbox.open(z.dataset.full, z.dataset.alt, z);
      }, opt);
      // 3D model: interaction is a fallback; the viewer also loads as soon as its slide is shown.
      $$('[data-dp-model]', root).forEach((m) => {
        m.addEventListener('pointerdown', () => this.loadModel(m), { once: true, signal });
        m.addEventListener('focusin', () => this.loadModel(m), { once: true, signal });
      });
      this.setCurrent(0);
      const start = root.dataset.startMedia;
      if (start) this.goToId(start, true);
    }
    loadModel(m) {
      const mv = $('model-viewer', m);
      if (!mv || mv.dataset.dpReady) return;
      mv.dataset.dpReady = '1';
      try {
        if (window.Shopify && window.Shopify.loadFeatures) {
          window.Shopify.loadFeatures([{ name: 'model-viewer-ui', version: '1.0', onLoad: (err) => { if (!err && window.Shopify.ModelViewerUI) new window.Shopify.ModelViewerUI(mv); } }]);
        }
      } catch (_) { /* model-viewer still works without Shopify UI */ }
    }
    go(i, instant) {
      i = clamp(i, 0, this.slides.length - 1);
      const s = this.slides[i];
      if (!s || !this.track) return;
      this.track.scrollTo({ left: s.offsetLeft - this.track.offsetLeft, behavior: (instant || reduced()) ? 'auto' : 'smooth' });
      if (instant) this.setCurrent(i);
    }
    goToId(id, instant) {
      const i = this.slides.findIndex((s) => s.dataset.mediaId === String(id));
      if (i > -1) this.go(i, instant);
    }
    setCurrent(i) {
      if (i < 0) return;
      this.index = i;
      if (this.counter) this.counter.textContent = String(i + 1);
      const cur = this.slides[i];
      this.slides.forEach((s, k) => s.classList.toggle('is-current', k === i));
      this.thumbs.forEach((t) => {
        const on = cur && t.dataset.dpThumb === cur.dataset.mediaId;
        t.classList.toggle('is-current', !!on);
        if (on) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
      });
      if (this.scrub) this.scrub.activate(!!(cur && cur.dataset.mediaType === 'scrub'));
      if (cur && cur.dataset.mediaType === 'model') { const m = $('[data-dp-model]', cur); if (m) this.loadModel(m); }
      this.pauseOthers(i);
    }
    // Pause videos that left the view.
    pauseOthers(i) {
      this.slides.forEach((s, k) => { if (k !== i) $$('video', s).forEach((v) => { if (!v.closest('[data-dp-scrub]') && !v.paused) v.pause(); }); });
    }
    destroy() {
      this.observers.forEach((o) => o.disconnect());
      this.observers = [];
      if (this.scrub) this.scrub.destroy();
      $$('video', this.root).forEach((v) => { try { v.pause(); } catch (_) {} });
    }
  }

  /* ---------- <dp-product> ---------- */
  class DPProduct extends HTMLElement {
    connectedCallback() {
      if (this._ready) return;
      this.form = $('[data-dp-form]', this);
      if (!this.form) return;
      this._ready = true;
      this.sectionId = this.dataset.sectionId;
      this.variants = [];
      try { this.variants = JSON.parse(($('[data-dp-variants]', this) || {}).textContent || '[]'); } catch (_) { this.variants = []; }
      this.idInput = $('[data-dp-variant-id]', this);
      this.atc = $('[data-dp-atc]', this);
      this.atcLabel = $('[data-dp-atc-label]', this);
      this.qty = $('[data-dp-qty-input]', this);
      this.err = $('[data-dp-error]', this);
      this.status = $('[data-dp-variant-status]', this);
      this.sticky = $('[data-dp-sticky]', this);
      this.stickyBtn = $('[data-dp-sticky-atc]', this);
      this.openCart = this.dataset.openCart !== 'false';
      if (!this.idInput || !this.atc || !this.atcLabel) return;
      // With JavaScript the hidden field carries the variant; the <noscript> select is not rendered.
      this.idInput.name = 'id';
      // Every listener hangs off one controller, so a re-connected element never binds twice.
      this.ac = new AbortController();
      const opt = { signal: this.ac.signal };
      this.gallery = null;
      const g = $('[data-dp-gallery]', this);
      if (g) this.gallery = new Gallery(g, this.ac.signal);

      this.form.addEventListener('change', (e) => { if (e.target.matches('.dp-pillopt input')) this.onOption(); }, opt);
      this.form.addEventListener('submit', (e) => this.onSubmit(e), opt);
      if (this.stickyBtn) this.stickyBtn.addEventListener('click', () => this.add(this.stickyBtn), opt);
      const minus = $('[data-dp-qty-minus]', this), plus = $('[data-dp-qty-plus]', this);
      if (minus) minus.addEventListener('click', () => this.stepQty(-1), opt);
      if (plus) plus.addEventListener('click', () => this.stepQty(1), opt);
      if (this.qty && this.qty.type === 'number') this.qty.addEventListener('change', () => this.setQty(parseInt(this.qty.value, 10)), opt);

      this.initSticky();
      this.updateAvailability();
    }
    disconnectedCallback() {
      if (!this._ready) return;
      this._ready = false;
      if (this.ac) this.ac.abort();
      if (this.gallery) this.gallery.destroy();
      if (this.stickyOff) this.stickyOff();
      if (this.addedTimer) clearTimeout(this.addedTimer);
      if (lightbox) lightbox.close();
    }

    /* ---------- quantity (respects the variant's quantity rule) ---------- */
    current() { return this.variants.find((v) => v.id === Number(this.idInput.value)) || null; }
    rule() {
      const v = this.current();
      const min = Math.max(1, Number(v && v.qmin) || 1);
      const step = Math.max(1, Number(v && v.qstep) || 1);
      const max = v && v.qmax ? Number(v.qmax) : Infinity;
      return { min, step, max };
    }
    setQty(n) {
      if (!this.qty) return;
      const { min, step, max } = this.rule();
      let v = Number.isFinite(n) ? n : min;
      v = min + Math.round((v - min) / step) * step; // snap to the allowed increments
      v = clamp(v, min, max);
      this.qty.value = String(v);
    }
    stepQty(d) { if (this.qty) this.setQty((parseInt(this.qty.value, 10) || this.rule().min) + d * this.rule().step); }
    syncQtyRule() {
      if (!this.qty || this.qty.type !== 'number') { if (this.qty) this.qty.value = String(this.rule().min); return; }
      const { min, step, max } = this.rule();
      this.qty.min = String(min); this.qty.step = String(step);
      if (Number.isFinite(max)) this.qty.max = String(max); else this.qty.removeAttribute('max');
      this.setQty(parseInt(this.qty.value, 10));
    }

    /* ---------- variants ---------- */
    selected() {
      return $$('.dp-opt', this).map((fs) => { const c = $('input:checked', fs); return c ? c.value : null; });
    }
    findVariant(sel) {
      return this.variants.find((v) => v.options.every((o, i) => sel[i] == null || o === sel[i])) || null;
    }
    announce(text) {
      if (!this.status) return;
      // Clear first so the same message is read again after a repeat selection.
      this.status.textContent = '';
      requestAnimationFrame(() => { this.status.textContent = text; });
    }
    onOption() {
      $$('.dp-opt', this).forEach((fs) => { const c = $('input:checked', fs); const out = $('[data-dp-opt-selected]', fs); if (c && out) out.textContent = c.value; });
      const sel = this.selected();
      const v = this.findVariant(sel);
      this.updateAvailability();
      const L = this.atc.dataset;
      const what = sel.filter(Boolean).join(' / ');
      if (!v) {
        this.setState('unavailable');
        this.announce(`${what} · ${L.labelUnavailable}`);
        return;
      }
      this.idInput.value = v.id;
      this.setState(v.available ? 'ready' : 'sold');
      this.announce(`${what} · ${v.available ? L.labelAdd : L.labelSold}`);
      this.syncQtyRule();
      const sku = $('[data-dp-sku]', this); if (sku) sku.textContent = v.sku || '';
      if (this.gallery && v.media) this.gallery.goToId(v.media);
      try {
        const url = new URL(location.href); url.searchParams.set('variant', v.id);
        history.replaceState(history.state, '', url);
      } catch (_) { /* the URL is a convenience for sharing; the page works without it */ }
      this.refreshPrice(v);
    }
    updateAvailability() {
      const sel = this.selected();
      const unavailableText = this.dataset.labelOptionUnavailable ? `, ${this.dataset.labelOptionUnavailable}` : '';
      $$('.dp-opt', this).forEach((fs, i) => {
        $$('.dp-pillopt', fs).forEach((lab) => {
          const input = $('input', lab);
          if (!input) return;
          const test = sel.slice(); test[i] = input.value;
          const exists = this.variants.some((v) => v.options.every((o, k) => o === test[k]));
          const avail = this.variants.some((v) => v.available && v.options.every((o, k) => o === test[k]));
          lab.classList.toggle('is-soldout', exists && !avail);
          lab.classList.toggle('is-missing', !exists);
          const state = $('[data-dp-opt-state]', lab);
          if (state) state.textContent = avail ? '' : unavailableText;
        });
      });
    }
    setState(s) {
      const L = this.atc.dataset;
      const map = { ready: [L.labelAdd, false], sold: [L.labelSold, true], unavailable: [L.labelUnavailable, true], adding: [L.labelAdding, true], added: [L.labelAdded, false] };
      const [txt, dis] = map[s] || map.ready;
      this.atcLabel.textContent = txt; this.atc.disabled = dis; this.atc.dataset.state = s;
      if (s === 'adding') this.atc.setAttribute('aria-busy', 'true'); else this.atc.removeAttribute('aria-busy');
      if (this.stickyBtn) {
        this.stickyBtn.disabled = dis;
        this.stickyBtn.textContent = (s === 'ready' || s === 'added') ? this.stickyBtn.dataset.label : txt;
      }
      const co = $('[data-dp-checkout]', this); if (co) co.hidden = (s === 'sold' || s === 'unavailable');
    }
    async refreshPrice(v) {
      const holder = $('[data-dp-price]', this);
      const sp = $('[data-dp-sticky-price]', this);
      if (sp) sp.textContent = money(v.price);
      if (!holder) return;
      // The server renders the full price block (reduction, lowest 30-day price, unit price).
      // If that fails or takes more than 8 s, show the plain current price rather than the
      // previous variant's price.
      const ctrl = new AbortController();
      const giveUp = setTimeout(() => ctrl.abort(), 8000);
      try {
        const res = await fetch(`${this.dataset.productUrl}?variant=${v.id}&section_id=${encodeURIComponent(this.sectionId)}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const fresh = $('[data-dp-price]', doc);
        if (!fresh) throw new Error('no price');
        if (this.idInput.value !== String(v.id)) return;
        holder.innerHTML = fresh.innerHTML;
        const freshSticky = $('[data-dp-sticky-price]', doc);
        if (sp && freshSticky) sp.textContent = freshSticky.textContent;
      } catch (_) {
        if (this.idInput.value === String(v.id)) this.plainPrice(holder, v);
      } finally {
        clearTimeout(giveUp);
      }
    }
    plainPrice(holder, v) {
      const box = $('.dp-price', holder);
      if (!box) return;
      const cur = $('.dp-price__current', box);
      if (cur) cur.textContent = money(v.price);
      box.querySelectorAll('.dp-price__compare, .dp-price__omnibus, .dp-price__unit').forEach((el) => el.remove());
      const label = $('[data-dp-price-regular]', box);
      if (label) label.textContent = label.dataset.dpPriceRegular;
      box.classList.remove('dp-price--compare');
      box.classList.toggle('dp-price--soldout', !v.available);
      const sold = $('.dp-price__soldout', box);
      if (sold) sold.hidden = !!v.available;
    }

    /* ---------- add to cart ---------- */
    onSubmit(e) {
      if (!window.DonPiton || !window.DonPiton.cart) return; // native submit fallback
      e.preventDefault();
      this.add(this.atc);
    }
    /* opener: the button the customer pressed; the cart drawer returns focus to it when it closes. */
    async add(opener) {
      if (this.atc.disabled || !window.DonPiton || !window.DonPiton.cart) return;
      const id = Number(this.idInput.value);
      const quantity = parseInt(this.qty && this.qty.value, 10) || this.rule().min;
      if (this.err) this.err.hidden = true;
      this.setState('adding');
      const settle = () => { const cur = this.current(); this.setState(cur && !cur.available ? 'sold' : 'ready'); };
      try {
        await window.DonPiton.cart.add([{ id, quantity }]);
        this.setState('added');
        if (this.openCart) window.DonPiton.cart.open({ opener: (opener && opener.isConnected) ? opener : this.atc, source: 'add' });
        else if (window.DonPiton.toast) window.DonPiton.toast(this.atc.dataset.labelAdded);
        if (this.addedTimer) clearTimeout(this.addedTimer);
        this.addedTimer = setTimeout(settle, 1800);
      } catch (err) {
        if (this.err) {
          this.err.textContent = (err && err.message) || this.atc.dataset.labelError || '';
          this.err.hidden = false;
        }
        settle();
      }
    }

    /* ---------- sticky bar (phones): visible only while the main button is scrolled above the viewport ---------- */
    initSticky() {
      if (!this.sticky) return;
      const show = (on) => {
        if (this.sticky.classList.contains('is-visible') === on) return;
        this.sticky.classList.toggle('is-visible', on);
        this.sticky.setAttribute('aria-hidden', on ? 'false' : 'true');
        if (on) this.sticky.removeAttribute('inert'); else this.sticky.setAttribute('inert', '');
      };
      // Reads the button's real position, so instant jumps (Home key, skip link, anchors) are handled too.
      let raf = 0;
      const check = () => { raf = 0; show(this.atc.getBoundingClientRect().bottom < 0); };
      const schedule = () => { if (!raf) raf = requestAnimationFrame(check); };
      window.addEventListener('scroll', schedule, { passive: true, signal: this.ac.signal });
      window.addEventListener('resize', schedule, { passive: true, signal: this.ac.signal });
      const io = new IntersectionObserver(schedule, { threshold: 0 });
      io.observe(this.atc);
      check();
      this.stickyOff = () => {
        io.disconnect();
        if (raf) cancelAnimationFrame(raf);
      };
    }
  }
  if (!customElements.get('dp-product')) customElements.define('dp-product', DPProduct);

  /* ---------- <dp-related> (product recommendations API) ---------- */
  class DPRelated extends HTMLElement {
    connectedCallback() {
      const url = this.dataset.url;
      if (this.io || !url || this.querySelector('.dp-rel__inner')) return;
      this.io = new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) return;
        this.io.disconnect();
        fetch(url).then((r) => (r.ok ? r.text() : '')).then((t) => {
          if (!t || !this.isConnected) return;
          const doc = new DOMParser().parseFromString(t, 'text/html');
          const fresh = doc.querySelector('dp-related');
          // Nothing to show → the section stays empty and collapses (heading included).
          if (fresh && fresh.querySelector('.dp-rel__inner')) this.innerHTML = fresh.innerHTML;
        }).catch(() => {});
      }, { rootMargin: '400px 0px' });
      this.io.observe(this);
    }
    disconnectedCallback() {
      if (this.io) { this.io.disconnect(); this.io = null; }
    }
  }
  if (!customElements.get('dp-related')) customElements.define('dp-related', DPRelated);
})();
