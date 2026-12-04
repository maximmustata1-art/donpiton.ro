/*
 * Don Piton — Runway "Încearcă look-ul."
 * <runway-section> custom element: 3D ring (desktop) / classic diagonal line (phones), springs,
 * depth blur, light sweep, tick progress + autoplay, drag/swipe/trackpad/keyboard, Drag/View cursor,
 * View-look popup (FLIP + numbered pins), In-this-look panel with size pickers, phone size sheet,
 * hot-linking, feet detection, intro reveal, reduced motion.
 * Ported from the owner's "Try the Look. — Runway" export. Cart goes through DonPiton.cart (see dp-global.js).
 */
(() => {
  'use strict';
  if (customElements.get('runway-section')) return;

  const MQ_PHONE = '(max-width: 749px)';
  const MQ_FINE = '(hover: hover) and (pointer: fine)';
  const FEELS = {
    snappy: { k: 160, lag: 0.025 },
    balanced: { k: 95, lag: 0.04 },
    gentle: { k: 55, lag: 0.06 }
  };
  const CLASSIC_M = { ax: 0.3, ay: 22, sx: 0.32, sy: 22, sr: 0.76, ex: 0.55, d: 4 };
  const CLASSIC_D = { ax: 0.4, ay: 36, sx: 0.125, sy: 58, sr: 0.76, ex: 0.38, d: 5 };
  const SHEET_VARS = ['--rw-panel', '--rw-text', '--rw-muted', '--rw-line', '--rw-accent', '--rw-on-accent', '--rw-btn-bg',
    '--rw-btn-fg', '--rw-btn-radius', '--rw-pill-radius', '--rw-bar-r', '--rw-thumb-radius', '--rw-pt-size', '--rw-price',
    '--rw-opt', '--rw-ease', '--rw-ease-sheet', '--rw-ease-spring', '--rw-hf', '--rw-hw'];

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wrap = (v, n) => ((v % n) + n) % n;
  const DP = () => window.DonPiton || {};

  const prefersRM = () => {
    const d = DP();
    if (typeof d.reducedMotion === 'boolean') return d.reducedMotion;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  function money(cents, currency) {
    const d = DP();
    if (typeof d.formatMoney === 'function') return d.formatMoney(cents);
    try {
      return new Intl.NumberFormat(document.documentElement.lang || 'ro-RO', { style: 'currency', currency: currency || 'RON' }).format(cents / 100);
    } catch (e) {
      return (cents / 100).toFixed(2);
    }
  }

  async function cartAdd(items) {
    const d = DP();
    if (d.cart && typeof d.cart.add === 'function') return d.cart.add(items);
    // Fallback only if the shared dp-global.js is missing.
    const root = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
    const res = await fetch(root + 'cart/add.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ items })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.description || data.message || '');
    document.dispatchEvent(new CustomEvent('dp:cart:change', { detail: { cart: null, source: 'add', items } }));
    return data;
  }

  function cartOpen(opener) {
    const d = DP();
    if (d.cart && typeof d.cart.open === 'function') d.cart.open({ opener: opener || null, source: 'add' });
    else document.dispatchEvent(new CustomEvent('dp:cart:open'));
  }

  function lockScroll(on) {
    const d = DP();
    if (typeof d.lockScroll === 'function') d.lockScroll(on);
  }

  class RunwaySection extends HTMLElement {
    connectedCallback() {
      if (this._on) return;
      this._on = true;
      this.init();
    }

    disconnectedCallback() {
      this._on = false;
      this.destroy();
    }

    /* ------------------------------------------------------------------ setup */
    init() {
      const q = (sel, r = this) => r.querySelector(sel);
      const qa = (sel, r = this) => Array.from(r.querySelectorAll(sel));
      const d = this.dataset;

      this.stage = q('[data-rw-stage]');
      this.actors = q('[data-rw-actors]');
      this.heroes = qa('[data-rw-hero]');
      this.n = this.heroes.length;
      if (!this.stage || !this.actors || !this.n) return;

      this.ac = new AbortController();
      const sig = { signal: this.ac.signal };
      this.rm = prefersRM();
      this.design = !!(window.Shopify && window.Shopify.designMode);

      this.feel = FEELS[d.feel] || FEELS.balanced;
      this.K = this.feel.k;
      this.C = 2 * Math.sqrt(this.K);
      this.optBlur = d.blur !== 'false';
      this.optMblur = d.mblur === 'true';
      this.styleD = d.style === 'line' || d.style === 'classic' ? 'classic' : 'ring';
      this.styleM = d.mstyle === 'ring' ? 'ring' : 'classic';
      this.fit = d.fit !== 'false';
      this.hMode = d.heightMode || 'original';
      this.hVh = clamp(+d.heightVh || 100, 30, 150);
      this.mhMode = d.mheightMode || 'custom';
      this.mhVh = clamp(+d.mheightVh || 109, 50, 120);
      this.speed = Math.max(1500, +d.speed || 5000);
      this.afterAdd = d.afterAdd === 'open-cart' ? 'open-cart' : 'stay';
      this.discount = clamp(+d.discount || 0, 0, 90);
      this.currency = d.currency || 'RON';
      this.msg = {
        choose: d.msgChoose || '[items]',
        error: d.msgError || '',
        soldout: d.msgSoldout || '',
        unavailable: d.msgUnavailable || '',
        one: d.msgAddedOne || '',
        some: d.msgAddedSome || d.msgAddedOne || '',
        look: d.msgAddedLook || ''
      };

      this.live = q('[data-rw-live]');
      this.panel = q('.rw__panel');
      this.piecesEl = q('[data-rw-pieces]');
      this.panels = qa('[data-rw-panel]');
      this.panels.forEach((p, j) => { p.classList.remove('is-later'); p.hidden = j !== 0; });
      this.ticks = qa('[data-rw-tick]');
      this.autoBtn = q('[data-rw-auto]');
      this.lb = q('[data-rw-lb]');
      this.lbStage = q('[data-rw-lb-stage]');
      this.lbKicker = q('[data-rw-lb-kicker]');
      this.lbName = q('[data-rw-lb-name]');
      this.lbClose = q('[data-rw-zoom-close]');

      // Bodies: originals 0..n-1, clones up to N = n * ceil(8 / n) so the ring is always full.
      const N = this.n * Math.ceil(8 / this.n);
      let all = qa('[data-rw-model]', this.actors);
      for (let a = all.length; a < N; a++) {
        const c = all[a % this.n].cloneNode(true);
        c.setAttribute('data-rw-clone', '');
        c.querySelectorAll('img').forEach((img) => {
          img.loading = 'lazy';
          img.removeAttribute('fetchpriority');
          img.classList.remove('is-decoded');
        });
        this.actors.appendChild(c);
      }
      all = qa('[data-rw-model]', this.actors);
      this.N = N;
      this.bodies = all.slice(0, N).map((el, a) => ({
        el, a, look: a % this.n, hit: el.querySelector('.rw__hit'),
        w: 0, x: 0, g: 0, v: 0, goal: 0, trip: false, from: 0, op: -1, blur: -1, rank: 0
      }));
      qa('img[data-model-image]').forEach((img) => this.decodeImg(img));

      // Cards
      this.cards = qa('.rw__item[data-rw-card]');
      this.cards.forEach((card) => this.initCard(card));

      // State
      this.index = 0;
      this.target = 0;
      this.cur = 0;
      this.vel = 0;
      this.still = false;
      this.visible = false;
      this.revealed = false;
      this.playing = false;
      this.engaged = false;
      this.panelHover = false;
      this.focusInside = false;
      this.zoomed = false;
      this.dragging = false;
      this.ptr = null;
      this.raf = 0;
      this.lastT = 0;
      this.suppressUntil = 0;
      this.wheelAcc = 0;
      this.wheelLock = false;
      this.sheet = null;
      this.mode = null;
      this.phone = null;
      this._indexed = false;

      this.classList.add('rw--js');
      this.measure();
      // Entrance: the ring turns 1.15 steps into place; classic bodies walk forward 1.15 places.
      const start = this.rm ? 0 : 1.15;
      this.cur = -start;
      this.bodies.forEach((s) => {
        s.goal = wrap(s.a - this.target, this.N);
        s.x = s.g = s.goal + start;
      });
      this.setIndex(0, true);
      this.renderAll();

      // Listeners
      this.addEventListener('click', this.onClickCapture, { capture: true, signal: this.ac.signal });
      this.addEventListener('click', this.onClick, sig);
      this.addEventListener('change', this.onChange, sig);
      this.addEventListener('keydown', this.onKey, sig);
      // Autoplay waits while keyboard focus is inside, so the look being read never disappears.
      this.addEventListener('focusin', this.onFocusIn, sig);
      this.addEventListener('focusout', this.onFocusOut, sig);
      this.stage.addEventListener('pointerdown', this.onDown, sig);
      this.stage.addEventListener('pointermove', this.onMove, sig);
      this.stage.addEventListener('pointerup', this.onUp, sig);
      this.stage.addEventListener('pointercancel', this.onUp, sig);
      this.stage.addEventListener('lostpointercapture', this.onLost, sig);
      this.stage.addEventListener('wheel', this.onWheel, { passive: false, signal: this.ac.signal });
      this.stage.addEventListener('keydown', this.onStageKey, sig);
      this.stage.addEventListener('dragstart', (e) => e.preventDefault(), sig);
      if (this.panel) {
        this.panel.addEventListener('pointerenter', (e) => {
          if (e.pointerType === 'mouse') { this.panelHover = true; }
        }, sig);
        this.panel.addEventListener('pointerleave', (e) => {
          if (e.pointerType !== 'mouse') return;
          this.panelHover = false;
          this.restartBar();
        }, sig);
        this.panel.addEventListener('pointerover', this.onOver, sig);
        this.panel.addEventListener('pointerout', this.onOut, sig);
        this.panel.addEventListener('click', (e) => {
          if (e.target instanceof Element && e.target.closest('button, a, input, select, label')) this.engage();
        }, sig);
      }
      window.addEventListener('resize', this.onResize, sig);
      document.addEventListener('visibilitychange', this.onVis, sig);
      document.addEventListener('shopify:block:select', this.onBlockSelect, sig);
      document.addEventListener('shopify:section:select', this.onSectionSelect, sig);
      document.addEventListener('dp:cart:change', this.onCartChange, sig);
      this.mqRM = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (this.mqRM.addEventListener) this.mqRM.addEventListener('change', this.onRMChange, sig);

      if ('ResizeObserver' in window) {
        this.ro = new ResizeObserver(() => {
          if (this.roRaf) return;
          this.roRaf = requestAnimationFrame(() => { this.roRaf = 0; this.measure(); });
        });
        this.ro.observe(this.stage);
      }

      this.visIO = new IntersectionObserver((ents) => {
        const e = ents[ents.length - 1];
        this.visible = e.isIntersecting;
        if (this.visible) this.kick();
      }, { threshold: 0 });
      this.visIO.observe(this);

      if (this.rm || this.design) {
        this.classList.add('is-revealed');
        this.revealed = true;
      } else {
        this.revealIO = new IntersectionObserver((ents) => {
          if (!ents.some((e) => e.isIntersecting)) return;
          this.revealIO.disconnect();
          requestAnimationFrame(() => requestAnimationFrame(() => {
            this.classList.add('is-revealed');
            this.revealed = true;
            this.kick();
          }));
        }, { threshold: 0, rootMargin: '0px 0px -22% 0px' });
        this.revealIO.observe(this);
      }

      this.initCursor();
      // The feet probe downloads each cut-out again; wait until the page has loaded so it never
      // competes with the first look's image.
      const probe = () => {
        if (!this.ready) return;
        const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
        this.probeId = idle(() => { if (this.ready) this.detectFeet(); });
      };
      if (document.readyState === 'complete') probe();
      else window.addEventListener('load', probe, { once: true, signal: this.ac.signal });
      if (d.autoplay === 'true' && !this.rm && !this.design) this.play(true);
      this.ready = true;
      this.kick();
    }

    destroy() {
      if (this.ac) this.ac.abort();
      cancelAnimationFrame(this.raf);
      cancelAnimationFrame(this.craf);
      cancelAnimationFrame(this.roRaf);
      clearTimeout(this.timer);
      clearTimeout(this.lbT);
      clearTimeout(this.resizeT);
      clearTimeout(this.sweepT);
      clearTimeout(this.wheelT);
      if (this.probeId) (window.cancelIdleCallback || clearTimeout)(this.probeId);
      if (this.visIO) this.visIO.disconnect();
      if (this.revealIO) this.revealIO.disconnect();
      if (this.ro) this.ro.disconnect();
      this.closeSheet(false);
      this.raf = this.craf = this.roRaf = 0;
      this.ready = false;
    }

    decodeImg(img) {
      if (img.classList.contains('is-decoded')) return;
      const done = () => img.classList.add('is-decoded');
      const tryDecode = () => {
        const p = img.decode ? img.decode() : Promise.resolve();
        p.then(done, () => { if (img.naturalWidth) done(); });
      };
      if (img.complete && img.naturalWidth) tryDecode();
      else img.addEventListener('load', tryDecode, { once: true });
    }

    initCard(card) {
      card._add = card.querySelector('[data-rw-add]');
      card._picker = card.querySelector('[data-rw-picker]');
      card._variants = [];
      if (card._picker) {
        const json = card._picker.querySelector('[data-rw-variants]');
        try {
          const list = JSON.parse(json ? json.textContent : '[]');
          if (Array.isArray(list)) {
            card._variants = list.filter((v) => v && Number.isSafeInteger(v.id) && Array.isArray(v.o))
              .map((v) => ({ id: v.id, a: v.a === true, p: Number.isFinite(v.p) ? v.p : null, o: v.o.map(String) }));
          }
        } catch (e) { /* keep empty */ }
        this.syncOptions(card, true);
      }
    }

    /* --------------------------------------------------------------- measure */
    headerH() {
      const set = new Set();
      document.querySelectorAll('.shopify-section-group-header-group, #shopify-section-header, #shopify-section-announcement-bar')
        .forEach((el) => { if (!el.contains(this)) set.add(el); });
      let h = 0;
      set.forEach((el) => {
        for (const o of set) if (o !== el && o.contains(el)) return;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return;
        h += el.getBoundingClientRect().height;
      });
      if (!h) {
        const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dp-header-h'));
        if (v > 0) h = v;
      }
      return h;
    }

    measure() {
      if (!this.stage) return;
      const phone = window.matchMedia(MQ_PHONE).matches;
      const wasPhone = this.phone;
      this.phone = phone;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let frameH;
      if (phone) {
        // Latch the phone height: ignore URL-bar resizes (< 160px) unless the width changes.
        if (this.vhLatch == null || vw !== this.vwLatch || Math.abs(vh - this.vhLatch) >= 160) {
          this.vhLatch = vh;
          this.vwLatch = vw;
        }
        frameH = this.mhMode === 'custom' ? this.vhLatch * this.mhVh / 100 : Math.max(380, this.vhLatch - this.headerH());
      } else {
        const hh = this.fit ? this.headerH() : 0;
        frameH = this.hMode === 'custom' ? Math.max(380, vh * this.hVh / 100 - hh) : Math.max(380, vh - hh);
      }
      frameH = Math.round(frameH);
      if (frameH !== this.frameH) {
        this.frameH = frameH;
        this.style.setProperty('--rw-frame-h', frameH + 'px');
      }
      if (wasPhone === true && !phone) this.closeSheet(false);
      if (wasPhone != null && wasPhone !== phone && this.bodies) this.updateBodyA11y();

      const mode = phone ? this.styleM : this.styleD;
      if (mode !== this.mode) {
        const first = this.mode == null;
        this.mode = mode;
        this.classList.toggle('rw--ring', mode === 'ring');
        this.classList.toggle('rw--classic', mode === 'classic');
        if (!first) this.resetBodies();
      }

      const W = this.stage.clientWidth;
      const H = this.stage.clientHeight;
      this.W = W;
      this.H = H;
      const ring = mode === 'ring';
      const fs = ring ? 1.08 : 1;
      const C = phone ? CLASSIC_M : CLASSIC_D;
      this.fs = fs;
      this.cc = C;
      const modelH = ring
        ? Math.max(200, Math.round((H - 34 - 18) / fs))
        : Math.max(200, Math.round(H - (phone ? 24 : 36) - 18));
      const hx = ring ? 0.5 * W : C.ax * W;
      const hy = ring ? 34 : C.ay;
      const st = this.stage.style;
      st.setProperty('--rw-model-h', modelH + 'px');
      st.setProperty('--rw-hx', hx.toFixed(1) + 'px');
      st.setProperty('--rw-hy', hy + 'px');
      st.setProperty('--rw-fs', String(fs));
      this.style.setProperty('--rw-ax', (W ? (hx / W) * 100 : 40).toFixed(2) + '%');
      this.unit = ring ? Math.max(phone ? 90 : 120, 0.3 * W) : Math.max(phone ? 90 : 120, W * C.sx * 1.6);
      const w = modelH * 0.5625;
      this.bodies.forEach((s) => { s.w = w; });
      if (this.zoomed) this.sizeLb();
      this.renderAll();
      this.kick();
    }

    onResize = () => {
      clearTimeout(this.resizeT);
      this.resizeT = setTimeout(() => this.measure(), 120);
    };

    onVis = () => {
      if (!document.hidden) { this.kick(); this.restartBar(); }
    };

    resetBodies() {
      this.cur = this.target;
      this.vel = 0;
      this.bodies.forEach((s) => {
        s.goal = wrap(s.a - this.target, this.N);
        s.x = s.g = s.goal;
        s.v = 0;
        s.trip = false;
      });
      this.updateBodyA11y();
    }

    /* ---------------------------------------------------------------- render */
    put(s, x, bottom, scale, op, blur, z) {
      const half = (s.w * scale) / 2;
      if (x + half < -4 || x - half > this.W + 4) op = 0;
      const st = s.el.style;
      st.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
      const o = Math.round(clamp(op, 0, 1) * 1000) / 1000;
      if (o !== s.op) {
        s.op = o;
        st.opacity = String(o);
        st.visibility = o < 0.01 ? 'hidden' : '';
        st.pointerEvents = o < 0.5 ? 'none' : '';
      }
      st.zIndex = String(z);
      const q = this.phone ? 2 : 10; // half-pixel blur steps on phones: fewer repaints per frame
      const b = Math.round(Math.max(0, blur) * q) / q;
      if (b !== s.blur) {
        s.blur = b;
        st.filter = b > 0.05 ? `blur(${b}px)` : '';
      }
    }

    renderAll() {
      if (!this.W || !this.bodies) return;
      if (this.mode === 'ring') this.renderRing();
      else this.renderClassic();
    }

    renderRing() {
      const { W, H, N, fs } = this;
      const step = (2 * Math.PI) / N;
      const mob = this.phone;
      const cx = 0.5 * W;
      const R = (mob ? 0.72 : 0.62) * W;
      const P = (mob ? 1.9 : 1.65) * W;
      const floor = H - 34;
      const horizon = 0.36 * H;
      for (const s of this.bodies) {
        let phi = wrap((s.a - this.cur) * step, 2 * Math.PI);
        if (phi > Math.PI) phi -= 2 * Math.PI;
        const z = R * (1 - Math.cos(phi));
        const persp = P / (P + z);
        const sl = Math.abs(phi) / step;
        const scale = persp * (1 + (fs - 1) * clamp(1 - sl, 0, 1));
        const x = cx + R * Math.sin(phi) * persp;
        const feet = horizon + (floor - horizon) * persp;
        const blur = this.optBlur ? (sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5)) : 0;
        let op = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1);
        if (this.still && sl < 0.02) op = 0; // the identical hero takes the front place
        this.put(s, x, H - feet, scale, op, blur, Math.round(scale * 1000));
      }
    }

    renderClassic() {
      const { W } = this;
      const C = this.cc;
      const mblurOn = this.optMblur && !this.phone && !this.rm;
      for (const s of this.bodies) {
        let k = s.x;
        let e = -1;
        if (s.trip) {
          const span = Math.abs(s.goal - s.from) || 1;
          const u = clamp(Math.abs(s.x - s.from) / span, 0, 1);
          if (s.goal > s.from) {
            if (u < 0.5) e = 2 * u * 1.4;
            else k = s.goal + 2 * (1 - u);
          } else if (u < 0.5) k = s.from + 2 * u;
          else e = 2 * (1 - u) * 1.4;
        } else if (k < 0) e = Math.min(-k, 1.4);
        const mb = mblurOn ? Math.min(3, Math.abs(s.v) * 0.9) : 0;
        if (e >= 0) {
          this.put(s, W * (C.ax - C.ex * e), C.ay - 22 * e, 1 + 0.14 * e, Math.max(0, 1 - 1.05 * e),
            (this.optBlur ? 4 * Math.min(e, 1) : 0) + mb, 1100);
        } else {
          let op = k <= C.d - 1 ? 1 - 0.13 * k : Math.max(0, (1 - 0.13 * (C.d - 1)) * (C.d - k));
          if (this.still && Math.abs(k) < 0.02) op = 0;
          const blur = (this.optBlur ? Math.min(0.9 * k, 3.2) : 0) + mb;
          this.put(s, W * (C.ax + C.sx * k), C.ay + C.sy * k, Math.pow(C.sr, k), op, blur, 1000 - Math.round(10 * k));
        }
      }
    }

    /* ------------------------------------------------------------- physics */
    step(dt) {
      const K = this.K;
      const C = this.C;
      const h = dt / 3;
      if (this.mode === 'ring') {
        if (this.rm) { this.cur = this.target; this.vel = 0; return false; }
        for (let i = 0; i < 3; i++) {
          const acc = -K * (this.cur - this.target) - C * this.vel;
          this.vel += acc * h;
          this.cur += this.vel * h;
        }
        if (Math.abs(this.cur - this.target) <= 0.0005 && Math.abs(this.vel) <= 0.0005) {
          this.cur = this.target;
          this.vel = 0;
          return false;
        }
        return true;
      }
      let moving = false;
      for (const s of this.bodies) {
        const goal = wrap(s.a - this.target, this.N);
        if (Math.abs(goal - s.goal) > this.N / 2) { s.trip = true; s.from = s.x; }
        s.goal = goal;
        if (this.rm) { s.x = s.g = goal; s.v = 0; s.trip = false; continue; }
        const tau = this.dragging ? 0.016 : s.trip ? 0.1 : 0.03 + this.feel.lag * Math.min(goal, 4);
        s.g += (goal - s.g) * (1 - Math.exp(-dt / tau));
        for (let i = 0; i < 3; i++) {
          const acc = -K * (s.x - s.g) - C * s.v;
          s.v += acc * h;
          s.x += s.v * h;
        }
        if (s.trip && Math.abs(s.x - goal) < 0.02) s.trip = false;
        if (Math.abs(s.x - goal) <= 0.0006 && Math.abs(s.v) <= 0.0006 && Math.abs(s.g - goal) <= 0.0006) {
          s.x = s.g = goal;
          s.v = 0;
          s.trip = false;
        } else moving = true;
      }
      return moving;
    }

    frame = (t) => {
      this.raf = 0;
      if (!this.bodies) return;
      const dt = this.lastT ? Math.min(0.034, (t - this.lastT) / 1000) : 1 / 60;
      this.lastT = t;
      const moving = this.step(dt);
      const busy = moving || this.dragging;
      this.setStill(!busy);
      this.renderAll();
      if (busy && this.visible && !document.hidden) this.raf = requestAnimationFrame(this.frame);
      else this.lastT = 0;
    };

    kick() {
      if (!this.bodies || !this.revealed) return;
      if (!this.raf && this.visible && !document.hidden) this.raf = requestAnimationFrame(this.frame);
    }

    setStill(v) {
      if (this.still === v) return;
      this.still = v;
      this.classList.toggle('rw--still', v);
    }

    /* ------------------------------------------------------------ navigation */
    moveTo(T) {
      this.target = T;
      this.setStill(false);
      this.setIndex(wrap(Math.round(T), this.n));
      this.kick();
    }

    next() { this.moveTo(Math.round(this.target) + 1); }

    prev() { this.moveTo(Math.round(this.target) - 1); }

    go(i) {
      let d = wrap(i - this.index, this.n);
      if (d > this.n / 2) d -= this.n;
      this.moveTo(Math.round(this.target) + d);
    }

    updateBodyA11y() {
      const front = Math.round(this.target);
      const ring = this.mode === 'ring';
      for (const s of this.bodies) {
        let k = wrap(s.a - front, this.N);
        if (ring && k > this.N / 2) k -= this.N;
        s.rank = k;
        const on = k !== 0 && Math.abs(k) <= (ring ? 2 : 3);
        // On larger screens the ticks do the same job, so the figures are not extra Tab stops.
        if (s.hit) s.hit.tabIndex = on && this.phone ? 0 : -1;
        if (on) s.el.removeAttribute('aria-hidden');
        else s.el.setAttribute('aria-hidden', 'true');
      }
    }

    setIndex(i, silent = false) {
      const prev = this.index;
      const first = !this._indexed;
      this.updateBodyA11y();
      if (!first && prev === i) return;
      this._indexed = true;
      this.index = i;
      const quiet = first || silent;
      if (!first) {
        this.closeLb();
        if (this.phone) this.closeSheet(false);
      }
      this.style.setProperty('--rw-progress', ((i + 1) / this.n).toFixed(3));
      this.heroes.forEach((h, j) => {
        const on = j === i;
        h.classList.toggle('is-on', on);
        h.classList.toggle('was', !first && j === prev && !on);
        if (on) h.removeAttribute('aria-hidden');
        else h.setAttribute('aria-hidden', 'true');
        const z = h.querySelector('[data-rw-zoom]');
        if (z) z.tabIndex = on ? 0 : -1;
        if (!this.classList.contains('rw--popup')) h.querySelectorAll('.rw__pin').forEach((p) => { p.tabIndex = on ? 0 : -1; });
      });
      if (!quiet && !this.rm) this.sweep();
      if (!quiet && this.live) this.live.textContent = this.heroes[i].dataset.label || '';
      this.ticks.forEach((t, j) => {
        t.setAttribute('aria-current', j === i ? 'true' : 'false');
        t.classList.toggle('is-past', j < i);
      });
      this.panels.forEach((p, j) => {
        p.hidden = j !== i;
        if (!quiet) p.classList.remove('is-in');
      });
      const panel = this.panels[i];
      if (panel && !quiet) {
        void panel.offsetWidth;
        panel.classList.add('is-in');
      }
      const tpl = panel && panel.querySelector('[data-rw-pieces-text]');
      if (this.piecesEl && tpl) {
        const txt = (tpl.content ? tpl.content.textContent : tpl.textContent).trim();
        this.piecesEl.textContent = txt;
        if (!quiet) {
          this.piecesEl.classList.remove('is-swap');
          void this.piecesEl.offsetWidth;
          this.piecesEl.classList.add('is-swap');
        }
      }
      this.hot(0);
      this.restartBar();
    }

    sweep() {
      const s = this.stage;
      s.classList.remove('is-sweep');
      void s.offsetWidth;
      s.classList.add('is-sweep');
      clearTimeout(this.sweepT);
      this.sweepT = setTimeout(() => s.classList.remove('is-sweep'), 1600);
    }

    /* -------------------------------------------------------------- autoplay */
    play(on) {
      this.playing = !!on;
      this.classList.toggle('is-playing', this.playing);
      if (this.autoBtn) this.autoBtn.setAttribute('aria-pressed', String(this.playing));
      // Automatic look changes are not announced; changes the shopper makes are.
      if (this.live) this.live.setAttribute('aria-live', this.playing ? 'off' : 'polite');
      this.restartBar();
    }

    restartBar() {
      clearTimeout(this.timer);
      if (!this.ticks) return;
      this.ticks.forEach((t) => t.classList.remove('is-run'));
      if (!this.playing) return;
      const t = this.ticks[this.index];
      if (t) {
        void t.offsetWidth;
        t.classList.add('is-run');
      }
      this.timer = setTimeout(this.onTimer, this.speed);
    }

    onTimer = () => {
      if (this.playing && this.visible && !this.dragging && !document.hidden && !this.panelHover && !this.focusInside && !this.zoomed && !this.engaged && !this.sheet) this.next();
      else this.restartBar();
    };

    engage() {
      this.engaged = true;
      if (this.playing) this.play(false);
    }

    onFocusIn = (e) => {
      // Only keyboard-style focus holds autoplay; a mouse click on the stage should not stop it.
      const t = e.target;
      let kb = true;
      try { kb = !(t instanceof Element) || t.matches(':focus-visible'); } catch (err) { /* older browsers: treat as keyboard */ }
      if (kb) this.focusInside = true;
    };

    onFocusOut = (e) => {
      const to = e.relatedTarget;
      if (to instanceof Node && (this.contains(to) || (this.sheet && this.sheet.host.contains(to)))) return;
      this.focusInside = false;
      this.restartBar();
    };

    onRMChange = () => {
      this.rm = this.mqRM.matches;
      if (!this.rm) return;
      // Reduced motion switched on while the page is open: stop everything that moves.
      this.play(false);
      if (this.cursor) { this.cursor.remove(); this.cursor = null; this.classList.remove('rw--cursor'); }
      this.renderAll();
      this.kick();
    };

    onCartChange = (e) => {
      const cart = e.detail && e.detail.cart;
      if (!cart || !Array.isArray(cart.items)) return;
      // A piece removed elsewhere (cart drawer, cart page) can be added again here.
      const inCart = new Set(cart.items.map((it) => String(it.variant_id || it.id)));
      this.cards.forEach((card) => {
        if (!card.classList.contains('is-added')) return;
        const id = card.dataset.variantId || card.dataset.addedId || card.dataset.selected;
        if (id && inCart.has(String(id))) return;
        this.unmarkAdded(card);
      });
    };

    /* ------------------------------------------------------- pointer & keys */
    onDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.zoomed) return;
      this.ptr = {
        id: e.pointerId, x0: e.clientX, y0: e.clientY, t: this.target, drag: false,
        type: e.pointerType, samples: [{ x: e.clientX, time: e.timeStamp }]
      };
    };

    onMove = (e) => {
      if (this.cursor && e.pointerType === 'mouse') this.onCursorMove(e);
      const p = this.ptr;
      if (!p || p.id !== e.pointerId) return;
      if (p.type === 'mouse' && e.buttons === 0) { this.endDrag(e); return; }
      const dx = e.clientX - p.x0;
      const dy = e.clientY - p.y0;
      if (!p.drag) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
          p.drag = true;
          this.dragging = true;
          this.classList.add('is-dragging');
          try { this.stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
          this.setStill(false);
          this.cursorState();
        } else if (Math.abs(dy) > 10) {
          this.ptr = null; // vertical scroll wins
          return;
        } else return;
      }
      if (e.cancelable) e.preventDefault();
      p.samples.push({ x: e.clientX, time: e.timeStamp });
      if (p.samples.length > 6) p.samples.shift();
      this.target = p.t - dx / this.unit;
      this.kick();
    };

    onUp = (e) => {
      const p = this.ptr;
      if (!p || p.id !== e.pointerId) return;
      this.endDrag(e);
    };

    onLost = (e) => {
      if (this.ptr && this.ptr.id === e.pointerId && this.ptr.drag) this.endDrag(e);
    };

    endDrag(e) {
      const p = this.ptr;
      this.ptr = null;
      if (!p || !p.drag) return;
      this.dragging = false;
      this.classList.remove('is-dragging');
      try { this.stage.releasePointerCapture(p.id); } catch (err) { /* ignore */ }
      const s = p.samples;
      const f = s[0];
      const l = s[s.length - 1];
      const vx = l.time > f.time ? (l.x - f.x) / (l.time - f.time) : 0;
      const endX = e && e.type !== 'pointercancel' && e.clientX ? e.clientX : l.x;
      const dx = endX - p.x0;
      const sign = -1;
      const from = Math.round(p.t);
      this.engage();
      if (this.phone) {
        // One swipe, one look.
        this.moveTo(Math.abs(dx) > 30 || Math.abs(vx) > 0.3 ? from + sign * (dx > 0 ? 1 : -1) : from);
      } else {
        let i = Math.round(this.target + (sign * vx * 160) / this.unit);
        if (i === from && Math.abs(vx) > 0.3) i = from + (vx < 0 ? 1 : -1);
        i = clamp(i, from - 2, from + 2);
        this.moveTo(i);
      }
      this.suppressUntil = performance.now() + 60;
      this.cursorState();
      this.kick();
    }

    onWheel = (e) => {
      if (this.zoomed) return;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (this.wheelLock) return;
      this.wheelAcc += e.deltaX;
      if (Math.abs(this.wheelAcc) > 45) {
        if (this.wheelAcc > 0) this.next();
        else this.prev();
        this.wheelAcc = 0;
        this.wheelLock = true;
        clearTimeout(this.wheelT);
        this.wheelT = setTimeout(() => { this.wheelLock = false; }, 520);
      }
    };

    onStageKey = (e) => {
      if (e.target !== this.stage) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); this.next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this.prev(); }
    };

    onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (this.sheet) { e.preventDefault(); this.closeSheet(true); return; }
      const picker = e.target instanceof Element ? e.target.closest('[data-rw-picker]') : null;
      if (picker && !picker.hidden) { e.preventDefault(); this.closePicker(picker, true); return; }
      if (this.zoomed) { e.preventDefault(); this.closeLb(); }
    };

    onClickCapture = (e) => {
      if (performance.now() < this.suppressUntil) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    };

    onClick = (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      let el;
      if ((el = t.closest('[data-rw-pick-close]'))) {
        if (this.sheet && (this.sheet.host.contains(el))) this.closeSheet(true);
        else this.closePicker(el.closest('[data-rw-picker]'), true);
        return;
      }
      if (t.closest('[data-rw-zoom-close]')) { this.closeLb(); return; }
      if (this.zoomed && this.lb && this.lb.contains(t) && !t.closest('.rw__lb-model, .rw__lb-top')) { this.closeLb(); return; }
      if (t.closest('[data-rw-zoom]')) { this.openLb(); return; }
      if (t.closest('[data-rw-next]')) { this.next(); return; }
      if (t.closest('[data-rw-prev]')) { this.prev(); return; }
      if ((el = t.closest('[data-rw-tick]'))) { this.go(+el.dataset.rwTick); return; }
      if (t.closest('[data-rw-auto]')) {
        if (!this.playing) this.engaged = false;
        this.play(!this.playing);
        return;
      }
      if ((el = t.closest('[data-rw-pin]'))) {
        this.engage();
        this.hot(+el.dataset.rwPin, true);
        if (e.detail === 0) {
          // Keyboard: take the shopper to the piece's row, where it can be opened or added.
          const panel = this.panels[this.index];
          const link = panel && panel.querySelector(`[data-rw-card="${el.dataset.rwPin}"] .rw__name`);
          if (link) link.focus({ preventScroll: false });
        }
        return;
      }
      if ((el = t.closest('[data-rw-go]'))) {
        const b = this.bodies.find((x) => x.hit === el);
        if (!b) return;
        const front = Math.round(this.target);
        let k = wrap(b.a - front, this.N);
        if (this.mode === 'ring' && k > this.N / 2) k -= this.N;
        if (k === 0) this.openLb();
        else if (Math.abs(k) < 6) {
          this.moveTo(front + k);
          // The pressed figure becomes the front one and leaves the Tab order: keep focus on the stage.
          if (document.activeElement === el) this.stage.focus({ preventScroll: true });
        }
        return;
      }
      if ((el = t.closest('[data-rw-confirm]'))) { this.confirm(el); return; }
      if ((el = t.closest('[data-rw-add]'))) { this.plus(el); return; }
      if ((el = t.closest('[data-rw-all]'))) { this.addAll(el); }
    };

    onChange = (e) => {
      const r = e.target;
      if (!(r instanceof HTMLInputElement) || !r.matches('[data-rw-option]')) return;
      const picker = r.closest('[data-rw-picker]');
      const card = this.cards.find((c) => c._picker === picker);
      if (!card) return;
      this.engage();
      this.syncOptions(card, false);
    };

    onOver = (e) => {
      if (e.pointerType !== 'mouse' || !(e.target instanceof Element)) return;
      const card = e.target.closest('.rw__item[data-rw-card]');
      if (card && card !== this.hoverCard) {
        this.hoverCard = card;
        this.hot(+card.dataset.rwCard);
      }
    };

    onOut = (e) => {
      if (e.pointerType !== 'mouse' || !this.hoverCard) return;
      if (!(e.relatedTarget instanceof Node) || !this.hoverCard.contains(e.relatedTarget)) {
        this.hoverCard = null;
        this.hot(0);
      }
    };

    onBlockSelect = (e) => {
      const det = e.detail || {};
      if (det.sectionId !== this.dataset.sectionId) return;
      const i = this.heroes.findIndex((h) => h.dataset.blockId === det.blockId);
      if (i < 0) return;
      this.engaged = true;
      this.play(false);
      this.go(i);
    };

    onSectionSelect = (e) => {
      const det = e.detail || {};
      if (det.sectionId === this.dataset.sectionId) this.play(false);
    };

    /* ---------------------------------------------------------- hot linking */
    hot(n, scroll = false) {
      this.querySelectorAll('.is-hot').forEach((x) => x.classList.remove('is-hot'));
      if (!n) return;
      const scope = this.zoomed ? this.lbStage : this.heroes[this.index];
      const pin = scope && scope.querySelector(`[data-rw-pin="${n}"]`);
      if (pin) pin.classList.add('is-hot');
      const panel = this.panels[this.index];
      const card = panel && panel.querySelector(`[data-rw-card="${n}"]`);
      if (!card) return;
      card.classList.add('is-hot');
      if (scroll) this.reveal(card);
    }

    reveal(card) {
      const list = card.closest('.rw__items');
      if (!list) return;
      const behavior = this.rm ? 'auto' : 'smooth';
      const cr = card.getBoundingClientRect();
      const lr = list.getBoundingClientRect();
      if (list.scrollWidth > list.clientWidth + 2) {
        list.scrollTo({ left: list.scrollLeft + cr.left - lr.left - 20, behavior });
      } else if (list.scrollHeight > list.clientHeight + 2) {
        list.scrollTo({ top: list.scrollTop + cr.top - lr.top - 12, behavior });
      } else if (cr.top < 0 || cr.bottom > window.innerHeight - 140) {
        window.scrollBy({ top: cr.top - 0.3 * window.innerHeight, behavior });
      }
    }

    /* ------------------------------------------------------------- pickers */
    groups(picker) {
      const groups = [];
      picker.querySelectorAll('input[data-rw-option]').forEach((r) => {
        const i = +r.dataset.rwOption || 0;
        (groups[i] = groups[i] || []).push(r);
      });
      return groups;
    }

    syncOptions(card, initial) {
      const picker = card._picker;
      if (!picker) return;
      const groups = this.groups(picker);
      const sel = groups.map((g) => { const c = g && g.find((r) => r.checked); return c ? c.value : null; });
      const vars = card._variants;
      const match = vars.find((v) => v.o.every((val, i) => val === sel[i]));
      groups.forEach((g, i) => {
        if (!g) return;
        g.forEach((r) => {
          const ok = vars.some((v) => v.a && v.o[i] === r.value && v.o.every((val, j) => j === i || sel[j] == null || val === sel[j]));
          const pill = r.closest('.rw__pill');
          if (pill) {
            pill.classList.toggle('is-unavailable', !ok);
            const na = pill.querySelector('[data-rw-na]');
            if (na) na.hidden = ok;
          }
        });
      });
      const confirm = picker.querySelector('[data-rw-confirm]');
      const label = confirm && confirm.querySelector('[data-rw-confirm-label]');
      const avail = !!(match && match.a);
      if (confirm) confirm.disabled = !avail;
      if (label) label.textContent = avail ? label.dataset.add : label.dataset.soldout;
      if (match) {
        card.dataset.selected = String(match.id);
        if (match.p != null && String(match.p) !== card.dataset.price) {
          card.dataset.price = String(match.p);
          if (!initial) {
            const txt = money(match.p, this.currency);
            [card, picker].forEach((root) => root.querySelectorAll('[data-rw-price]').forEach((el) => { el.textContent = txt; }));
          }
        }
      } else delete card.dataset.selected;
      card._avail = avail;
      if (!initial) {
        card.dataset.touched = '1';
        this.updateTotals(card.closest('[data-rw-panel]'));
      }
    }

    isReady(card) {
      if (card.dataset.variantId) return true;
      if (!card.dataset.touched || !card.dataset.selected) return false;
      const v = card._variants.find((x) => String(x.id) === card.dataset.selected);
      return !!(v && v.a);
    }

    panelCards(panel) {
      return Array.from(panel.querySelectorAll('.rw__item[data-rw-card]:not([data-soldout])'));
    }

    updateTotals(panel) {
      if (!panel) return;
      const cards = this.panelCards(panel);
      const sum = cards.reduce((t, c) => t + (+c.dataset.price || 0), 0);
      const bundle = this.discount > 0 && cards.length > 1 ? Math.floor((sum * (100 - this.discount)) / 100) : sum;
      const full = panel.querySelector('[data-rw-total-full]');
      if (full) full.textContent = money(sum, this.currency);
      const tot = panel.querySelector('[data-rw-total]');
      if (tot) tot.textContent = money(bundle, this.currency);
      const m = panel.querySelector('.rw__cta-m');
      if (m && m.dataset.tpl) m.textContent = m.dataset.tpl.replace('[total]', money(bundle, this.currency));
    }

    focusPicker(picker) {
      const r = picker.querySelector('input[data-rw-option]:checked') || picker.querySelector('input[data-rw-option]');
      if (r) { try { r.focus({ preventScroll: true }); } catch (e) { r.focus(); } }
    }

    plus(btn) {
      const card = btn.closest('.rw__item');
      if (!card || card.classList.contains('is-added') || card.classList.contains('is-loading') || card.hasAttribute('data-soldout')) return;
      this.engage();
      if (card.dataset.variantId) { this.addCards([card], 'one'); return; }
      const picker = card._picker;
      if (!picker) return;
      if (this.phone) {
        if (this.sheet && this.sheet.card === card) this.closeSheet(true);
        else this.openSheet(card);
        return;
      }
      if (picker.hidden) this.openInline(card, true);
      else this.closePicker(picker, false);
    }

    openInline(card, focus) {
      const picker = card._picker;
      if (!picker) return;
      picker.hidden = false;
      card.classList.add('is-picking');
      if (card._add) card._add.setAttribute('aria-expanded', 'true');
      if (focus) this.focusPicker(picker);
      this.reveal(card);
    }

    closePicker(picker, focusBack) {
      if (!picker) return;
      if (this.sheet && this.sheet.picker === picker) { this.closeSheet(focusBack); return; }
      const card = this.cards.find((c) => c._picker === picker);
      picker.hidden = true;
      if (!card) return;
      card.classList.remove('is-picking');
      if (card._add && !card.classList.contains('is-added')) card._add.setAttribute('aria-expanded', 'false');
      if (focusBack && card._add) card._add.focus({ preventScroll: true });
    }

    openSheet(card) {
      const picker = card._picker;
      if (!picker) return;
      this.closeSheet(false);
      const host = document.createElement('div');
      host.className = 'rw-sheet-host';
      const cs = getComputedStyle(this);
      SHEET_VARS.forEach((v) => {
        const val = cs.getPropertyValue(v);
        if (val) host.style.setProperty(v, val.trim());
      });
      host.style.fontFamily = cs.fontFamily;
      host.style.color = cs.color;
      const scrim = document.createElement('button');
      scrim.type = 'button';
      scrim.className = 'rw__pick-scrim';
      scrim.setAttribute('data-rw-pick-close', '');
      scrim.setAttribute('aria-hidden', 'true');
      scrim.tabIndex = -1;
      host.append(scrim, picker);
      picker.hidden = false;
      picker.setAttribute('role', 'dialog');
      picker.setAttribute('aria-modal', 'true');
      picker.setAttribute('aria-label', card.dataset.title || '');
      document.body.appendChild(host);
      const hsig = new AbortController();
      host.addEventListener('click', this.onClick, { signal: hsig.signal });
      host.addEventListener('change', this.onChange, { signal: hsig.signal });
      host.addEventListener('keydown', this.onKey, { signal: hsig.signal });
      host.addEventListener('keydown', (e) => this.trapTab(e, picker), { signal: hsig.signal });
      this.sheet = { host, card, picker, ac: hsig };
      this.classList.add('rw--picking');
      card.classList.add('is-picking');
      if (card._add) card._add.setAttribute('aria-expanded', 'true');
      lockScroll(true);
      requestAnimationFrame(() => host.classList.add('is-open'));
      this.focusPicker(picker);
    }

    trapTab(e, picker) {
      if (e.key !== 'Tab') return;
      const f = Array.from(picker.querySelectorAll('button:not([disabled]), input:checked, a[href]'));
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    closeSheet(focusBack) {
      const s = this.sheet;
      if (!s) return;
      this.sheet = null;
      s.ac.abort();
      s.picker.hidden = true;
      s.picker.removeAttribute('role');
      s.picker.removeAttribute('aria-modal');
      s.picker.removeAttribute('aria-label');
      s.card.appendChild(s.picker);
      s.card.classList.remove('is-picking');
      if (s.card._add && !s.card.classList.contains('is-added')) s.card._add.setAttribute('aria-expanded', 'false');
      s.host.remove();
      this.classList.remove('rw--picking');
      lockScroll(false);
      if (focusBack && s.card._add) s.card._add.focus({ preventScroll: true });
    }

    /* ---------------------------------------------------------------- cart */
    setMsg(panel, text) {
      const m = panel && panel.querySelector('[data-rw-msg]');
      if (!m) return;
      m.textContent = text || '';
      m.classList.remove('is-new');
      if (text) {
        void m.offsetWidth;
        m.classList.add('is-new');
      }
    }

    confirm(btn) {
      const picker = btn.closest('[data-rw-picker]');
      const card = this.cards.find((c) => c._picker === picker);
      if (!card || card.classList.contains('is-loading') || card.classList.contains('is-added')) return;
      card.dataset.touched = '1';
      if (!this.isReady(card)) {
        this.setMsg(card.closest('[data-rw-panel]'), this.msg.unavailable);
        return;
      }
      this.addCards([card], 'one');
    }

    qtyMap(cart) {
      const m = new Map();
      if (cart && Array.isArray(cart.items)) {
        cart.items.forEach((it) => {
          const id = String(it.variant_id || it.id);
          m.set(id, (m.get(id) || 0) + (Number(it.quantity) || 0));
        });
      }
      return m;
    }

    async addCards(cards, kind, cta) {
      if (!cards.length) return;
      const panel = cards[0].closest('[data-rw-panel]');
      const items = cards.map((c) => ({ id: +(c.dataset.variantId || c.dataset.selected), quantity: 1 }));
      const d0 = DP();
      const before = d0.cart && d0.cart.state ? this.qtyMap(d0.cart.state) : null;
      const opener = cta || (cards[0] && cards[0]._add) || null;
      this.setMsg(panel, '');
      cards.forEach((c) => c.classList.add('is-loading'));
      if (cta) cta.classList.add('is-loading');
      try {
        await cartAdd(items);
        const inSheet = this.sheet && cards.includes(this.sheet.card);
        cards.forEach((c, j) => { c.dataset.addedId = String(items[j].id); this.markAdded(c); });
        if (inSheet) this.closeSheet(true);
        if (this.phone && !this.rm && navigator.vibrate) { try { navigator.vibrate(12); } catch (e) { /* ignore */ } }
        this.checkComplete(panel);
        if (this.afterAdd === 'open-cart') cartOpen(opener);
        else {
          const d = DP();
          const text = kind === 'look' ? this.msg.look : kind === 'some' ? this.msg.some : this.msg.one;
          if (typeof d.toast === 'function') d.toast(text);
          else if (this.live) this.live.textContent = text;
        }
      } catch (err) {
        const text = (err && err.message) || this.msg.error;
        this.setMsg(panel, text);
        const d = DP();
        if (typeof d.toast === 'function') d.toast(text);
        this.reconcile(cards, items, before, panel);
      } finally {
        cards.forEach((c) => c.classList.remove('is-loading'));
        if (cta) cta.classList.remove('is-loading');
      }
    }

    /* After a failed add, read the cart again: if some of the pieces did get in, show them as
       added, so a second try does not add them twice; the header count is refreshed too. */
    reconcile(cards, items, before, panel) {
      const d = DP();
      if (!d.cart || typeof d.cart.get !== 'function') return;
      d.cart.get().then((cart) => {
        if (!this.ready) return;
        const after = this.qtyMap(cart);
        let changed = false;
        if (before) {
          cards.forEach((c, j) => {
            const id = String(items[j].id);
            if ((after.get(id) || 0) > (before.get(id) || 0)) {
              c.dataset.addedId = id;
              this.markAdded(c);
              changed = true;
            }
          });
        }
        if (changed) {
          this.checkComplete(panel);
          document.dispatchEvent(new CustomEvent('dp:cart:change', { detail: { cart, source: 'add' } }));
        }
      }).catch(() => {});
    }

    unmarkAdded(card) {
      card.classList.remove('is-added');
      delete card.dataset.addedId;
      const b = card._add;
      if (b) {
        if (b.dataset.idleLabel) b.setAttribute('aria-label', b.dataset.idleLabel);
        b.removeAttribute('aria-disabled');
        if (card._picker) b.setAttribute('aria-expanded', 'false');
      }
      const panel = card.closest('[data-rw-panel]');
      if (panel && panel.classList.contains('is-complete')) {
        panel.classList.remove('is-complete');
        const cta = panel.querySelector('[data-rw-all]');
        if (cta) cta.removeAttribute('aria-disabled');
      }
    }

    markAdded(card) {
      card.classList.remove('is-picking');
      card.classList.add('is-added');
      if (card._picker && card._picker.parentNode === card) card._picker.hidden = true;
      const b = card._add;
      if (b) {
        if (!b.dataset.idleLabel) b.dataset.idleLabel = b.getAttribute('aria-label') || '';
        if (b.dataset.addedLabel) b.setAttribute('aria-label', b.dataset.addedLabel);
        b.removeAttribute('aria-expanded');
        b.setAttribute('aria-disabled', 'true');
      }
    }

    checkComplete(panel) {
      if (!panel) return;
      const cards = this.panelCards(panel);
      if (cards.length && cards.every((c) => c.classList.contains('is-added'))) {
        panel.classList.add('is-complete');
        this.setMsg(panel, '');
        const cta = panel.querySelector('[data-rw-all]');
        if (cta) cta.setAttribute('aria-disabled', 'true');
      }
    }

    addAll(cta) {
      const panel = cta.closest('[data-rw-panel]');
      if (!panel || panel.classList.contains('is-complete') || cta.classList.contains('is-loading')) return;
      this.engage();
      this.setMsg(panel, '');
      const cards = this.panelCards(panel).filter((c) => !c.classList.contains('is-added') && !c.classList.contains('is-loading'));
      const ready = cards.filter((c) => this.isReady(c));
      const pending = cards.filter((c) => !ready.includes(c));
      if (ready.length) this.addCards(ready, pending.length ? (ready.length > 1 ? 'some' : 'one') : 'look', cta);
      if (pending.length) {
        // Sizes are never guessed: open the pickers and say which pieces need one.
        if (this.phone) this.openSheet(pending[0]);
        else {
          pending.forEach((c) => this.openInline(c, false));
          this.reveal(pending[0]);
          this.focusPicker(pending[0]._picker);
        }
        this.setMsg(panel, this.msg.choose.replace('[items]', pending.map((c) => c.dataset.title).join(', ')));
      }
    }

    /* ---------------------------------------------------------------- popup */
    flipAt(a, b) {
      if (!b.height) return '';
      return `translate3d(${(a.left - b.left).toFixed(1)}px, ${(a.bottom - b.bottom).toFixed(1)}px, 0) scale(${(a.height / b.height).toFixed(4)})`;
    }

    sizeLb() {
      if (!this.lbModel || !this.lbStage) return;
      const r = this.lbStage.getBoundingClientRect();
      const h = Math.max(160, Math.min(r.height, r.width / 0.5625));
      this.lbModel.style.setProperty('--rw-model-h', Math.round(h) + 'px');
      this.lbModel.querySelectorAll('img').forEach((img) => { img.sizes = Math.round(h * 0.5625) + 'px'; });
    }

    openLb() {
      if (this.zoomed || !this.lb || !this.lbStage) return;
      const hero = this.heroes[this.index];
      const fig = hero && hero.querySelector('.rw__figure');
      if (!fig) return;
      this.engage();
      this.hot(0);
      clearTimeout(this.lbT);
      const ae = document.activeElement;
      this.lbOpener = ae instanceof HTMLElement && this.contains(ae) && !this.lb.contains(ae) ? ae : null;
      const wrapEl = document.createElement('div');
      wrapEl.className = 'rw__lb-model';
      const sh = hero.querySelector('.rw__shadow');
      if (sh) wrapEl.appendChild(sh.cloneNode(true));
      const f = fig.cloneNode(true);
      const zoom = f.querySelector('[data-rw-zoom]');
      if (zoom) zoom.remove();
      f.querySelectorAll('.rw__pin').forEach((p) => { p.tabIndex = 0; });
      f.querySelectorAll('img').forEach((img) => {
        img.loading = 'eager';
        img.removeAttribute('fetchpriority');
        img.classList.add('is-decoded');
      });
      const foot = hero.style.getPropertyValue('--rw-foot');
      if (foot) wrapEl.style.setProperty('--rw-foot', foot);
      wrapEl.appendChild(f);
      this.lbStage.replaceChildren(wrapEl);
      this.lbModel = wrapEl;
      this.lbIndex = this.index;
      if (this.lbKicker) this.lbKicker.textContent = `${this.lb.dataset.word || 'Look'} ${String(this.index + 1).padStart(2, '0')}`;
      if (this.lbName) this.lbName.textContent = hero.dataset.name || '';
      this.zoomed = true;
      this.lb.inert = false;
      this.lb.removeAttribute('inert');
      this.lb.setAttribute('aria-hidden', 'false');
      this.classList.add('rw--zoom');
      this.sizeLb();
      this.lbAt = '';
      if (!this.rm) {
        const a = fig.getBoundingClientRect();
        const b = f.getBoundingClientRect();
        this.lbAt = this.flipAt(a, b);
        wrapEl.style.transition = 'none';
        wrapEl.style.transformOrigin = '0 100%';
        wrapEl.style.transform = this.lbAt;
        void wrapEl.offsetWidth;
        wrapEl.style.transition = '';
        wrapEl.style.transform = '';
      }
      if (this.cursor) this.cursor.classList.remove('is-on', 'is-view', 'is-link');
      this.cOn = false;
      if (this.lbClose) this.lbClose.focus({ preventScroll: true });
    }

    closeLb() {
      if (!this.zoomed) return;
      this.zoomed = false;
      const m = this.lbModel;
      if (m && !this.rm && this.lbAt) {
        m.style.transformOrigin = '0 100%';
        m.style.transform = this.lbAt;
      }
      const hadFocus = this.lb.contains(document.activeElement);
      this.classList.remove('rw--zoom');
      this.lb.setAttribute('aria-hidden', 'true');
      if (hadFocus) {
        // Back to the button that opened the popup, when it is still the visible look's button.
        const o = this.lbOpener;
        const hero = this.heroes[this.index];
        const back = o && o.isConnected && (!o.matches('[data-rw-zoom]') || (hero && hero.contains(o))) ? o : null;
        (back || this.stage).focus({ preventScroll: true });
      }
      this.lbOpener = null;
      this.lb.inert = true;
      this.lb.setAttribute('inert', '');
      this.hot(0);
      clearTimeout(this.lbT);
      this.lbT = setTimeout(() => {
        if (this.zoomed) return;
        this.lbStage.replaceChildren();
        this.lbModel = null;
      }, this.rm ? 0 : 950);
      this.restartBar();
    }

    /* --------------------------------------------------------------- cursor */
    initCursor() {
      this.cursor = this.querySelector('[data-rw-cursor]');
      if (!this.cursor) return;
      if (!window.matchMedia(MQ_FINE).matches || this.rm || window.matchMedia('(forced-colors: active)').matches) {
        this.cursor.remove();
        this.cursor = null;
        return;
      }
      this.classList.add('rw--cursor');
      this.cx = this.cy = this.ctx = this.cty = 0;
      this.cOn = false;
      this.stage.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'mouse' || !this.cursor) return;
        this.cOn = false;
        this.cursor.classList.remove('is-on', 'is-link', 'is-view');
      }, { signal: this.ac.signal });
    }

    onCursorMove(e) {
      if (this.zoomed) return;
      const r = this.stage.getBoundingClientRect();
      this.ctx = e.clientX - r.left;
      this.cty = e.clientY - r.top;
      if (!this.cOn) {
        this.cOn = true;
        this.cx = this.ctx;
        this.cy = this.cty;
        this.cursor.classList.add('is-on');
      }
      this.cTarget = e.target;
      this.cursorState();
      if (!this.craf) this.craf = requestAnimationFrame(this.cursorLoop);
    }

    cursorLoop = () => {
      this.craf = 0;
      if (!this.cursor) return;
      const f = this.rm ? 1 : 0.18;
      this.cx += (this.ctx - this.cx) * f;
      this.cy += (this.cty - this.cy) * f;
      this.cursor.style.transform = `translate3d(${this.cx.toFixed(1)}px, ${this.cy.toFixed(1)}px, 0)`;
      if (Math.hypot(this.ctx - this.cx, this.cty - this.cy) >= 0.2) this.craf = requestAnimationFrame(this.cursorLoop);
    };

    cursorState() {
      if (!this.cursor) return;
      const t = this.cTarget instanceof Element ? this.cTarget : null;
      const drag = this.dragging;
      this.cursor.classList.toggle('is-drag', drag);
      this.cursor.classList.toggle('is-view', !drag && !!(t && t.closest('.rw__zoom')));
      this.cursor.classList.toggle('is-link', !drag && !!(t && t.closest('.rw__pin, .rw__hit')));
    }

    /* ---------------------------------------------------------- feet probe */
    detectFeet() {
      this.heroes.forEach((h, i) => {
        const url = h.dataset.probe;
        if (!url) return;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = () => {
          try {
            const w = 48;
            const hh = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
            const c = document.createElement('canvas');
            c.width = w;
            c.height = hh;
            const ctx = c.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(img, 0, 0, w, hh);
            const data = ctx.getImageData(0, 0, w, hh).data;
            let last = -1;
            for (let y = hh - 1; y >= 0 && last < 0; y--) {
              for (let x = 0; x < w; x++) {
                if (data[(y * w + x) * 4 + 3] > 40) { last = y; break; }
              }
            }
            if (last < 0) return;
            const foot = clamp((hh - 1 - last) / hh, 0, 0.4);
            if (foot <= 0) return;
            const v = foot.toFixed(4);
            h.style.setProperty('--rw-foot', v);
            this.bodies.forEach((b) => { if (b.look === i) b.el.style.setProperty('--rw-foot', v); });
          } catch (err) { /* tainted canvas: keep offset 0 */ }
        };
        img.src = url;
      });
    }
  }

  customElements.define('runway-section', RunwaySection);
})();
