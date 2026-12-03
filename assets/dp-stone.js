/* ==========================================================================
   don piton — Stone finish behaviour
   1. The python. It lies on the page itself and crawls the way real snakes do: the head steers
      along the curve snakes trace (bends of changing depth) and the body follows the trail the head
      leaves, so no part of it ever slides sideways. When the visitor scrolls down, the page carries
      it like a floor and it crawls after, at a python's pace, head down, to rest low on the screen.
      Scrolled back up, it turns round in a tight loop and slithers up to rest high on the screen.
      Left out of sight by a long, fast scroll, it is laid again just beyond the edge it comes in
      from and crawls back into view head first.
      The body is a cylinder wrapped in the real skin (a photo from the store's Files, only its
      upper half showing, lit from above): a narrow neck, a long heavy middle, a short fine tail.
      The head is a photo whose own neck fades into the body. At rest it flicks its tongue now
      and then. Without the photos the skin is painted in the CSS colours (--dp-python-*).
      Reduced motion: the snake lies still on the screen and does not flick its tongue.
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
  const strip = document.createElement('canvas');  // the straight body, wrapped in skin and lit, baked once per size
  const sctx = strip.getContext('2d', { willReadFrequently: false });
  const headCv = document.createElement('canvas'); // the head photo at its drawn size, its neck faded out
  const hctx = headCv.getContext('2d');
  if (!ctx || !sctx || !hctx) return;

  const params = new URLSearchParams(location.search);
  // QA only (screenshots cannot scroll): ?dp_snake_y=<px> rests the head at that height on screen,
  // ?dp_snake_at=<px> lays the snake as if the page were scrolled that far, ?dp_snake_top=1 lifts it
  // above the page. Visitors never pass them.
  const qaY = parseFloat(params.get('dp_snake_y'));
  const qaAt = parseFloat(params.get('dp_snake_at'));

  const HEAD_JOIN = 0.26;  // where, across the head photo, its own neck sits on the body's neck
  const HEAD_AXIS = 0.518; // the photo's centre line, down from its top edge
  const STEP = 3;          // length of one slice of the body, px
  const OVERLAP = 2.5;     // each slice runs this far into the next, so bends leave no gaps
  const DS = 2;            // spacing of the points of the trail the head leaves, px

  let W = 0; let H = 0; let dpr = 1;
  let CW = 0;              // canvas width in CSS px: a column in the middle of the screen
  let G = 0; let GM = 0;   // the thickest girth, and the baked strip's height
  let L = 0;               // body length, neck to tail tip
  let HS = 0; let NECK = 0; // the head photo's size, and the girth where it joins
  let LAMBDA = 0; let XMAX = 0; let VMAX = 0; let RMIN = 0;
  let restDown = 0; let restUp = 0; let FLIP = 0;
  let baked = false; let headOK = false;

  // the trail: the head leaves a point every DS px of its way, in page coordinates; the body lies
  // along the newest of them, so every part of it passes through the same points as the head did
  let TN = 0; let TX = new Float32Array(0); let TY = new Float32Array(0);
  let tHead = 0;           // index of the newest point
  let acc = 0;             // how far the head has gone since the newest point

  // the head: where it is (page coordinates), where it points, and where it is going
  let hx = 0; let hy = 0; let ang = Math.PI / 2;
  let dir = 1;             // 1: down the page, -1: up the page
  let turning = 0;         // while it turns round: the side it turns to (1 or -1)
  let travelled = 0; let phase = 0;
  let vel = 0;             // speed along the trail, px per ms
  let seen = true;         // whether any of it was on screen at the last frame
  let relayedAt = -1e9;
  let raf = 0; let lastT = 0; let lastSy = NaN;
  let tongueAt = -1; let tongueN = 0; let tongueTimer = 0; let moving = false;

  const skin = { strip: null, head: null };
  const ready = (im) => !!(im && im.complete && im.naturalWidth);
  const loadImg = (src, onload, read) => {
    if (!src) return null;
    const im = new Image();
    if (read) im.crossOrigin = 'anonymous'; // the skin is read pixel by pixel to wrap it round the body
    im.decoding = 'async';
    im.onload = () => { if (W) { onload(); draw(); } };
    im.onerror = () => { im.failed = true; if (W && read) { bake(); draw(); } };
    im.src = src;
    return im;
  };
  skin.strip = loadImg(cfg.pythonStrip, () => bake(), true);
  skin.head = loadImg(cfg.pythonHead, () => bakeHead());

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (t) => t * t * (3 - 2 * t);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const css = (name, fallback) => getComputedStyle(document.body).getPropertyValue(name).trim() || fallback;
  const still = () => qaAt === qaAt || reduced();
  const scrollPos = () => (qaAt === qaAt ? qaAt : (reduced() ? 0 : window.scrollY));
  // slow, smooth variation from three sines with unrelated periods: no two bends are alike
  const wobble = (x, a, b, c) => Math.sin(x * a + 1.3) * 0.5 + Math.sin(x * b + 4.1) * 0.3 + Math.sin(x * c + 2.2) * 0.2;

  function rests() {
    const small = W < 750;
    // heading down it rests low on the screen, body trailing up; heading up it rests high
    restDown = qaY === qaY ? qaY : H * (small ? 0.76 : 0.78);
    restUp = H * (small ? 0.32 : 0.3);
    FLIP = H * 0.1; // how far the visitor must scroll back before it turns round
  }

  function geometry() {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const small = W < 750;
    // a python is long and heavy for its head: the body is thicker than the head, the neck narrow
    G = Math.round(small ? clamp(W * 0.09, 28, 42) : clamp(Math.min(W, H * 1.6) * 0.05, 36, 80));
    GM = Math.ceil(G * 1.03) + 2;
    L = Math.round(H * (small ? 1.45 : 1.6));
    HS = G * 1.7;
    NECK = HS * 0.3;
    LAMBDA = G * (small ? 11 : 10);
    XMAX = G * (small ? 1.25 : 1.4);
    RMIN = G * 1.25;               // its tightest bend: a turn round takes about four girths
    VMAX = (LAMBDA * 1.25) / 1000; // at most about one and a quarter bends a second: a python's pace
    rests();
    CW = Math.ceil(2 * (Math.max(XMAX * 1.3, RMIN * 2 + G * 0.2) + HS * 0.85) + 16);
    canvas.style.width = CW + 'px';
    canvas.style.height = H + 'px';
    canvas.style.marginLeft = -(CW / 2) + 'px';
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(H * dpr);
    TN = Math.ceil((L + STEP * 2) / DS) + 8;
    TX = new Float32Array(TN); TY = new Float32Array(TN);
  }

  // the head steers like a crawling snake: its heading swings either side of the way it is going
  // (the serpenoid curve real snakes trace), with bends of changing depth and length, drifting back
  // to the middle of the screen so it never leaves its column. Asked to go the other way, it turns
  // round in a tight loop toward the middle and the body follows the loop.
  function steer(ds) {
    phase += (Math.PI * 2 * ds) / (LAMBDA * (1 + 0.22 * wobble(travelled / LAMBDA, 0.31, 0.53, 0.97)));
    const amp = 0.66 + 0.3 * wobble(travelled / LAMBDA, 0.19, 0.37, 0.71);
    const base = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const want = base + clamp(-amp * Math.sin(phase) + (0.55 * dir * (hx - CW / 2)) / XMAX, -1.15, 1.15);
    const off = wrap(want - ang);
    const most = ds / RMIN;
    if (turning) {
      if (Math.abs(off) < 0.4) turning = 0;
      else { ang = wrap(ang + turning * most); return; }
    }
    ang = wrap(ang + clamp(off, -most, most));
  }
  function record() {
    tHead = (tHead + 1) % TN;
    TX[tHead] = hx; TY[tHead] = hy;
    acc = 0;
  }
  function advance(dist) {
    while (dist > 1e-6) {
      const ds = Math.min(dist, DS - acc, DS / 2);
      steer(ds);
      hx += Math.cos(ang) * ds; hy += Math.sin(ang) * ds;
      travelled += ds; acc += ds; dist -= ds;
      if (acc >= DS - 1e-6) record();
    }
  }
  // lays the whole snake down at once, head at page height y, going the way d
  function lay(y, d) {
    dir = d; turning = 0;
    hx = CW / 2; hy = 0; ang = d > 0 ? Math.PI / 2 : -Math.PI / 2;
    acc = 0; tHead = 0; TX[0] = hx; TY[0] = hy;
    advance(L + STEP * 2 + DS * 4);
    const dy = y - hy;
    for (let i = 0; i < TN; i++) TY[i] += dy;
    hy = y;
  }
  let ax = 0; let ay = 0;
  function bodyAt(u) { // the point of the body u px behind the head, into ax / ay
    if (u <= acc) {
      const t = acc > 0 ? u / acc : 0;
      ax = hx + (TX[tHead] - hx) * t; ay = hy + (TY[tHead] - hy) * t;
      return;
    }
    const k = (u - acc) / DS;
    let i = Math.floor(k);
    if (i > TN - 2) i = TN - 2;
    const t = Math.min(1, k - i);
    const a = (tHead - i + TN) % TN; const b = (a - 1 + TN) % TN;
    ax = TX[a] + (TX[b] - TX[a]) * t; ay = TY[a] + (TY[b] - TY[a]) * t;
  }

  // girth along the body, d from the neck (0) to the tail tip (L): a narrow neck that swells over
  // the first fifth, a long heavy middle, a taper to the vent and a short, fine tail
  function widthAt(d) {
    const t = d / L;
    if (t < 0.02) return NECK;
    if (t < 0.24) return NECK + (G - NECK) * smooth((t - 0.02) / 0.22);
    if (t < 0.66) return G * (1 + 0.025 * Math.sin(((t - 0.24) / 0.42) * Math.PI));
    if (t < 0.87) return G - G * 0.58 * smooth((t - 0.66) / 0.21);
    return Math.max(0.6, G * 0.42 * Math.pow(Math.max(0, 1 - t) / 0.13, 1.25));
  }

  // the skin as a small block of pixels: SH rows go once round the body, the middle row runs
  // down the spine. The founder's photo when it can be read, else painted in the CSS colours.
  function skinPixels() {
    const SH = 256;
    const im = skin.strip;
    const c = document.createElement('canvas');
    const x = c.getContext('2d', { willReadFrequently: true });
    if (ready(im)) {
      try {
        c.width = Math.max(64, Math.round((im.naturalWidth * SH) / im.naturalHeight)); c.height = SH;
        x.drawImage(im, 0, 0, c.width, SH);
        return { w: c.width, h: SH, d: x.getImageData(0, 0, c.width, SH).data };
      } catch (e) { /* a photo the browser will not let us read: paint the skin instead */ }
    }
    c.width = 512; c.height = SH;
    x.fillStyle = css('--dp-python-body', '#d6cfc3');
    x.fillRect(0, 0, 512, SH);
    x.fillStyle = css('--dp-python-mark', '#c3b8a6');
    for (let px = 24, i = 0; px < 560; px += 86 + (i % 3) * 16, i++) {
      x.beginPath(); x.ellipse(px, SH / 2 + (i % 2 ? 9 : -9), 34, 50, 0, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.ellipse(px + 40, SH * 0.24, 16, 12, 0, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.ellipse(px + 46, SH * 0.76, 16, 12, 0, 0, Math.PI * 2); x.fill();
    }
    return { w: 512, h: SH, d: x.getImageData(0, 0, 512, SH).data };
  }

  // the straight body: the skin wrapped round a cylinder (only the upper half shows, squeezed
  // toward the flanks as on a real body), lit from above and a little from the left, with a soft
  // sheen along the spine; x runs from the neck to the tail tip, y across the body
  function bake() {
    const src = skinPixels();
    const sw = src.w; const sh = src.h; const sd = src.d;
    const lw = Math.ceil(L * dpr); const lh = Math.ceil(GM * dpr);
    strip.width = lw; strip.height = lh;
    const out = sctx.createImageData(lw, lh);
    const od = out.data;
    const lx = -0.34; const lz = 0.94;                       // the light
    const hl = Math.hypot(lx, lz + 1); const hx = lx / hl; const hz = (lz + 1) / hl; // half-way to the eye
    // everything across the body depends only on its girth: worked out once per girth
    const rows = new Map();
    const across = (rq) => {
      let e = rows.get(rq);
      if (e) return e;
      const r = rq / 4 / dpr;
      e = { v0: new Int32Array(lh), fv: new Float32Array(lh), k: new Float32Array(lh), add: new Float32Array(lh), cov: new Float32Array(lh) };
      for (let y = 0; y < lh; y++) {
        const yc = (y + 0.5) / dpr - GM / 2;
        const cover = clamp((r - Math.abs(yc)) * dpr + 0.5, 0, 1);
        if (cover <= 0) continue;
        const sn = clamp(yc / r, -1, 1);
        const th = Math.asin(sn);
        const v = clamp(sh / 2 + (th / (Math.PI * 2)) * sh, 0, sh - 1.001);
        const cs = Math.cos(th);
        e.v0[y] = v | 0; e.fv[y] = v - (v | 0);
        e.k[y] = 0.24 + 0.86 * Math.max(0, sn * lx + cs * lz);
        e.add[y] = 58 * Math.pow(Math.max(0, sn * hx + cs * hz), 26);
        e.cov[y] = 255 * cover;
      }
      rows.set(rq, e);
      return e;
    };
    let us = 0;
    for (let x = 0; x < lw; x++) {
      const r = widthAt((x + 0.5) / dpr) / 2;
      // one turn round the body is sh skin pixels at every girth: the pattern grows and shrinks with
      // the body, as a python's does; every other length of skin is mirrored so the joins match
      us += sh / (Math.PI * Math.max(r * 2, G * 0.3)) / dpr;
      const k = Math.floor(us / sw);
      let u = us - k * sw;
      if (k & 1) u = sw - 1 - u;
      u = clamp(u, 0, sw - 1.001);
      const u0 = u | 0; const fu = u - u0;
      const e = across(Math.round(r * dpr * 4));
      const y0 = Math.max(0, Math.floor((GM / 2 - r) * dpr - 1));
      const y1 = Math.min(lh - 1, Math.ceil((GM / 2 + r) * dpr + 1));
      for (let y = y0; y <= y1; y++) {
        const cov = e.cov[y];
        if (!cov) continue;
        const o = (y * lw + x) * 4;
        const a = (e.v0[y] * sw + u0) * 4; const c = a + sw * 4;
        const fv = e.fv[y]; const kk = e.k[y]; const add = e.add[y];
        for (let ch = 0; ch < 3; ch++) {
          const top = sd[a + ch] + (sd[a + 4 + ch] - sd[a + ch]) * fu;
          const bot = sd[c + ch] + (sd[c + 4 + ch] - sd[c + ch]) * fu;
          od[o + ch] = (top + (bot - top) * fv) * kk + add;
        }
        od[o + 3] = cov;
      }
    }
    sctx.putImageData(out, 0, 0);
    baked = true;
  }

  // the head photo at its drawn size; its own neck fades out over the body's, so the join is skin
  // on skin, not an edge
  function bakeHead() {
    headOK = false;
    const im = skin.head;
    if (!ready(im)) return;
    const n = Math.max(8, Math.round(HS * dpr));
    headCv.width = n; headCv.height = n;
    hctx.globalCompositeOperation = 'source-over';
    hctx.clearRect(0, 0, n, n);
    hctx.drawImage(im, 0, 0, n, n);
    hctx.globalCompositeOperation = 'destination-in';
    const g = hctx.createLinearGradient(0, 0, n * HEAD_JOIN, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.45, 'rgba(0,0,0,.35)');
    g.addColorStop(1, '#000');
    hctx.fillStyle = g;
    hctx.fillRect(0, 0, n, n);
    hctx.globalCompositeOperation = 'source-over';
    headOK = true;
  }

  function drawFallbackHead() {
    const hw = HS * 0.42; const hl = HS * 0.72;
    ctx.beginPath();
    ctx.moveTo(-HS * 0.1, -NECK / 2);
    ctx.quadraticCurveTo(hl * 0.35, -hw * 0.62, hl * 0.98, 0);
    ctx.quadraticCurveTo(hl * 0.35, hw * 0.62, -HS * 0.1, NECK / 2);
    ctx.closePath();
    ctx.fillStyle = css('--dp-python-body', '#d6cfc3'); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.beginPath(); ctx.arc(hl * 0.62, -hw * 0.3, Math.max(1, HS * 0.025), 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hl * 0.62, hw * 0.3, Math.max(1, HS * 0.025), 0, Math.PI * 2); ctx.fill();
  }

  // the forked tongue, flicked out from under the snout: out fast, a quick flutter, back in
  const TONGUE_MS = 720;
  function drawTongue(t) {
    let ext;
    if (t < 120) ext = 1 - Math.pow(1 - t / 120, 3);
    else if (t < 560) ext = 0.84 + 0.16 * Math.cos(((t - 120) / 440) * Math.PI * 4);
    else ext = Math.max(0, 1 - (t - 560) / 160);
    if (ext <= 0) return;
    const x0 = HS * (0.94 - HEAD_JOIN); // under the tip of the snout
    const len = HS * 0.46 * ext;
    const stem = len * 0.6; const tine = len * 0.4;
    const spread = 0.2 + 0.08 * Math.sin(t / 34);
    const wave = Math.sin(t / 26) * HS * 0.012;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgb(92, 42, 50)'; // a dark plum, as a python's tongue: it reads on the dark page
    ctx.lineWidth = Math.max(1, HS * 0.018);
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.quadraticCurveTo(x0 + stem * 0.5, wave, x0 + stem, 0);
    ctx.stroke();
    ctx.lineWidth = Math.max(0.8, HS * 0.012);
    ctx.beginPath();
    ctx.moveTo(x0 + stem, 0); ctx.lineTo(x0 + stem + tine * Math.cos(spread), -tine * Math.sin(spread));
    ctx.moveTo(x0 + stem, 0); ctx.lineTo(x0 + stem + tine * Math.cos(spread), tine * Math.sin(spread));
    ctx.stroke();
  }


  function draw(sy) {
    if (sy === undefined) sy = scrollPos();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!baked) return;
    let any = false;
    // the body, from the neck back to the tail tip, one short slice of the baked strip at a time,
    // each laid along the trail
    bodyAt(0);
    let x0 = ax; let y0 = ay - sy;
    for (let u = 0; u < L; u += STEP) {
      bodyAt(u + STEP);
      const x1 = ax; const y1 = ay - sy;
      if (Math.max(y0, y1) > -GM && Math.min(y0, y1) < H + GM) {
        any = true;
        const dx = x1 - x0; const dy = y1 - y0;
        const len = Math.hypot(dx, dy) || 1;
        const c = dx / len; const s = dy / len;
        const w = Math.min(STEP + OVERLAP, L - u);
        ctx.setTransform(c * dpr, s * dpr, -s * dpr, c * dpr, x0 * dpr, y0 * dpr);
        ctx.drawImage(strip, u * dpr, 0, Math.max(1, w * dpr), strip.height, 0, -GM / 2, w, GM);
      }
      x0 = x1; y0 = y1;
    }
    // the head, pointing where it is going
    const y = hy - sy;
    if (y > -HS && y < H + HS) {
      any = true;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.translate(hx, y);
      ctx.rotate(ang);
      if (tongueAt >= 0) drawTongue(performance.now() - tongueAt);
      if (headOK) ctx.drawImage(headCv, -HS * HEAD_JOIN, -HS * HEAD_AXIS, HS, HS);
      else drawFallbackHead();
    }
    seen = any;
  }

  // at rest it tastes the air now and then: a flick every few seconds, sometimes two
  function planTongue() {
    clearTimeout(tongueTimer);
    if (still() || document.hidden) return;
    tongueTimer = setTimeout(() => {
      const y = hy - scrollPos();
      if (vel > 0 || turning || y < H * 0.24 || y > H - HS * 0.5) { planTongue(); return; }
      tongueAt = performance.now(); tongueN = Math.random() < 0.35 ? 2 : 1;
      kick();
    }, 2600 + Math.random() * 4800);
  }

  function frame(t) {
    raf = 0;
    const dt = Math.min(50, lastT ? t - lastT : 16); lastT = t;
    const sy = scrollPos();
    if (!still()) {
      // where on the page its head wants to be; scrolled back far enough, it turns round
      let ahead = (sy + (dir > 0 ? restDown : restUp) - hy) * dir;
      if (ahead < -FLIP) {
        dir = -dir;
        turning = (hx - CW / 2) * Math.sin(ang) >= 0 ? 1 : -1; // round toward the middle
        ahead = (sy + (dir > 0 ? restDown : restUp) - hy) * dir;
      }
      // it crawls at its own pace and slows as it arrives; a turn, once begun, is finished
      let want = ahead > 0.5 ? Math.min(VMAX, ahead / 320) : 0;
      if (turning) want = Math.max(want, VMAX * 0.35);
      vel += (want - vel) * (1 - Math.exp(-dt / 200));
      if (want === 0 && vel < 0.004) vel = 0;
      if (vel > 0) advance(vel * dt);
      // left out of sight (a long, fast scroll), it is laid again just beyond the edge it comes in
      // from, and crawls back into view head first
      if (!seen && ahead > 0 && t - relayedAt > 1500) {
        lay(dir > 0 ? sy - HS * 0.9 : sy + H + HS * 0.9, dir);
        vel = Math.min(VMAX, Math.max(vel, VMAX * 0.5));
        relayedAt = t;
      }
      if (vel > 0) { tongueAt = -1; moving = true; } else if (moving) { moving = false; planTongue(); }
    }
    draw(sy);
    let more = vel > 0 || turning !== 0 || sy !== lastSy;
    lastSy = sy;
    if (tongueAt >= 0) {
      if (t - tongueAt < TONGUE_MS) more = true;
      else if (--tongueN > 0) { tongueAt = t + 140; more = true; }
      else { tongueAt = -1; planTongue(); }
    }
    if (more) raf = requestAnimationFrame(frame);
    else lastT = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  function resize() {
    geometry();
    // while the skin photo is on its way, wait for it rather than paint a stand-in first
    if (!skin.strip || ready(skin.strip) || skin.strip.failed) bake(); else baked = false;
    bakeHead();
    lay(scrollPos() + restDown, 1);
    vel = 0; lastSy = NaN;
    draw();
    planTongue();
  }

  function start() {
    document.body.prepend(canvas);
    if (params.has('dp_snake_top')) canvas.style.zIndex = '60'; // QA only
    resize();
    window.addEventListener('scroll', () => { if (!still()) kick(); }, { passive: true });
    document.addEventListener('visibilitychange', planTongue);
    let rt = 0; let lastW = window.innerWidth;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        // phones resize the viewport when the address bar slides; only the height changes, so
        // keep the body where it lies and follow the new height
        if (window.innerWidth === lastW && Math.abs(window.innerHeight - H) < 140) {
          H = window.innerHeight;
          rests();
          canvas.style.height = H + 'px';
          canvas.height = Math.round(H * dpr);
          if (still()) lay(scrollPos() + restDown, 1);
          draw();
          kick();
          return;
        }
        lastW = window.innerWidth;
        resize();
      }, 150);
    });
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', resize);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
