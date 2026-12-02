/* ==========================================================================
   The Vault (collection.vault) - <dp-vault> custom element.
   Azaka mechanic: a fully buffered all-intra video is SEEKED (never played) by the pointer.
   No GSAP: intro / scene transitions use the Web Animations API with GSAP-equivalent curves
   (power4.out = easeOutQuint, power3.out = easeOutQuart, power2.out = easeOutCubic);
   "quickTo" followers (cursor, parallax) are time-based exponential smoothing in one rAF loop.
   ========================================================================== */
(() => {
  'use strict';
  if (window.__dpVaultLoaded) return;
  window.__dpVaultLoaded = true;

  const EASE = {
    power4Out: 'cubic-bezier(.22, 1, .36, 1)',
    power2In: 'cubic-bezier(.32, 0, .67, 0)'
  };
  const clamp = (a, b, v) => Math.min(b, Math.max(a, v));
  const mod = (n, m) => ((n % m) + m) % m;
  const finite = (v) => typeof v === 'number' && isFinite(v);
  const pad2 = (n) => (n < 10 ? '0' + n : String(n));
  const isReduced = () =>
    !!(window.DonPiton && window.DonPiton.reducedMotion) ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = () => !!(navigator.connection && navigator.connection.saveData);
  /* Phones and slow connections: load only the current scene's film, and only once the stage
     has been on screen for a moment or the shopper starts turning the piece. */
  const leanDevice = () => {
    const c = navigator.connection;
    const slow = !!(c && /(^|-)(2g|3g)$/.test(String(c.effectiveType || '')));
    return slow || window.matchMedia('(pointer: coarse)').matches;
  };
  const designMode = () => !!(window.Shopify && window.Shopify.designMode);
  const cancelAnims = (el) => el.getAnimations().forEach((a) => a.cancel());

  /* ---- Blob store: fetch -> blob -> objectURL, <= 3 scenes kept ---------- */
  class BlobStore {
    constructor() { this.map = new Map(); }
    get(url) {
      const hit = this.map.get(url);
      if (hit) return hit.promise;
      const entry = { dead: false, objUrl: null, ctrl: new AbortController() };
      entry.promise = fetch(url, { mode: 'cors', credentials: 'omit', signal: entry.ctrl.signal })
        .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
        .then((blob) => {
          if (entry.dead) throw new Error('pruned');
          entry.objUrl = URL.createObjectURL(blob);
          return entry.objUrl;
        });
      entry.promise.catch(() => { if (this.map.get(url) === entry) this.map.delete(url); });
      this.map.set(url, entry);
      return entry.promise;
    }
    prune(keep) {
      for (const [url, e] of this.map) {
        if (keep.has(url)) continue;
        e.dead = true;
        e.ctrl.abort();
        if (e.objUrl) URL.revokeObjectURL(e.objUrl);
        this.map.delete(url);
      }
    }
  }

  /* ---- Pose -> clip time ----------------------------------------------- */
  function buildMap(raw, duration) {
    let o = null;
    try { o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
    const cl = (v) => clamp(0, duration, v);
    if (o && ['fwdL', 'leftMax', 'fwdR', 'rightMax'].every((k) => finite(o[k]))) {
      return { type: 'azaka', fwdL: cl(o.fwdL), leftMax: cl(o.leftMax), fwdR: cl(o.fwdR), rightMax: cl(o.rightMax) };
    }
    const start = o && finite(o.start) ? cl(o.start) : 0;
    const end = o && finite(o.end) ? cl(o.end) : Math.max(start, duration - 0.04);
    return { type: 'linear', start, end };
  }
  function poseToTime(m, p) {
    if (m.type === 'azaka') {
      return p < 0 ? m.fwdL + -p * (m.leftMax - m.fwdL) : m.fwdR + p * (m.rightMax - m.fwdR);
    }
    return m.start + ((p + 1) / 2) * (m.end - m.start);
  }

  /* ---- One film layer: poster + (video | image sequence) ----------------- */
  class Film {
    constructor(el, vault) {
      this.el = el;
      this.vault = vault;
      this.poster = el.querySelector('.dpv-film__poster');
      this.seq = el.querySelector('[data-seq]');
      this.video = el.querySelector('.dpv-film__video');
      this.token = 0;
      this.releaseTimer = 0;
      this.reset();
    }
    reset() {
      this.token++;
      clearTimeout(this.releaseTimer);
      this.mode = 'poster';
      this.ready = false;
      this.url = null;
      this.map = null;
      this.imgs = [];
      this.imgIdx = -1;
      this.lastT = -1;
      this.el.classList.remove('is-ready');
      this.seq.textContent = '';
      this.seq.style.transform = '';
      const v = this.video;
      v.onloadeddata = v.onerror = null;
      v.removeAttribute('src');
      try { v.load(); } catch (e) { /* noop */ }
    }
    load(scene) {
      this.reset();
      const tok = this.token;
      const p = this.poster;
      if (p.dataset.h !== scene.handle) {
        p.dataset.h = scene.handle;
        p.removeAttribute('srcset'); // the server-rendered poster carries srcset, which would win over src
        p.removeAttribute('sizes');
        if (scene.poster) { p.src = scene.poster; p.hidden = false; } else { p.removeAttribute('src'); p.hidden = true; }
      }
      if (this.vault.reduced) return; // static poster only
      if (!this.vault.mediaOk) return; // lean devices: poster until the stage is in use
      if (scene.video && !saveData() && 'fetch' in window) {
        this.url = scene.video;
        this.vault.blobs.get(scene.video).then((obj) => {
          if (tok !== this.token) return;
          const v = this.video;
          v.onloadeddata = () => {
            if (tok !== this.token) return;
            v.onloadeddata = null;
            this.map = buildMap(scene.anchors, v.duration || 0);
            this.mode = 'video';
            this.ready = true;
            this.lastT = -1;
            this.update(this.vault.pose);
            this.el.classList.add('is-ready');
            this.vault.kick();
          };
          v.onerror = () => { if (tok === this.token) { this.url = null; this.loadSeq(scene, tok); } };
          v.src = obj;
          v.load();
        }).catch(() => { if (tok === this.token) { this.url = null; this.loadSeq(scene, tok); } });
      } else {
        this.loadSeq(scene, tok);
      }
    }
    loadSeq(scene, tok) {
      const list = this.vault.lean && scene.imagesSm.length ? scene.imagesSm : scene.images;
      if (!list.length) return;
      this.imgs = list.map(() => {
        const im = new Image();
        im.alt = '';
        im.decoding = 'async';
        im.draggable = false;
        this.seq.appendChild(im);
        return im;
      });
      this.imgs.forEach((im, i) => {
        const done = () => {
          if (tok !== this.token || this.ready) return;
          this.mode = 'seq';
          this.ready = true;
          this.imgIdx = -1;
          this.update(this.vault.pose);
          this.el.classList.add('is-ready');
          this.vault.kick();
        };
        im.addEventListener('load', done, { once: true });
        im.src = list[i];
      });
    }
    /** pose in [-1, 1] -> seek (video) or pick a frame + parallax (image sequence) */
    update(pose) {
      if (!this.ready) return;
      if (this.mode === 'video') {
        const v = this.video;
        const t = poseToTime(this.map, pose);
        if (!v.seeking && Math.abs(v.currentTime - t) > 1 / 48) v.currentTime = t;
      } else if (this.mode === 'seq') {
        const n = this.imgs.length;
        const idx = n > 1 ? Math.round(((pose + 1) / 2) * (n - 1)) : 0;
        if (idx !== this.imgIdx) {
          if (this.imgs[this.imgIdx]) this.imgs[this.imgIdx].classList.remove('is-on');
          this.imgs[idx].classList.add('is-on');
          this.imgIdx = idx;
        }
        this.seq.style.transform = 'translate3d(' + (-pose * 1.6).toFixed(3) + '%,0,0)';
      }
    }
  }

  /* ---- Cursor: dot (0.08s power2) + ring (0.45s power3), chevrons -------- */
  class Cursor {
    constructor() {
      this.dot = document.createElement('div');
      this.dot.className = 'dpv-cursor-dot';
      this.ring = document.createElement('div');
      this.ring.className = 'dpv-cursor-ring is-off-stage';
      this.ring.innerHTML = '<span class="chev" aria-hidden="true">◀</span><span class="chev" aria-hidden="true">▶</span>';
      this.ring.setAttribute('aria-hidden', 'true');
      this.dot.setAttribute('aria-hidden', 'true');
      document.body.append(this.dot, this.ring);
      this.x = this.y = this.dx = this.dy = this.rx = this.ry = -100;
      this.first = true;
      this.on = false;
    }
    move(x, y, onStage, hover) {
      this.x = x; this.y = y;
      if (!this.on) { this.dx = this.rx = x; this.dy = this.ry = y; this.paint(); }
      if (this.first) {
        this.first = false;
        this.dx = this.rx = x; this.dy = this.ry = y;
        this.paint();
      }
      this.show(true);
      this.ring.classList.toggle('is-off-stage', !onStage);
      this.ring.classList.toggle('is-hover', hover);
    }
    show(v) {
      if (v === this.on) return;
      this.on = v;
      this.dot.classList.toggle('is-visible', v);
      this.ring.classList.toggle('is-visible', v);
    }
    /** returns true while still moving */
    step(dt) {
      const kd = 1 - Math.exp(-dt / 0.03);  // ~0.08s power2.out follower
      const kr = 1 - Math.exp(-dt / 0.12);  // ~0.45s power3.out follower
      this.dx += (this.x - this.dx) * kd; this.dy += (this.y - this.dy) * kd;
      this.rx += (this.x - this.rx) * kr; this.ry += (this.y - this.ry) * kr;
      this.paint();
      return Math.abs(this.x - this.rx) > 0.1 || Math.abs(this.y - this.ry) > 0.1 || Math.abs(this.x - this.dx) > 0.1 || Math.abs(this.y - this.dy) > 0.1;
    }
    paint() {
      this.dot.style.transform = 'translate3d(' + this.dx.toFixed(2) + 'px,' + this.dy.toFixed(2) + 'px,0) translate(-50%,-50%)';
      this.ring.style.transform = 'translate3d(' + this.rx.toFixed(2) + 'px,' + this.ry.toFixed(2) + 'px,0) translate(-50%,-50%)';
    }
    destroy() { this.dot.remove(); this.ring.remove(); }
  }

  /* ---- <dp-vault> ------------------------------------------------------- */
  class DpVault extends HTMLElement {
    connectedCallback() {
      if (this._booted) return;
      this._booted = true;
      this.reduced = isReduced();
      this.lean = leanDevice();
      this.mediaOk = !this.lean;
      this.stage = this.querySelector('[data-stage]');
      this.grid = this.querySelector('[data-grid]');
      this._off = [];
      this.blobs = new BlobStore();
      this.pose = 0;
      this.target = 0;
      this.px = this.py = this.tpx = this.tpy = 0;
      this.inView = true;
      this.raf = 0;
      this.last = 0;
      this.cur = 0;
      this.strings = {
        announce: this.dataset.sAnnounce || '[[n]] / [[total]]: [[title]]',
        adding: this.dataset.sAdding || '…',
        added: this.dataset.sAdded || '',
        error: this.dataset.sError || '',
        add: this.dataset.sAdd || ''
      };
      this.openCart = this.dataset.openCart !== 'false';
      this.gridSelects = this.dataset.gridSelect !== 'false';
      if (this.stage) this.initStage();
      this.initGrid();
    }

    disconnectedCallback() {
      this._booted = false;
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      clearTimeout(this.mediaT);
      if (this.films) this.films.forEach((f) => { clearTimeout(f.releaseTimer); f.reset(); });
      this._off.forEach((fn) => fn());
      this._off = [];
      if (this.cursor) { this.cursor.destroy(); this.cursor = null; }
      document.documentElement.classList.remove('dpv-cursor-on');
      if (this.blobs) this.blobs.prune(new Set());
      if (this.io) this.io.disconnect();
    }

    on(target, type, fn, opts) {
      target.addEventListener(type, fn, opts);
      this._off.push(() => target.removeEventListener(type, fn, opts));
    }

    /* -- stage setup -- */
    initStage() {
      const st = this.stage;
      this.scenes = [...st.querySelectorAll('[data-scene]')].map((el) => ({
        el,
        handle: el.dataset.handle,
        title: el.dataset.title || '',
        url: el.dataset.url,
        poster: el.dataset.poster || '',
        video: el.dataset.video || '',
        anchors: el.dataset.anchors || '',
        images: (el.dataset.images || '').split('|').filter(Boolean),
        imagesSm: (el.dataset.imagesSm || '').split('|').filter(Boolean)
      }));
      this.pairs = [...st.querySelectorAll('[data-words]')];
      this.listBtns = [...st.querySelectorAll('[data-scene-btn]')];
      this.live = st.querySelector('[data-live]');
      this.counterEl = st.querySelector('.dpv-counter');
      this.curEl = st.querySelector('[data-cur]');
      this.parallaxEl = st.querySelector('[data-parallax]');
      this.films = [...st.querySelectorAll('[data-film]')].map((el) => new Film(el, this));
      this.film = this.films[0];
      this.other = this.films[1];
      // The server-rendered poster shows scene 0 (on a rebuild the poster keeps what it shows).
      if (!this.film.poster.dataset.h) this.film.poster.dataset.h = (this.scenes[0] || {}).handle || '';
      const n = this.scenes.length;
      if (!n) return;

      // initial scene from ?scene=<handle>
      let start = 0;
      try {
        const h = new URL(location.href).searchParams.get('scene');
        const i = this.scenes.findIndex((s) => s.handle === h);
        if (i > 0) start = i;
      } catch (e) { /* noop */ }
      if (start) {
        this.pairs[0].classList.remove('is-active');
        this.pairs[0].setAttribute('aria-hidden', 'true');
        this.scenes[0].el.classList.remove('is-active');
        this.scenes[0].el.setAttribute('inert', '');
        this.pairs[start].classList.add('is-active');
        this.pairs[start].removeAttribute('aria-hidden');
        this.scenes[start].el.classList.add('is-active');
        this.scenes[start].el.removeAttribute('inert');
        this.cur = start;
      }
      this.film.el.classList.add('is-instant');
      this.other.el.classList.add('is-instant');
      this.film.load(this.scenes[this.cur]);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        this.film.el.classList.remove('is-instant');
        this.other.el.classList.remove('is-instant');
      }));
      this.updateUI(false);

      // controls
      const prev = st.querySelector('[data-prev]');
      const next = st.querySelector('[data-next]');
      if (prev) this.on(prev, 'click', () => this.go(this.cur - 1));
      if (next) this.on(next, 'click', () => this.go(this.cur + 1));
      this.listBtns.forEach((b) => {
        this.on(b, 'click', () => this.go(Number(b.dataset.index)));
        this.on(b, 'keydown', (e) => this.listKey(e, b));
      });
      const hint = st.querySelector('[data-scroll-grid]');
      if (hint && this.grid) {
        this.on(hint, 'click', (e) => {
          e.preventDefault();
          this.grid.scrollIntoView({ behavior: this.reduced ? 'auto' : 'smooth', block: 'start' });
        });
      }
      this.on(st, 'click', (e) => {
        const btn = e.target.closest('[data-add]');
        if (btn) this.addToCart(btn);
      });
      this.on(document, 'keydown', (e) => this.onKey(e));

      // Reduced motion switched while the page is open: rebuild in the matching mode.
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (mq.addEventListener) this.on(mq, 'change', () => { if (this.isConnected) this.reboot(); });

      // stage visibility (pause the loop off-screen, ignore arrow keys when scrolled away)
      if ('IntersectionObserver' in window) {
        this.io = new IntersectionObserver(([en]) => {
          this.inView = en.isIntersecting && en.intersectionRatio > 0.35;
          this.visible = en.isIntersecting;
          if (this.visible) this.kick();
          if (this.lean && !this.mediaOk) {
            clearTimeout(this.mediaT);
            if (this.visible) this.mediaT = setTimeout(() => this.allowMedia(), 2000);
          }
        }, { threshold: [0, 0.35, 0.6] });
        this.io.observe(st);
      }

      const turnHint = st.querySelector('[data-turn-hint]');
      if (turnHint) turnHint.hidden = this.reduced;

      if (this.reduced) {
        this.classList.add('is-ready', 'is-static');
        return; // no scrub, no parallax, no cursor: static poster
      }
      this.classList.remove('is-static');

      if (this.lean) {
        // Start the current film after a short look at the stage, or at the first touch.
        this.on(st, 'pointerdown', () => this.allowMedia(), { passive: true });
      }

      this.on(window, 'pointermove', (e) => this.onPointer(e), { passive: true });
      this.on(document.documentElement, 'mouseleave', () => this.cursor && this.cursor.show(false));
      this.on(window, 'blur', () => this.cursor && this.cursor.show(false));
      this.initTouch();
      this.initCursor();
      this.playIntro();
      this.preloadNeighbours();
    }

    allowMedia() {
      if (this.mediaOk || this.reduced || !this.isConnected) return;
      this.mediaOk = true;
      clearTimeout(this.mediaT);
      if (this.film && this.scenes[this.cur]) this.film.load(this.scenes[this.cur]);
    }

    reboot() {
      this.disconnectedCallback();
      this.classList.remove('is-ready', 'is-static');
      // The first film layer is the current one again after a rebuild.
      this.querySelectorAll('[data-film]').forEach((el, i) => el.classList.toggle('is-current', i === 0));
      const posters = this.querySelectorAll('.dpv-film__poster');
      if (posters[1]) delete posters[1].dataset.h;
      this.connectedCallback();
    }

    initCursor() {
      if (this.dataset.cursor === 'false') return;
      if (!window.matchMedia('(pointer: fine)').matches) return;
      if (window.matchMedia('(forced-colors: active)').matches) return;
      this.cursor = new Cursor();
      document.documentElement.classList.add('dpv-cursor-on');
    }

    /* -- intro timeline (Azaka): headline from yPercent 60 over 1.4s stagger .12 at .2s;
          [data-fade] from y 24 over 1.0s stagger .08 at .7s -- */
    playIntro() {
      this.classList.add('is-ready');
      const heads = [...this.pairs[this.cur].querySelectorAll('[data-headline]')];
      heads.forEach((el, i) => el.animate(
        [{ transform: 'translateY(60%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
        { duration: 1400, delay: 200 + i * 120, easing: EASE.power4Out, fill: 'backwards' }
      ));
      const fades = [...this.stage.querySelectorAll('.dpv-intro.is-active [data-fade], .dpv-hint [data-fade], .dpv-bar [data-fade]')];
      fades.forEach((el, i) => el.animate(
        [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
        { duration: 1000, delay: 700 + i * 80, easing: EASE.power4Out, fill: 'backwards' }
      ));
    }

    /* -- pointer / pose / parallax -- */
    onPointer(e) {
      if (e.pointerType === 'touch') return;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      this.target = clamp(-1, 1, (e.clientX / w - 0.5) / 0.35);
      this.tpx = (e.clientX / w - 0.5) * -14;
      this.tpy = (e.clientY / h - 0.5) * -8;
      if (this.cursor && e.pointerType === 'mouse') {
        const t = e.target;
        const onStage = !!(t.closest && this.stage.contains(t));
        if (onStage) {
          const hover = !!t.closest('a, button, [role="button"], summary, label');
          this.cursor.move(e.clientX, e.clientY, true, hover);
        } else {
          // Off the stage the system cursor is back; the dot and ring step aside.
          this.cursor.show(false);
        }
      }
      this.kick();
    }

    initTouch() {
      const st = this.stage;
      let g = null;
      /* touch-action: pan-y on the stage - a vertical swipe scrolls the page (the browser then
         sends pointercancel), a horizontal drag turns the piece. Scenes change with the
         Anterior / Urmator buttons, so the grid and footer stay reachable by a normal scroll. */
      this.on(st, 'pointerdown', (e) => {
        if (e.pointerType !== 'touch') return;
        if (e.target.closest && e.target.closest('a, button')) return;
        g = { id: e.pointerId, x: e.clientX, y: e.clientY, pose: this.target, axis: null };
      });
      this.on(st, 'pointermove', (e) => {
        if (!g || e.pointerId !== g.id) return;
        const dx = e.clientX - g.x;
        const dy = e.clientY - g.y;
        if (!g.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 8) g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
        if (g.axis === 'x') {
          this.target = clamp(-1, 1, g.pose + dx / ((window.innerWidth || 1) * 0.45));
          this.kick();
        }
      });
      const end = (e) => {
        if (!g || e.pointerId !== g.id) return;
        g = null;
      };
      this.on(st, 'pointerup', end);
      this.on(st, 'pointercancel', end);
    }

    /* -- single rAF loop: pose lerp 0.09/frame (snap < 0.001), parallax, cursor -- */
    kick() {
      if (this.raf || !this.isConnected) return;
      this.last = performance.now();
      this.raf = requestAnimationFrame((t) => this.tick(t));
    }
    tick(ts) {
      this.raf = 0;
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.last) / 1000));
      this.last = ts;
      let busy = false;
      if (this.visible !== false) {
        const d = this.target - this.pose;
        if (Math.abs(d) < 0.001) {
          if (this.pose !== this.target) { this.pose = this.target; this.films.forEach((f) => f.update(this.pose)); }
        } else {
          this.pose += d * 0.09;
          this.films.forEach((f) => f.update(this.pose));
          busy = true;
        }
        const kp = 1 - Math.exp(-dt / 0.18); // ~0.8s power3.out quickTo
        this.px += (this.tpx - this.px) * kp;
        this.py += (this.tpy - this.py) * kp;
        if (Math.abs(this.tpx - this.px) > 0.01 || Math.abs(this.tpy - this.py) > 0.01) busy = true;
        if (this.parallaxEl) this.parallaxEl.style.transform = 'translate3d(' + this.px.toFixed(2) + 'px,' + this.py.toFixed(2) + 'px,0)';
      }
      if (this.cursor && this.cursor.step(dt)) busy = true;
      if (busy) this.raf = requestAnimationFrame((t) => this.tick(t));
    }

    /* -- scenes -- */
    go(next, opts) {
      const n = this.scenes.length;
      if (!n) return;
      next = mod(next, n);
      if (next === this.cur) return;
      const o = opts || {};
      const anim = !this.reduced && o.animate !== false;
      const prev = this.cur;
      this.cur = next;
      this.swapWords(prev, next, anim);
      this.swapIntro(prev, next, anim);
      this.swapFilm(next, anim);
      this.updateUI(true);
      this.preloadNeighbours();
      try {
        const u = new URL(location.href);
        u.searchParams.set('scene', this.scenes[next].handle);
        history.replaceState(history.state, '', u.toString());
      } catch (e) { /* noop */ }
    }

    swapWords(prev, next, anim) {
      const oldP = this.pairs[prev];
      const newP = this.pairs[next];
      const heads = (p) => [...p.querySelectorAll('[data-headline]')];
      heads(oldP).concat(heads(newP)).forEach((el) => cancelAnims(el));
      oldP._t = (oldP._t || 0) + 1;
      newP._t = (newP._t || 0) + 1;
      const t = oldP._t;
      newP.classList.add('is-active');
      newP.removeAttribute('aria-hidden');
      oldP.setAttribute('aria-hidden', 'true');
      if (!anim) { oldP.classList.remove('is-active'); return; }
      const outs = heads(oldP).map((el, i) => el.animate(
        [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-60%)', opacity: 0 }],
        { duration: 600, delay: i * 60, easing: EASE.power2In, fill: 'forwards' }
      ));
      Promise.all(outs.map((a) => a.finished)).then(() => {
        if (oldP._t === t) { oldP.classList.remove('is-active'); outs.forEach((a) => a.cancel()); }
      }).catch(() => {});
      heads(newP).forEach((el, i) => el.animate(
        [{ transform: 'translateY(60%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
        { duration: 1400, delay: 300 + i * 120, easing: EASE.power4Out, fill: 'backwards' }
      ));
    }

    swapIntro(prev, next, anim) {
      const oldI = this.scenes[prev].el;
      const newI = this.scenes[next].el;
      oldI._t = (oldI._t || 0) + 1;
      newI._t = (newI._t || 0) + 1;
      const t = oldI._t;
      cancelAnims(oldI);
      newI.querySelectorAll('[data-fade]').forEach((el) => cancelAnims(el));
      oldI.setAttribute('inert', '');
      newI.removeAttribute('inert');
      newI.classList.add('is-active');
      if (!anim) { oldI.classList.remove('is-active'); return; }
      const out = oldI.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'linear', fill: 'forwards' });
      out.finished.then(() => {
        if (oldI._t === t) { oldI.classList.remove('is-active'); out.cancel(); }
      }).catch(() => {});
      [...newI.querySelectorAll('[data-fade]')].forEach((el, i) => el.animate(
        [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
        { duration: 1000, delay: 350 + i * 80, easing: EASE.power4Out, fill: 'backwards' }
      ));
    }

    swapFilm(next, anim) {
      const nf = this.other;
      const of = this.film;
      nf.el.classList.toggle('is-instant', !anim);
      of.el.classList.toggle('is-instant', !anim);
      nf.load(this.scenes[next]);
      nf.el.classList.add('is-current');
      of.el.classList.remove('is-current');
      this.film = nf;
      this.other = of;
      this.kick();
      of.releaseTimer = setTimeout(() => {
        if (this.film === of) return;
        of.reset();
        this.prune();
      }, anim ? 800 : 50);
    }

    neighbourIdx() {
      const n = this.scenes.length;
      return [this.cur, mod(this.cur + 1, n), mod(this.cur - 1, n)];
    }
    prune() {
      const keep = new Set();
      this.neighbourIdx().forEach((i) => { if (this.scenes[i].video) keep.add(this.scenes[i].video); });
      this.films.forEach((f) => { if (f.url) keep.add(f.url); });
      this.blobs.prune(keep);
    }
    preloadNeighbours() {
      if (this.reduced || this.lean || saveData() || !('fetch' in window)) return;
      const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 400));
      idle(() => {
        if (!this.isConnected) return;
        this.neighbourIdx().slice(1).forEach((i) => {
          const s = this.scenes[i];
          if (s.video) this.blobs.get(s.video).catch(() => {});
          else s.images.slice(0, 8).forEach((u) => { const im = new Image(); im.decoding = 'async'; im.src = u; });
        });
        this.prune();
      });
    }

    updateUI(announce) {
      const n = this.scenes.length;
      const i = this.cur;
      if (this.curEl) this.curEl.textContent = pad2(i + 1);
      if (this.counterEl && this.counterEl.dataset.counterAria) {
        this.counterEl.setAttribute('aria-label', this.counterEl.dataset.counterAria.replace('[[n]]', i + 1).replace('[[total]]', n));
      }
      this.listBtns.forEach((b, k) => {
        const on = k === i;
        if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        b.tabIndex = on ? 0 : -1;
      });
      if (announce && this.live) {
        this.live.textContent = this.strings.announce.replace('[[n]]', i + 1).replace('[[total]]', n).replace('[[title]]', this.scenes[i].title);
      }
    }

    listKey(e, btn) {
      const keys = { ArrowDown: 1, ArrowUp: -1, Home: 'first', End: 'last' };
      if (!(e.key in keys)) return;
      e.preventDefault();
      e.stopPropagation();
      const k = this.listBtns.indexOf(btn);
      const v = keys[e.key];
      const to = v === 'first' ? 0 : v === 'last' ? this.listBtns.length - 1 : clamp(0, this.listBtns.length - 1, k + v);
      this.listBtns.forEach((b, j) => { b.tabIndex = j === to ? 0 : -1; });
      this.listBtns[to].focus();
    }

    onKey(e) {
      if (!this.isConnected || !this.stage || e.defaultPrevented) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, [contenteditable], [role="dialog"], [aria-modal="true"], [role="slider"]')) return;
      // In the theme editor the arrow keys belong to the editor unless focus is in this section.
      if (designMode() && !(t instanceof Node && this.contains(t))) return;
      if (this.visible === false || !this.inView) return;
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      e.preventDefault();
      if (e.shiftKey) {
        // Shift + arrows turn the piece: the keyboard way to do what the pointer or a drag does.
        if (this.reduced) return;
        this.allowMedia();
        this.target = clamp(-1, 1, this.target + dir * 0.25);
        this.kick();
        return;
      }
      this.go(this.cur + dir);
    }

    /* -- grid: clicking a product selects its scene -- */
    initGrid() {
      if (!this.grid || !this.stage || !this.gridSelects) return;
      this.on(this.grid, 'click', (e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        // Keyboard and assistive-technology activation (no pointer, detail 0) opens the product page as a link should.
        if (e.detail === 0) return;
        const a = e.target.closest('a[href]');
        if (!a || !this.grid.contains(a)) return;
        const m = /\/products\/([^/?#]+)/.exec(a.pathname);
        if (!m) return;
        const i = this.scenes.findIndex((s) => s.handle === decodeURIComponent(m[1]));
        if (i < 0) return;
        e.preventDefault();
        this.go(i);
        this.stage.scrollIntoView({ behavior: this.reduced ? 'auto' : 'smooth', block: 'start' });
        const btn = this.listBtns[i];
        if (btn) btn.blur();
      });
    }

    /* -- add to cart (shared contract in dp-global.js: DonPiton.cart.add then .open) -- */
    async addToCart(btn) {
      // aria-disabled (not disabled) while busy, so keyboard focus stays on the button.
      if (btn._busy) return;
      const dp = window.DonPiton;
      const idle = this.strings.add;
      btn._busy = true;
      btn.setAttribute('aria-disabled', 'true');
      btn.setAttribute('aria-busy', 'true');
      btn.textContent = this.strings.adding;
      let ok = false;
      try {
        if (!dp || !dp.cart) throw new Error(this.strings.error);
        await dp.cart.add([{ id: Number(btn.dataset.variantId), quantity: 1 }]);
        ok = true;
        btn.textContent = this.strings.added;
        if (this.openCart && dp.cart.open) dp.cart.open({ opener: btn, source: 'add' });
        else if (dp.toast) dp.toast(this.strings.added);
      } catch (err) {
        btn.textContent = idle;
        if (dp && dp.toast) dp.toast((err && err.message) || this.strings.error);
      } finally {
        btn.removeAttribute('aria-busy');
        const reset = () => { btn._busy = false; btn.removeAttribute('aria-disabled'); btn.textContent = idle; };
        if (ok) setTimeout(reset, 1600); else reset();
      }
    }
  }

  if (!customElements.get('dp-vault')) customElements.define('dp-vault', DpVault);
})();
