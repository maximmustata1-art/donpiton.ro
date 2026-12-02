/* ==========================================================================
   don piton — Stone finish behaviour
   1. The python: a snake drawn on a fixed canvas behind the page. Its body lies along a
      sinuous track that runs the length of the document; scrolling slides it along the track,
      so it slithers down as the visitor scrolls, and eases to a stop. Colours come from CSS
      (--dp-python-body / -mark / -edge / -hi) so every page and leather can tint it.
      Reduced motion: the snake is drawn once and stays where it lies.
   2. Page transitions: the photo of the product card that was clicked is named for the
      cross-document view transition, so it flows into the product page's main photo.
   ========================================================================== */
(() => {
  'use strict';
  const root = document.documentElement;
  if (!root.classList.contains('dp-stone')) return;
  const cfg = window.DonPitonConfig || {};
  const reduced = () => !!(window.DonPiton ? window.DonPiton.reducedMotion : matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------------- 2. transitions: name the clicked card's photo ---------------- */
  document.addEventListener('click', (e) => {
    const link = e.target.closest && e.target.closest('.dp-pcard a[href]');
    if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const card = link.closest('.dp-pcard');
    const img = card && card.querySelector('.dp-pcard__img--primary, .dp-pcard__media img');
    if (!img) return;
    document.querySelectorAll('[data-dp-vt]').forEach((el) => { el.style.viewTransitionName = ''; el.removeAttribute('data-dp-vt'); });
    img.style.viewTransitionName = 'dp-hero-img';
    img.setAttribute('data-dp-vt', '');
  }, true);
  // coming back to a page restored from the cache: clear the name so it is not reused twice
  window.addEventListener('pageshow', () => {
    document.querySelectorAll('[data-dp-vt]').forEach((el) => { el.style.viewTransitionName = ''; el.removeAttribute('data-dp-vt'); });
  });

  /* ---------------- 1. the python ---------------- */
  if (cfg.python === false || !window.HTMLCanvasElement) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'dp-python';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let W = 0; let H = 0; let dpr = 1; let docH = 0;
  let track = [];        // [{x, y, s}] sampled every STEP px of height, s = arc length
  let colors = null;
  let target = 0; let pos = 0;   // arc position of the head (eased toward target)
  let raf = 0; let lastT = 0; let tongue = 0; let idle = 0;
  // real python skin and head (photos in the store's Files); the drawn snake is the fallback
  const skin = { strip: null, head: null };
  const loadImg = (src) => { if (!src) return null; const im = new Image(); im.decoding = 'async'; im.onload = () => { if (typeof draw === 'function') draw(); }; im.src = src; return im; };
  skin.strip = loadImg(cfg.pythonStrip);
  skin.head = loadImg(cfg.pythonHead);
  const ready = (im) => !!(im && im.complete && im.naturalWidth);
  const STEP = 6;

  function readColors() {
    const cs = getComputedStyle(document.body);
    const v = (n, f) => (cs.getPropertyValue(n) || '').trim() || f;
    colors = {
      body: v('--dp-python-body', '#d6cfc3'),
      mark: v('--dp-python-mark', '#c3b8a6'),
      edge: v('--dp-python-edge', 'rgba(70,56,40,.16)'),
      hi: v('--dp-python-hi', 'rgba(255,255,255,.5)'),
      tongue: v('--dp-accent', '#b9826b')
    };
  }

  function length() { return Math.max(520, Math.min(H * 1.35, 1500)); }
  function girth() { return Math.max(22, Math.min(W * 0.05, 58)); }

  // the track: a slow S-curve with a second harmonic, so the snake never looks mechanical
  function buildTrack() {
    track = [];
    const amp = Math.min(W * 0.33, 520);
    const cx = W * 0.5;
    const period = Math.max(H * 1.25, 900);
    let s = 0; let px = 0; let py = 0;
    const end = docH + H;
    for (let y = -H; y <= end; y += STEP) {
      const t = y / period;
      const x = cx + amp * Math.sin(t * Math.PI * 2 + 0.6) + amp * 0.22 * Math.sin(t * Math.PI * 5.2 + 1.3);
      if (track.length) s += Math.hypot(x - px, y - py);
      track.push({ x, y, s });
      px = x; py = y;
    }
  }

  // arc position on the track where y equals the given document y
  function sAtY(y) {
    const i = Math.max(0, Math.min(track.length - 1, Math.round((y + H) / STEP)));
    return track[i] ? track[i].s : 0;
  }
  // point on the track at arc length s (binary search + interpolation)
  function at(s) {
    let lo = 0; let hi = track.length - 1;
    if (s <= track[0].s) return track[0];
    if (s >= track[hi].s) return track[hi];
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (track[mid].s < s) lo = mid; else hi = mid; }
    const a = track[lo]; const b = track[hi]; const f = (s - a.s) / ((b.s - a.s) || 1);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }

  // QA only: ?dp_snake_y=1400 pins the head at that page height, so a screenshot that cannot
  // scroll still shows the snake mid-page. Visitors never pass it.
  const qaY = parseFloat(new URLSearchParams(location.search).get('dp_snake_y'));
  function headTarget() {
    if (qaY === qaY) return sAtY(qaY);
    // the head leads, a little below the middle of the screen; still snakes keep their place
    if (reduced()) return sAtY(H * 0.9);
    return sAtY(window.scrollY + H * 0.68);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    buildTrack();
    readColors();
    target = headTarget();
    if (!pos) pos = target;
    draw();
  }

  function draw() {
    if (!track.length) return;
    const scrollY = reduced() ? window.scrollY : window.scrollY;
    ctx.setTransform(dpr, 0, 0, dpr, 0, -scrollY * dpr);
    ctx.clearRect(0, scrollY, W, H);
    const L = length(); const G = girth();
    const n = Math.ceil(L / 7);
    const pts = []; // tail → head
    for (let i = 0; i <= n; i++) {
      const s = pos - L + (L * i) / n;
      pts.push(at(s));
    }
    // skip drawing when the snake is far outside the screen
    const ys = pts.map((p) => p.y);
    if (Math.max(...ys) < scrollY - G * 2 || Math.min(...ys) > scrollY + H + G * 2) return;

    const left = []; const right = []; const widths = [];
    for (let i = 0; i <= n; i++) {
      const p = pts[i]; const q = pts[Math.min(n, i + 1)]; const o = pts[Math.max(0, i - 1)];
      let dx = q.x - o.x; let dy = q.y - o.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const t = i / n; // 0 tail … 1 head
      // girth: thin tail, full body, a slight neck before the head
      let w = G * Math.pow(Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5), 0.75);
      if (t > 0.94) w *= 0.78 + (1 - t) * 1.6;
      w = Math.max(1.2, w);
      widths.push(w);
      left.push({ x: p.x - dy * w * 0.5, y: p.y + dx * w * 0.5 });
      right.push({ x: p.x + dy * w * 0.5, y: p.y - dx * w * 0.5 });
    }
    // body
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i <= n; i++) ctx.lineTo(left[i].x, left[i].y);
    for (let i = n; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath();
    if (ready(skin.strip)) {
      // the photo of the skin is laid along the spine, slice by slice; the pattern keeps its size
      // (set by the full girth) and moves with the body, so the snake looks alive, not printed
      ctx.save();
      ctx.clip();
      const im = skin.strip; const iw = im.naturalWidth; const ih = im.naturalHeight;
      const perPx = ih / G; let u = 0;
      for (let i = 0; i < n; i++) {
        const a = pts[i]; const b = pts[i + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const w = Math.max(widths[i], widths[i + 1]) + 1;
        const sh = Math.min(ih, w * perPx); const sw = Math.max(1, len * perPx);
        const sx = u % Math.max(1, iw - sw - 1); u += sw;
        ctx.save();
        ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
        ctx.drawImage(im, sx, (ih - sh) / 2, sw, sh, 0, -w / 2, len + 0.8, w);
        ctx.restore();
      }
      // rim shade: the body turns away from the light at its edges
      ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = Math.max(2, G * 0.22); ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    } else {
    ctx.fillStyle = colors.body;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // python saddles: irregular blotches along the back
    ctx.fillStyle = colors.mark;
    const every = Math.max(5, Math.round(G * 1.25 / 7));
    for (let i = 2; i < n - 4; i += every) {
      const p = pts[i]; const w = widths[i];
      const q = pts[i + 1]; const ang = Math.atan2(q.y - p.y, q.x - p.x);
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, ((i / every) % 2 ? 0.12 : -0.12) * w, w * 0.42, w * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // scale texture: fine diagonal hatching across the body
    ctx.strokeStyle = colors.edge; ctx.lineWidth = 0.6;
    for (let i = 1; i < n; i += 2) {
      const a = left[i]; const b = right[Math.min(n, i + 2)];
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // a soft highlight along the spine gives the body its roundness
    ctx.strokeStyle = colors.hi; ctx.lineWidth = Math.max(1, G * 0.12); ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = Math.round(n * 0.08); i <= n - 2; i++) {
      const p = pts[i]; const l = left[i];
      const x = p.x + (l.x - p.x) * 0.35; const y = p.y + (l.y - p.y) * 0.35;
      if (i === Math.round(n * 0.08)) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
    }
    // outline
    ctx.strokeStyle = colors.edge; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i <= n; i++) ctx.lineTo(left[i].x, left[i].y);
    for (let i = n; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath(); ctx.stroke();

    // head: a rounded wedge along the last tangent, two eyes, and the tongue now and then
    const h = pts[n]; const hb = pts[n - 3];
    const ang = Math.atan2(h.y - hb.y, h.x - hb.x);
    if (ready(skin.head)) {
      // the head photo faces right with its neck at the left edge; it overlaps the last of the body
      const hs = G * 2.4;
      ctx.save();
      ctx.translate(h.x, h.y); ctx.rotate(ang);
      ctx.drawImage(skin.head, -hs * 0.34, -hs / 2, hs, hs);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(h.x, h.y); ctx.rotate(ang);
    const hw = G * 0.62; const hl = G * 1.05;
    ctx.beginPath();
    ctx.moveTo(-hl * 0.35, -hw * 0.5);
    ctx.quadraticCurveTo(hl * 0.55, -hw * 0.62, hl * 0.78, 0);
    ctx.quadraticCurveTo(hl * 0.55, hw * 0.62, -hl * 0.35, hw * 0.5);
    ctx.closePath();
    ctx.fillStyle = colors.body; ctx.fill();
    ctx.strokeStyle = colors.edge; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = colors.mark;
    ctx.beginPath(); ctx.ellipse(hl * 0.1, 0, hl * 0.28, hw * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.beginPath(); ctx.arc(hl * 0.42, -hw * 0.26, Math.max(1, G * 0.05), 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hl * 0.42, hw * 0.26, Math.max(1, G * 0.05), 0, Math.PI * 2); ctx.fill();
    if (tongue > 0) {
      const tl = hl * 0.55 * Math.sin(Math.min(1, tongue) * Math.PI);
      ctx.strokeStyle = colors.tongue; ctx.lineWidth = Math.max(1, G * 0.05); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hl * 0.78, 0); ctx.lineTo(hl * 0.78 + tl, 0);
      ctx.moveTo(hl * 0.78 + tl, 0); ctx.lineTo(hl * 0.78 + tl + G * 0.16, -G * 0.08);
      ctx.moveTo(hl * 0.78 + tl, 0); ctx.lineTo(hl * 0.78 + tl + G * 0.16, G * 0.08);
      ctx.stroke();
    }
    ctx.restore();
  }

  function frame(t) {
    raf = 0;
    const dt = Math.min(64, t - (lastT || t)); lastT = t;
    target = headTarget();
    const diff = target - pos;
    // ease toward the scroll position: quick enough to follow, slow enough to glide
    pos += diff * Math.min(1, dt / 160);
    if (tongue > 0) tongue += dt / 380;
    if (tongue > 1) tongue = 0;
    draw();
    if (Math.abs(diff) > 0.5 || tongue > 0) raf = requestAnimationFrame(frame);
    else { lastT = 0; scheduleIdle(); }
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function scheduleIdle() {
    clearTimeout(idle);
    if (reduced() || document.hidden) return;
    // a flick of the tongue after the snake has come to rest
    idle = setTimeout(() => { tongue = 0.001; kick(); }, 2600 + Math.random() * 2400);
  }

  function start() {
    document.body.prepend(canvas);
    if (new URLSearchParams(location.search).has('dp_snake_top')) canvas.style.zIndex = '60'; // QA only
    resize();
    window.addEventListener('scroll', () => { if (reduced()) { draw(); return; } clearTimeout(idle); kick(); }, { passive: true });
    let rt = 0;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
    // the document grows as images and sections load: rebuild the track when it does
    if ('ResizeObserver' in window) {
      let last = 0;
      new ResizeObserver(() => {
        const h = document.documentElement.scrollHeight;
        if (Math.abs(h - last) > 40) { last = h; resize(); }
      }).observe(document.body);
    }
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', resize);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleIdle(); });
    scheduleIdle();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
