/* Don Piton — product page: gallery, 360° scrub, variants, add to cart, sticky bar, related products.
   Vanilla ES2020, custom elements <dp-product>, <dp-related>. Uses window.DonPiton (dp-global.js) when present. */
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
    constructor(root) {
      this.root = root;
      this.video = $('video', root);
      this.range = $('[data-dp-scrub-range]', root);
      this.hint = $('.dp-scrub__hint', root);
      this.src = root.dataset.src;
      this.anchors = null;
      try { if (root.dataset.anchors) this.anchors = JSON.parse(root.dataset.anchors); } catch (e) { this.anchors = null; }
      this.lr = !!(this.anchors && 'leftMax' in this.anchors);
      this.pos = this.lr ? 0.5 : 0;       // 0..1 across the stage
      this.target = 0; this.current = 0;   // seconds
      this.raf = 0; this.loaded = false; this.active = false; this.drag = null;
      this.range.value = String(Math.round(this.pos * 1000));
      this.bind();
    }
    load() {
      if (this.loaded || !this.src) return;
      this.loaded = true;
      this.video.preload = 'auto';
      this.video.src = this.src;
      this.video.addEventListener('loadedmetadata', () => { this.setPos(this.pos, true); }, { once: true });
      this.video.load();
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
      this.range.value = String(Math.round(this.pos * 1000));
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
      r.addEventListener('pointermove', (e) => {
        if (!this.active) return;
        if (e.pointerType === 'mouse' && !reduced()) {
          const b = r.getBoundingClientRect();
          this.setPos((e.clientX - b.left) / b.width);
          this.hideHint();
        } else if (this.drag && e.pointerType !== 'mouse') {
          const b = r.getBoundingClientRect();
          this.setPos(this.drag.pos + (e.clientX - this.drag.x) / b.width * 1.2);
          this.hideHint();
        }
      });
      r.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') return;
        this.drag = { x: e.clientX, pos: this.pos };
        try { r.setPointerCapture(e.pointerId); } catch (_) {}
      });
      const end = () => { this.drag = null; };
      r.addEventListener('pointerup', end); r.addEventListener('pointercancel', end);
      this.range.addEventListener('input', () => { this.setPos(Number(this.range.value) / 1000); this.hideHint(); });
    }
    hideHint() { if (this.hint) this.hint.classList.add('is-hidden'); }
    activate(on) {
      this.active = on;
      if (on) this.load();
    }
  }

  /* ---------- Lightbox zoom ---------- */
  class Lightbox {
    constructor() {
      this.dlg = document.createElement('dialog');
      this.dlg.className = 'dp-lightbox';
      this.dlg.setAttribute('aria-label', document.documentElement.lang === 'en' ? 'Zoom' : 'Zoom imagine');
      this.dlg.innerHTML = '<button type="button" class="dp-lightbox__close" aria-label="×">×</button><div class="dp-lightbox__stage"><img alt="" draggable="false"></div>';
      document.body.appendChild(this.dlg);
      this.img = $('img', this.dlg);
      this.stage = $('.dp-lightbox__stage', this.dlg);
      this.zoomed = false;
      $('.dp-lightbox__close', this.dlg).addEventListener('click', () => this.close());
      this.dlg.addEventListener('click', (e) => { if (e.target === this.dlg) this.close(); });
      this.dlg.addEventListener('close', () => { this.set(false); if (window.DonPiton) window.DonPiton.lockScroll(false); if (this.opener) this.opener.focus(); });
      this.stage.addEventListener('click', () => this.set(!this.zoomed));
      this.stage.addEventListener('pointermove', (e) => {
        if (!this.zoomed) return;
        const b = this.stage.getBoundingClientRect();
        this.img.style.transformOrigin = `${((e.clientX - b.left) / b.width) * 100}% ${((e.clientY - b.top) / b.height) * 100}%`;
      });
    }
    set(z) { this.zoomed = z; this.dlg.classList.toggle('is-zoomed', z); if (!z) this.img.style.transformOrigin = '50% 50%'; }
    open(src, alt, opener) {
      this.opener = opener; this.img.src = src; this.img.alt = alt || '';
      this.dlg.showModal(); if (window.DonPiton) window.DonPiton.lockScroll(true);
    }
    close() { this.dlg.close(); }
  }
  let lightbox = null;

  /* ---------- Gallery ---------- */
  class Gallery {
    constructor(root) {
      this.root = root;
      this.track = $('[data-dp-gallery-track]', root);
      this.slides = $$('[data-dp-slide]', root);
      this.thumbs = $$('[data-dp-thumb]', root);
      this.counter = $('[data-dp-counter-cur]', root);
      this.scrub = null;
      const sr = $('[data-dp-scrub]', root);
      if (sr) this.scrub = new Scrub(sr);
      this.index = 0;
      this.io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting && en.intersectionRatio > 0.6) this.setCurrent(this.slides.indexOf(en.target));
        });
      }, { root: this.track, threshold: [0.6] });
      this.slides.forEach((s) => this.io.observe(s));
      this.thumbs.forEach((t) => t.addEventListener('click', () => this.goToId(t.dataset.dpThumb)));
      const prev = $('[data-dp-prev]', root), next = $('[data-dp-next]', root);
      if (prev) prev.addEventListener('click', () => this.go(this.index - 1));
      if (next) next.addEventListener('click', () => this.go(this.index + 1));
      this.track.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); this.go(this.index + 1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); this.go(this.index - 1); }
      });
      root.addEventListener('click', (e) => {
        const z = e.target.closest('[data-dp-zoom]');
        if (!z || z.disabled) return;
        lightbox = lightbox || new Lightbox();
        lightbox.open(z.dataset.full, z.dataset.alt, z);
      });
      // 3D model: load Shopify's viewer UI lazily on first interaction.
      $$('[data-dp-model]', root).forEach((m) => {
        m.addEventListener('pointerdown', () => this.loadModel(m), { once: true });
        m.addEventListener('focusin', () => this.loadModel(m), { once: true });
      });
      this.setCurrent(0, true);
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
    go(i) {
      i = clamp(i, 0, this.slides.length - 1);
      const s = this.slides[i];
      if (!s) return;
      this.track.scrollTo({ left: s.offsetLeft - this.track.offsetLeft, behavior: reduced() ? 'auto' : 'smooth' });
    }
    goToId(id) {
      const i = this.slides.findIndex((s) => s.dataset.mediaId === String(id));
      if (i > -1) this.go(i);
    }
    setCurrent(i, first) {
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
      if (this.scrub) {
        const on = cur && cur.dataset.mediaType === 'scrub';
        this.scrub.activate(!!on);
        if (first || on) this.scrub.load();
      }
      // pause videos that left the viewport
      this.slides.forEach((s, k) => { if (k !== i) $$('video', s).forEach((v) => { if (!v.closest('[data-dp-scrub]') && !v.paused) v.pause(); }); });
    }
  }

  /* ---------- <dp-product> ---------- */
  class DPProduct extends HTMLElement {
    connectedCallback() {
      this.form = $('[data-dp-form]', this);
      if (!this.form) return;
      this.sectionId = this.dataset.sectionId;
      this.variants = [];
      try { this.variants = JSON.parse($('[data-dp-variants]', this).textContent || '[]'); } catch (_) {}
      this.idInput = $('[data-dp-variant-id]', this);
      this.atc = $('[data-dp-atc]', this);
      this.atcLabel = $('[data-dp-atc-label]', this);
      this.qty = $('[data-dp-qty-input]', this);
      this.err = $('[data-dp-error]', this);
      this.sticky = $('[data-dp-sticky]', this);
      this.stickyBtn = $('[data-dp-sticky-atc]', this);
      this.openCart = this.dataset.openCart !== 'false';
      this.gallery = null;
      const g = $('[data-dp-gallery]', this);
      if (g) this.gallery = new Gallery(g);

      this.form.addEventListener('change', (e) => { if (e.target.matches('.dp-pillopt input')) this.onOption(); });
      this.form.addEventListener('submit', (e) => this.onSubmit(e));
      if (this.stickyBtn) this.stickyBtn.addEventListener('click', () => this.add());
      const minus = $('[data-dp-qty-minus]', this), plus = $('[data-dp-qty-plus]', this);
      if (minus) minus.addEventListener('click', () => this.stepQty(-1));
      if (plus) plus.addEventListener('click', () => this.stepQty(1));
      if (this.qty && this.qty.type === 'number') this.qty.addEventListener('change', () => { this.qty.value = String(clamp(parseInt(this.qty.value, 10) || 1, 1, 99)); });

      this.initSticky();
      this.updateAvailability();
      window.addEventListener('popstate', () => { /* variant URL state is cosmetic; no-op */ });
    }
    stepQty(d) { const v = clamp((parseInt(this.qty.value, 10) || 1) + d, 1, 99); this.qty.value = String(v); }

    selected() {
      return $$('.dp-opt', this).map((fs) => { const c = $('input:checked', fs); return c ? c.value : null; });
    }
    findVariant(sel) {
      return this.variants.find((v) => v.options.every((o, i) => sel[i] == null || o === sel[i])) || null;
    }
    onOption() {
      $$('.dp-opt', this).forEach((fs) => { const c = $('input:checked', fs); const out = $('[data-dp-opt-selected]', fs); if (c && out) out.textContent = c.value; });
      const v = this.findVariant(this.selected());
      this.updateAvailability();
      if (!v) { this.setState('unavailable'); return; }
      this.idInput.value = v.id;
      this.setState(v.available ? 'ready' : 'sold');
      const sku = $('[data-dp-sku]', this); if (sku) sku.textContent = v.sku || '';
      if (this.gallery && v.media) this.gallery.goToId(v.media);
      const url = new URL(location.href); url.searchParams.set('variant', v.id);
      history.replaceState({}, '', url);
      this.refreshPrice(v);
    }
    updateAvailability() {
      const sel = this.selected();
      $$('.dp-opt', this).forEach((fs, i) => {
        $$('.dp-pillopt', fs).forEach((lab) => {
          const val = $('input', lab).value;
          const test = sel.slice(); test[i] = val;
          const exists = this.variants.some((v) => v.options.every((o, k) => o === test[k]));
          const avail = this.variants.some((v) => v.available && v.options.every((o, k) => o === test[k]));
          lab.classList.toggle('is-soldout', exists && !avail);
          lab.classList.toggle('is-missing', !exists);
        });
      });
    }
    setState(s) {
      const L = this.atc.dataset;
      const map = { ready: [L.labelAdd, false], sold: [L.labelSold, true], unavailable: [L.labelUnavailable, true], adding: [L.labelAdding, true], added: [L.labelAdded, false] };
      const [txt, dis] = map[s];
      this.atcLabel.textContent = txt; this.atc.disabled = dis; this.atc.dataset.state = s;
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
      try {
        const res = await fetch(`${this.dataset.productUrl}?variant=${v.id}&section_id=${this.sectionId}`);
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const fresh = $('[data-dp-price]', doc);
        if (fresh && this.idInput.value === String(v.id)) holder.innerHTML = fresh.innerHTML;
      } catch (_) { /* price stays; sticky already updated */ }
    }
    onSubmit(e) {
      if (!window.DonPiton || !window.DonPiton.cart) return; // native submit fallback
      e.preventDefault();
      this.add();
    }
    async add() {
      if (this.atc.disabled) return;
      const id = Number(this.idInput.value);
      const quantity = parseInt(this.qty.value, 10) || 1;
      this.err.hidden = true;
      this.setState('adding');
      try {
        await window.DonPiton.cart.add([{ id, quantity }]);
        this.setState('added');
        if (this.openCart) window.DonPiton.cart.open();
        else if (window.DonPiton.toast) window.DonPiton.toast(this.atc.dataset.labelAdded);
        setTimeout(() => { const cur = this.variants.find((v) => v.id === Number(this.idInput.value)); this.setState(cur && !cur.available ? 'sold' : 'ready'); }, 1800);
      } catch (err) {
        this.err.textContent = (err && err.message) || this.atc.dataset.labelUnavailable;
        this.err.hidden = false;
        const cur = this.variants.find((v) => v.id === Number(this.idInput.value));
        this.setState(cur && !cur.available ? 'sold' : 'ready');
      }
    }
    initSticky() {
      if (!this.sticky) return;
      const show = (on) => { this.sticky.classList.toggle('is-visible', on); this.sticky.setAttribute('aria-hidden', on ? 'false' : 'true'); if (on) this.sticky.removeAttribute('inert'); else this.sticky.setAttribute('inert', ''); };
      const io = new IntersectionObserver(([en]) => {
        const above = en.boundingClientRect.top < 0;
        show(!en.isIntersecting && above);
      }, { threshold: 0 });
      io.observe(this.atc);
    }
  }
  if (!customElements.get('dp-product')) customElements.define('dp-product', DPProduct);

  /* ---------- <dp-related> (product recommendations API) ---------- */
  class DPRelated extends HTMLElement {
    connectedCallback() {
      const url = this.dataset.url;
      if (!url || this.querySelector('.dp-rel__inner')) return;
      const io = new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) return;
        io.disconnect();
        fetch(url).then((r) => r.text()).then((t) => {
          const doc = new DOMParser().parseFromString(t, 'text/html');
          const fresh = doc.querySelector('dp-related');
          if (fresh && fresh.querySelector('.dp-rel__inner')) this.innerHTML = fresh.innerHTML;
        }).catch(() => {});
      }, { rootMargin: '400px 0px' });
      io.observe(this);
    }
  }
  if (!customElements.get('dp-related')) customElements.define('dp-related', DPRelated);
})();
