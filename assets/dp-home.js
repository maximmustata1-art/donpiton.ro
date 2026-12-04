/* ==========================================================================
   Don Piton — Home. Vanilla ES2020, no dependencies.
   Port of the 1Brain mechanics: LiquidVideoCanvas (scroll-scrubbed film),
   ProgressiveBlur, ScrambleIn, ScrambleText (hover decode), desktop-only Lenis.
   ONE init guard, ONE requestAnimationFrame loop (Lenis raf + scrub + hero fx).
   Stone finish: the film is not scrubbed. It plays once when the page opens and holds its
   last frame, and plays again when the hero comes back into view; no seeking and no blur
   while scrolling, which kept the page from scrolling smoothly.
   ========================================================================== */
(() => {
  'use strict';
  if (window.__dpHomeLoaded) return;
  window.__dpHomeLoaded = true;

  // ---- constants (reference values, unchanged) ----
  const LERP = 0.12;
  const MAX_ERRORS = 3;
  const SAFETY_TIMEOUT = 3500;
  const TOP_THRESHOLD = 0.015;
  const SCRAMBLE_IN = 900;
  const SCRAMBLE_OUT = 700;
  const NBSP = ' ';
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+~|}{[]:;?><';
  const LENIS_URL = 'https://cdn.jsdelivr.net/npm/lenis@1.3.23/dist/lenis.min.js';

  const cfg = window.DPHomeConfig || {};
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !!(window.DonPitonConfig && window.DonPitonConfig.reducedMotion);

  const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const isMobile = () =>
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768;

  let hero = null;      // active Hero instance
  let lenis = null;     // active Lenis instance (desktop only)
  let loopId = 0;       // the single rAF loop

  /* ----------------------------------------------------------------------
     ScrambleIn — scroll-aware heading scramble (phases idle→in→shown→out→hidden)
     ---------------------------------------------------------------------- */
  class ScrambleIn {
    constructor(el, delay, getProgress) {
      this.el = el;
      this.text = (el.dataset.text || el.textContent || '').trim();
      this.delay = delay || 0;
      this.getProgress = getProgress;
      this.phase = 'idle';
      this.triggered = false;
      this.raf = 0;
      this.timer = 0;
      this.el.dataset.text = this.text;
      this.set(NBSP.repeat(this.text.length)); // reserve width: no layout shift
      this.el.style.opacity = '1';
    }
    set(s) { this.el.textContent = s; }
    cancel() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; }
    run(duration, frame, done) {
      this.cancel();
      const start = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - start) / duration);
        frame(p);
        if (p < 1) this.raf = requestAnimationFrame(tick);
        else { this.raf = 0; done(); }
      };
      this.raf = requestAnimationFrame(tick);
    }
    scrambleIn() {
      this.phase = 'in';
      this.el.style.opacity = '1';
      const t = this.text, len = t.length;
      this.run(SCRAMBLE_IN, (p) => {
        let out = '';
        for (let i = 0; i < len; i++) {
          const ch = t[i];
          if (ch === ' ') { out += ' '; continue; }
          const charStart = (i / len) * 0.65;
          const local = (p - charStart) / 0.35;
          out += local <= 0 ? NBSP : local >= 1 ? ch : randomGlyph();
        }
        this.set(out);
      }, () => { this.set(t); this.phase = 'shown'; });
    }
    scrambleOut() {
      this.phase = 'out';
      const t = this.text, len = t.length;
      this.run(SCRAMBLE_OUT, (p) => {
        this.el.style.opacity = String(1 - p);
        let out = '';
        for (let i = 0; i < len; i++) {
          if (t[i] === ' ') { out += ' '; continue; }
          out += p < 0.85 ? randomGlyph() : NBSP;
        }
        this.set(out);
      }, () => { this.set(NBSP.repeat(len)); this.phase = 'hidden'; });
    }
    trigger() {
      if (this.triggered) return;
      this.triggered = true;
      this.timer = window.setTimeout(() => {
        this.timer = 0;
        if (this.phase === 'idle' && this.getProgress() < TOP_THRESHOLD) this.scrambleIn();
        // if the visitor already scrolled away, onProgress() brings it in on return to the top
      }, this.delay * 1000);
    }
    onProgress(v) {
      if (!this.triggered) return;
      if (v > TOP_THRESHOLD && (this.phase === 'shown' || this.phase === 'in')) this.scrambleOut();
      else if (v < TOP_THRESHOLD && (this.phase === 'out' || this.phase === 'hidden' ||
        (this.phase === 'idle' && this.timer === 0))) this.scrambleIn();
    }
    showFinal() { this.cancel(); this.set(this.text); this.el.style.opacity = '1'; this.phase = 'shown'; }
    destroy() { this.cancel(); window.clearTimeout(this.timer); }
  }

  /* ----------------------------------------------------------------------
     Hero — LiquidVideoCanvas + ProgressiveBlur + hero fade/scale
     ---------------------------------------------------------------------- */
  class Hero {
    constructor(root) {
      this.root = root;
      this.film = root.querySelector('[data-dp-film]');
      this.video = root.querySelector('[data-dp-video]');
      this.still = root.querySelector('[data-dp-still]');
      this.section = root.querySelector('[data-dp-hero-section]');
      this.desc = root.querySelector('[data-dp-hero-desc]');
      this.blurEl = root.querySelector('[data-dp-hero-blur]');
      this.progress = 0; // hero-scoped scroll progress (0 → 1)
      this.started = false;
      this.isEntered = false;
      this.cache = {};
      // scrub state
      this.smoothed = 0; this.isSeeking = false; this.nextSeekTime = null; this.errors = 0; this.aborted = false;
      this.listeners = [];
      // play once instead of scrubbing (Stone finish, or data-dp-film-mode="play")
      this.playMode = root.dataset.dpFilmMode === 'play' || document.documentElement.classList.contains('dp-stone');

      this.lines = [...root.querySelectorAll('[data-dp-scramble]')]
        .map((el) => new ScrambleIn(el, parseFloat(el.dataset.delay || '0'), () => this.progress));

      if (REDUCED) this.initStatic(); else this.initLive();
    }

    on(target, type, fn, opts) { target.addEventListener(type, fn, opts); this.listeners.push([target, type, fn, opts]); }

    /* Reduced motion: no scrub, no scramble, no entrance — static poster / fallback */
    initStatic() {
      if (this.video) { this.video.remove(); this.video = null; } // never attached: no download
      const reel = this.film.querySelector('dp-film'); if (reel) reel.remove();
      this.film.classList.add('is-started');
      this.lines.forEach((l) => l.showFinal());
      this.root.classList.add('is-entered');
      document.documentElement.setAttribute('data-dp-home-entered', '');
      const upd = () => {
        const r = this.root.getBoundingClientRect();
        const hp = clamp01(-r.top / (r.height || 1));
        this.setBlur(hp);
      };
      this.on(window, 'scroll', upd, { passive: true });
      upd();
    }

    initLive() {
      let v = this.video;
      // The film is attached here, not in the HTML: never for data-saver visitors (they keep the still).
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (v && ((conn && conn.saveData) || !v.dataset.src)) { v.remove(); this.video = null; v = null; }
      if (!v || !this.playMode) { const r = this.film.querySelector('dp-film'); if (r) r.remove(); }
      if (v && this.playMode) {
        v.muted = true;
        v.loop = false;
        v.preload = 'auto';
        v.src = v.dataset.src;
        v.hidden = false;
        this.on(v, 'error', () => { this.aborted = true; v.hidden = true; this.film.classList.remove('has-video'); if (!this.started) this.startEntrance(); });
        // the still steps aside once the first frame is ready
        this.on(v, 'loadeddata', () => this.film.classList.add('has-video'));
        const ready = () => { if (v.readyState >= 3) this.startEntrance(); };
        ['loadeddata', 'canplay', 'canplaythrough'].forEach((e) => this.on(v, e, ready));
        this.safety = window.setTimeout(() => this.startEntrance(), SAFETY_TIMEOUT);
        ready();
        // the follow-up film: after the opening shot, fade to it; when it has played, back again
        this.reel = this.film.querySelector('dp-film');
        if (this.reel && window.customElements) {
          customElements.whenDefined('dp-film').then(() => {
            if (!this.reel) return;
            this.on(v, 'playing', () => { window.setTimeout(() => this.reel && this.reel.prepare(), 1200); }, { once: true });
            this.on(v, 'ended', () => {
              if (!this.reel || this.aborted) return;
              this.film.classList.add('is-reel');
              this.reel.start();
            });
            this.on(this.reel, 'dp-film:done', () => {
              this.film.classList.remove('is-reel');
              this.playFilm(true);
            });
          });
        }
        // play again when the hero comes back after it has been scrolled out of view
        if ('IntersectionObserver' in window) {
          let away = false;
          this.io = new IntersectionObserver((entries) => {
            const e = entries[entries.length - 1];
            if (!this.seen) return; // not yet seen (the neon sign comes first): the first showing starts it
            if (!e.isIntersecting) { away = true; return; }
            if (away && this.started && !this.aborted) {
              away = false;
              if (this.reel && this.reel.reset) { this.reel.reset(); this.film.classList.remove('is-reel'); }
              this.playFilm(true);
            }
          }, { threshold: 0 });
          this.io.observe(this.root);
        }
      } else if (v) {
        v.preload = 'auto';
        v.src = v.dataset.src;
        v.hidden = false;
        this.on(v, 'seeked', () => {
          this.isSeeking = false;
          if (this.nextSeekTime !== null) { const t = this.nextSeekTime; this.nextSeekTime = null; this.applySeek(t); }
        });
        this.on(v, 'seeking', () => { this.isSeeking = true; });
        this.on(v, 'error', () => { this.aborted = true; v.hidden = true; if (!this.started) this.startEntrance(); });
        // Entrance: readyState >= 3 (check now + loadeddata / canplay / canplaythrough) OR safety timeout
        const ready = () => { if (v.readyState >= 3) this.startEntrance(); };
        ['loadeddata', 'canplay', 'canplaythrough'].forEach((e) => this.on(v, e, ready));
        this.safety = window.setTimeout(() => this.startEntrance(), SAFETY_TIMEOUT);
        ready();
      } else {
        // generative fallback / poster: nothing to wait for
        requestAnimationFrame(() => this.startEntrance());
      }
    }

    playFilm(fromStart) {
      const v = this.video;
      if (!v || this.aborted) return;
      try { if (fromStart) v.currentTime = 0; } catch (e) { /* not seekable yet: play from where it is */ }
      const p = v.play();
      if (p && p.catch) p.catch(() => { /* autoplay refused (power saving): the first frame stays */ });
    }

    startEntrance() {
      if (this.started) return; // fires once
      this.started = true;
      window.clearTimeout(this.safety);
      this.film.classList.add('is-started');
      if (this.playMode) this.whenSeen().then(() => this.playFilm(false));
      let done = false;
      const finish = () => { if (done) return; done = true; this.entered(); };
      this.on(this.film, 'transitionend', (e) => { if (e.target === this.film && e.propertyName === 'opacity') finish(); });
      this.fallbackTimer = window.setTimeout(finish, 1500);
    }

    entered() {
      if (this.isEntered) return;
      this.isEntered = true;
      this.root.classList.add('is-entered');                       // header/hero content fade (CSS)
      document.documentElement.setAttribute('data-dp-home-entered', '');
      window.dispatchEvent(new CustomEvent('dp:home:entered'));    // for the header, if wanted
      this.whenSeen().then(() => this.lines.forEach((l) => l.trigger())); // delays 0 / .15 / .3 / .45
    }

    /* Resolves once the hero is on screen: at once when the page opens on it; when a section comes
       before it (the neon sign), once its top has come up past 60% of the screen. */
    whenSeen() {
      if (this.seenP) return this.seenP;
      this.seenP = new Promise((resolve) => {
        const done = () => { this.seen = true; resolve(); };
        const r = this.root.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.6 || !('IntersectionObserver' in window)) { done(); return; }
        const io = new IntersectionObserver((entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          io.disconnect();
          done();
        }, { rootMargin: '0px 0px -40% 0px', threshold: 0 });
        io.observe(this.root);
      });
      return this.seenP;
    }

    /* applySeek: only when !isSeeking && !video.seeking; otherwise queue (nextSeekTime) */
    applySeek(time) {
      const v = this.video;
      if (!v || this.aborted) return;
      if (this.isSeeking || v.seeking) { this.nextSeekTime = time; return; }
      if (Math.abs(v.currentTime - time) < 0.0005) return; // skip no-op seeks (micro-optimisation)
      try {
        v.currentTime = time;
        this.isSeeking = true;
        this.errors = 0;
      } catch (e) {
        this.errors += 1;
        if (this.errors >= MAX_ERRORS) this.aborted = true;
      }
    }

    getScrubProgress() {
      const dist = window.innerHeight * 1.5;
      if (dist <= 0) return 0;
      return clamp01(window.scrollY / dist);
    }

    write(el, key, prop, value) {
      if (this.cache[key] !== value) { el.style[prop] = value; this.cache[key] = value; }
    }

    setBlur(hp) {
      if (!this.blurEl) return;
      const o = hp <= 0.7 ? 1 : 1 - (hp - 0.7) / 0.3; // [0, .7, 1] → [1, 1, 0]
      this.write(this.blurEl, 'bo', 'opacity', String(clamp01(o).toFixed(3)));
      this.write(this.blurEl, 'bv', 'visibility', o <= 0.001 ? 'hidden' : 'visible');
    }

    frame() {
      // Nothing to do while the page is still and the film has caught up with the scroll position.
      const y = window.scrollY, vh = window.innerHeight;
      const v0 = this.video;
      const settled = this.playMode || !v0 || this.aborted || !isFinite(v0.duration) || !v0.duration ||
        Math.abs(this.getScrubProgress() * v0.duration - this.smoothed) < 0.004;
      if (y === this.lastY && vh === this.lastVh && settled && !this.isSeeking && this.nextSeekTime === null && this.framed) return;
      this.lastY = y; this.lastVh = vh; this.framed = true;
      const r = this.root.getBoundingClientRect();
      const hp = clamp01(-r.top / (r.height || 1));
      this.progress = hp;

      // --- film: blur + scale written straight to the element style (never React-style state) ---
      // (play mode: the film is left alone while scrolling)
      const sp = this.playMode ? 0 : this.getScrubProgress();
      const blur = sp < 0.5 ? sp * 10 : 5 + (sp - 0.5) * 100; // 0→5px, then 5→55px
      const scale = 1.03 + sp * 0.08;                          // 1.03 → 1.11
      const fx = this.playMode ? null : (this.video && !this.aborted) ? this.video : this.still;
      if (fx) {
        this.write(fx, 'f', 'filter', 'blur(' + blur.toFixed(2) + 'px)');
        this.write(fx, 't', 'transform', 'scale(' + scale.toFixed(4) + ')');
      }
      const v = this.playMode ? null : this.video;
      if (v && !this.aborted) {
        const duration = v.duration;
        if (duration && isFinite(duration)) {
          const target = sp * duration;
          this.smoothed += (target - this.smoothed) * LERP;
          const clamped = Math.min(duration - 0.05, Math.max(0, this.smoothed));
          this.applySeek(clamped);
        }
      }

      // --- hero content: opacity/scale over [0, .55], description over [0, .28] ---
      if (this.section) {
        const k = clamp01(hp / 0.55);
        this.write(this.section, 'so', 'opacity', String((1 - k).toFixed(3)));
        this.write(this.section, 'st', 'transform', 'scale(' + (1 - 0.04 * k).toFixed(4) + ')');
        this.write(this.section, 'sv', 'visibility', k >= 1 ? 'hidden' : 'visible');
      }
      if (this.desc) {
        const d = clamp01(hp / 0.28);
        this.write(this.desc, 'do', 'opacity', String((1 - d).toFixed(3)));
        this.write(this.desc, 'dy', 'transform', 'translateY(' + (-30 * d).toFixed(2) + 'px)');
      }
      this.setBlur(hp);
      this.lines.forEach((l) => l.onProgress(hp));
    }

    destroy() {
      this.listeners.forEach(([t, ty, fn, o]) => t.removeEventListener(ty, fn, o));
      this.listeners = [];
      if (this.io) { this.io.disconnect(); this.io = null; }
      this.reel = null;
      window.clearTimeout(this.safety);
      window.clearTimeout(this.fallbackTimer);
      this.lines.forEach((l) => l.destroy());
    }
  }

  /* ----------------------------------------------------------------------
     The single rAF loop: Lenis raf → hero frame. Started once.
     ---------------------------------------------------------------------- */
  function loop(t) {
    loopId = requestAnimationFrame(loop);
    if (lenis) lenis.raf(t);
    if (hero && !REDUCED) hero.frame();
  }
  function startLoop() { if (!loopId && !REDUCED) loopId = requestAnimationFrame(loop); }

  /* ----------------------------------------------------------------------
     Lenis — desktop only, lazy, exact reference options
     ---------------------------------------------------------------------- */
  function loadLenis(src) {
    if (window.Lenis) return Promise.resolve(window.Lenis);
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => (window.Lenis ? resolve(window.Lenis) : reject(new Error('Lenis missing')));
      s.onerror = () => reject(new Error('Lenis failed to load'));
      document.head.appendChild(s);
    });
  }

  let lenisRequested = false;
  function initLenis(src) {
    if (lenisRequested || REDUCED || cfg.lenis === false || isMobile() || !src) return;
    lenisRequested = true;
    loadLenis(src).then((Lenis) => {
      lenis = new Lenis({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        wheelMultiplier: 1.0,
        touchMultiplier: 1.5
      });
      window.__dpLenis = lenis;
      // let the header overlays freeze the page: DonPiton.lockScroll(bool) also stops/starts Lenis
      const DP = window.DonPiton;
      if (DP && typeof DP.lockScroll === 'function' && !DP.__lenisPatched) {
        const orig = DP.lockScroll.bind(DP);
        DP.lockScroll = (on) => { orig(on); if (lenis) { on ? lenis.stop() : lenis.start(); } };
        DP.__lenisPatched = true;
      }
      startLoop();
    }).catch(() => { lenisRequested = false; /* native scroll continues */ });
  }

  function scrollToEl(el) {
    if (lenis) lenis.scrollTo(el, { duration: 1.4, offset: -(parseFloat(getComputedStyle(el).scrollMarginTop) || 0) });
    else el.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
  }

  function initAnchors() {
    if (initAnchors.done) return;
    initAnchors.done = true;
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href*="#"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      let url;
      try { url = new URL(a.getAttribute('href'), window.location.href); } catch (_) { return; }
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || url.search !== window.location.search || url.hash.length < 2) return;
      let el = null;
      try { el = document.getElementById(decodeURIComponent(url.hash.slice(1))); } catch (_) { return; }
      if (!el) return;
      e.preventDefault();
      scrollToEl(el);
      if (history.replaceState) history.replaceState(null, '', url.hash);
    });
  }

  /* ----------------------------------------------------------------------
     Hover decode (ScrambleText): 25ms interval, char i locks at frame i*4
     ---------------------------------------------------------------------- */
  function initDecode(scope) {
    scope.querySelectorAll('[data-dp-decode]').forEach((btn) => {
      if (btn.__dpDecode) return;
      btn.__dpDecode = true;
      const span = btn.querySelector('[data-dp-decode-text]');
      if (!span || REDUCED) return;
      const text = span.dataset.dpDecodeText || span.textContent.trim();
      let timer = 0;
      const reset = () => { window.clearInterval(timer); timer = 0; span.textContent = text; };
      const start = () => {
        reset();
        let frame = 0;
        const total = text.length * 4 + 4;
        timer = window.setInterval(() => {
          let out = '';
          for (let i = 0; i < text.length; i++) {
            out += text[i] === ' ' ? ' ' : frame >= i * 4 ? text[i] : randomGlyph();
          }
          span.textContent = out;
          frame += 1;
          if (frame > total) reset();
        }, 25);
      };
      btn.addEventListener('mouseenter', start);
      btn.addEventListener('focus', start);
      btn.addEventListener('mouseleave', reset);
      btn.addEventListener('blur', reset);
    });
  }

  /* ----------------------------------------------------------------------
     Init (idempotent; also re-run by the theme editor)
     ---------------------------------------------------------------------- */
  function init() {
    const root = document.querySelector('[data-dp-hero]');
    if (root && (!hero || hero.root !== root || !hero.root.isConnected)) {
      if (hero) hero.destroy();
      hero = new Hero(root);
    }
    initDecode(document);
    initAnchors();
    initLenis((root && root.dataset.lenisSrc) || LENIS_URL);
    startLoop();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  document.addEventListener('shopify:section:load', init);
  document.addEventListener('shopify:section:unload', (e) => {
    if (hero && e.target && e.target.contains && e.target.contains(hero.root)) { hero.destroy(); hero = null; }
  });
  window.addEventListener('pagehide', () => { if (lenis) { lenis.destroy(); lenis = null; } });
})();
