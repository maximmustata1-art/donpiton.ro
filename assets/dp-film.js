/* dp-film — plays chosen parts of one film, in order, in a loop (sections/dp-home-film.liquid).
   Two <video> elements share the file: while one plays a part, the other waits, already sought to
   the start of the next part, so each change is a clean cut on a decoded frame. The file loads
   only near the screen; playback runs only while the film is in view and the tab is visible.
   Visitors who prefer reduced motion get a still frame and a play button.
   data-mode="sequence" (the home hero): nothing plays on its own. The owner calls prepare() to load,
   start() to play the parts once, and reset() to go back to the beginning; after the last part the
   element stops and fires "dp-film:done". */
(() => {
  if (customElements.get('dp-film')) return;

  const parseParts = (str) =>
    String(str || '')
      .split(',')
      .map((p) => p.trim().split(/\s*-\s*/).map(Number))
      .filter((p) => p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]) && p[1] > p[0]);

  class DpFilm extends HTMLElement {
    connectedCallback() {
      if (this.ready) return;
      this.parts = parseParts(this.dataset.parts);
      this.v = Array.from(this.querySelectorAll('video'));
      if (!this.dataset.src || this.v.length < 2) return;
      if (!this.parts.length) this.parts = [[0, Infinity]];
      this.ready = true;
      this.sequence = this.dataset.mode === 'sequence';
      this.active = !this.sequence; // a sequence plays only between start() and its last part
      this.done = false;
      this.on = 0;          // the video on screen
      this.cur = 0;         // the part it plays
      this.inView = false;
      this.userPaused = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.startBtn = this.querySelector('[data-dp-film-start]');
      this.pauseBtn = this.querySelector('[data-dp-film-pause]');
      this.soundBtn = this.querySelector('[data-dp-film-sound]');
      this.v.forEach((v) => {
        v.muted = true;
        v.addEventListener('seeked', () => { v.dpReady = true; if (this.waiting === v) this.cut(); });
      });

      this.startBtn && this.startBtn.addEventListener('click', () => this.setPaused(false));
      this.pauseBtn && this.pauseBtn.addEventListener('click', () => this.setPaused(!this.userPaused));
      this.soundBtn && this.soundBtn.addEventListener('click', () => {
        const on = this.soundBtn.getAttribute('aria-pressed') !== 'true';
        this.soundBtn.setAttribute('aria-pressed', String(on));
        this.v.forEach((v) => { v.muted = !on; });
        if (on) this.setPaused(false);
      });
      this.onVis = () => this.sync();
      document.addEventListener('visibilitychange', this.onVis);

      this.io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting && !this.sequence) this.load();
          this.inView = e.isIntersecting && e.intersectionRatio >= 0.3;
        });
        this.sync();
      }, { rootMargin: '400px 0px', threshold: [0, 0.3, 0.6] });
      this.io.observe(this);
      this.renderControls();
    }

    disconnectedCallback() {
      this.io && this.io.disconnect();
      this.onVis && document.removeEventListener('visibilitychange', this.onVis);
      this.stopWatch();
    }

    prepare() { this.load(); }

    start() {
      this.load();
      this.active = true;
      if (this.done) {
        // the other video already waits at the first part
        this.done = false;
        const nxt = this.v[1 - this.on];
        if (nxt.dpReady) this.cut(); else this.waiting = nxt;
      } else {
        this.sync();
      }
    }

    reset() {
      if (!this.loaded) return;
      this.active = !this.sequence;
      this.done = false;
      this.waiting = null;
      this.stopWatch();
      this.v.forEach((x) => x.pause());
      this.on = 0;
      this.cur = 0;
      this.v[0].classList.add('is-on');
      this.v[1].classList.remove('is-on');
      this.cue(this.v[0], this.parts[0][0]);
      this.cue(this.v[1], this.parts[1 % this.parts.length][0]);
    }

    load() {
      if (this.loaded) return;
      this.loaded = true;
      this.v.forEach((v) => { v.preload = 'auto'; v.src = this.dataset.src; });
      this.cue(this.v[0], this.parts[0][0]);
      this.cue(this.v[1], this.parts[1 % this.parts.length][0]);
      this.v[0].classList.add('is-on');
    }

    cue(v, t) {
      v.dpReady = false;
      const go = () => { try { v.currentTime = t; } catch (e) { /* not seekable yet */ } };
      if (v.readyState >= 1) go(); else v.addEventListener('loadedmetadata', go, { once: true });
    }

    setPaused(p) {
      this.userPaused = p;
      if (!p) this.load();
      this.renderControls();
      this.sync();
    }

    renderControls() {
      if (this.pauseBtn) {
        this.pauseBtn.setAttribute('aria-pressed', String(this.userPaused));
        this.pauseBtn.textContent = this.userPaused ? this.pauseBtn.dataset.labelPlay : this.pauseBtn.dataset.labelPause;
      }
      if (this.startBtn) this.startBtn.hidden = !this.userPaused;
    }

    sync() {
      const run = this.loaded && this.active && this.inView && !this.userPaused && !document.hidden;
      const v = this.v[this.on];
      if (run) {
        if (this.waiting) return;
        const p = v.play();
        // the browser refused to autoplay (e.g. power saving): offer the play button instead.
        // An interrupted play() (scrolled away, a cut) is not a refusal.
        if (p && p.catch) p.catch((e) => { if (e && e.name === 'NotAllowedError') { this.userPaused = true; this.renderControls(); } });
        this.watch();
      } else {
        this.v.forEach((x) => x.pause());
        this.stopWatch();
      }
    }

    // watch the playing video and cut at the end of its part
    watch() {
      if (this.watching) return;
      this.watching = true;
      const v = this.v[this.on];
      const end = this.parts[this.cur][1];
      const check = (t) => {
        if (!this.watching || v !== this.v[this.on]) return;
        // a frame callback can arrive a frame or two late: cut a little early so nothing past the part shows
        if (t >= end - 0.12 || v.ended) { this.next(); return; }
        schedule();
      };
      const schedule = () => {
        if ('requestVideoFrameCallback' in v) this.handle = { v, id: v.requestVideoFrameCallback((_, m) => check(m.mediaTime)) };
        else this.handle = { id: requestAnimationFrame(() => check(v.currentTime)) };
      };
      schedule();
    }

    stopWatch() {
      this.watching = false;
      const h = this.handle;
      if (h) {
        if (h.v) h.v.cancelVideoFrameCallback(h.id);
        else cancelAnimationFrame(h.id);
      }
      this.handle = null;
    }

    next() {
      this.stopWatch();
      const out = this.v[this.on];
      out.pause();
      if (this.sequence && this.cur === this.parts.length - 1) {
        // one pass done: hold the last frame and hand back to the owner
        this.active = false;
        this.done = true;
        this.dispatchEvent(new CustomEvent('dp-film:done', { bubbles: true }));
        return;
      }
      const nxt = this.v[1 - this.on];
      if (nxt.dpReady) this.cut(); else this.waiting = nxt; // cut once its frame is ready
    }

    cut() {
      this.waiting = null;
      const out = this.v[this.on];
      const nxt = this.v[1 - this.on];
      nxt.classList.add('is-on');
      out.classList.remove('is-on');
      this.on = 1 - this.on;
      this.cur = (this.cur + 1) % this.parts.length;
      this.cue(out, this.parts[(this.cur + 1) % this.parts.length][0]);
      this.sync();
    }
  }

  customElements.define('dp-film', DpFilm);
})();
