/* ==========================================================================
   don piton — Stone finish behaviour
   1. The python: a long snake on a narrow fixed canvas in the middle of the screen, head
      down. Scrolling moves it forward along its own winding track, so it slithers down the
      page and eases to rest when the page stops. The real skin (a photo from the store's
      Files) is baked once into a straight strip, then bent along the curve slice by slice,
      so a frame costs a few hundred image copies and nothing else. Without the photos the
      same strip is painted in the CSS colours (--dp-python-*).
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
  const strip = document.createElement('canvas'); // the straight, shaded body, baked once
  const sctx = strip.getContext('2d');
  if (!ctx || !sctx) return;

  const params = new URLSearchParams(location.search);
  // QA only (screenshots cannot scroll): ?dp_snake_y=<px> puts the head at that height on screen,
  // ?dp_snake_at=<px> moves the snake as if the page were scrolled that far, ?dp_snake_top=1
  // lifts it above the page. Visitors never pass them.
  const qaY = parseFloat(params.get('dp_snake_y'));
  const qaAt = parseFloat(params.get('dp_snake_at'));

  let W = 0; let H = 0; let dpr = 1;
  let CW = 0;            // canvas width in CSS px: a column in the middle of the screen
  let G = 0; let L = 0;  // girth and body length
  let A = 0; let LAMBDA = 0; let headY = 0; let headSize = 0;
  let pos = 0; let target = 0; // distance travelled, eased toward the scroll position
  let raf = 0; let lastT = 0; let baked = false;
  const STEP = 3;        // vertical distance between slices, px
  const OVERLAP = 2.5;   // each slice runs this far into the next, so bends leave no gaps

  const skin = { strip: null, head: null };
  const ready = (im) => !!(im && im.complete && im.naturalWidth);
  const loadImg = (src) => {
    if (!src) return null;
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => { if (W) { bake(); draw(); } };
    im.src = src;
    return im;
  };
  skin.strip = loadImg(cfg.pythonStrip);
  skin.head = loadImg(cfg.pythonHead);

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const css = (name, fallback) => getComputedStyle(document.body).getPropertyValue(name).trim() || fallback;
  const headAt = () => (qaY === qaY ? qaY : H * (W < 750 ? 0.78 : 0.8));

  // the winding track: x as a function of the distance along the ground. A slow main wave and a
  // faint second one, so the curves never look mechanical. Kept narrow, in the middle.
  function trackX(v) {
    const t = v / LAMBDA;
    return CW / 2 + A * (0.88 * Math.sin(t * Math.PI * 2) + 0.12 * Math.sin(t * Math.PI * 4.3 + 1.7));
  }

  // girth along the body: d is the distance from the head (0) to the tip of the tail (L)
  function widthAt(d) {
    const t = d / L;
    if (t < 0.035) return G * (0.8 + 0.2 * (t / 0.035)); // neck
    if (t < 0.6) return G;
    return Math.max(1, G * Math.pow((1 - t) / 0.4, 0.8)); // the tail
  }

  function geometry() {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const small = W < 750;
    G = Math.round(small ? clamp(W * 0.085, 26, 40) : clamp(Math.min(W, H * 1.6) * 0.055, 34, 84));
    L = Math.round(H * (small ? 1.3 : 1.45));
    A = small ? clamp(W * 0.07, 16, 34) : clamp(W * 0.045, 36, 80);
    LAMBDA = clamp(L / 2.4, 300, 720);
    headSize = G * 2.4;
    headY = headAt();
    CW = Math.ceil(2 * (A + headSize * 0.62) + 16);
    canvas.style.width = CW + 'px';
    canvas.style.height = H + 'px';
    canvas.style.marginLeft = -(CW / 2) + 'px';
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(H * dpr);
  }

  // the straight body: skin along x (head at x = 0), girth across y, shaded and cut to shape
  function bake() {
    strip.width = Math.ceil(L * dpr);
    strip.height = Math.ceil(G * dpr);
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.globalCompositeOperation = 'source-over';
    sctx.clearRect(0, 0, L, G);
    if (ready(skin.strip)) {
      // the skin photo, scaled to the girth and tiled along the body; every other tile is
      // mirrored so the joins meet pattern to pattern
      const im = skin.strip;
      const tw = im.naturalWidth * (G / im.naturalHeight);
      for (let x = 0, i = 0; x < L; x += tw, i++) {
        if (i % 2) {
          sctx.save();
          sctx.translate(x + tw, 0); sctx.scale(-1, 1);
          sctx.drawImage(im, 0, 0, tw, G);
          sctx.restore();
        } else {
          sctx.drawImage(im, x, 0, tw, G);
        }
      }
    } else {
      // painted fallback: a ground colour and irregular saddles down the back
      sctx.fillStyle = css('--dp-python-body', '#d6cfc3');
      sctx.fillRect(0, 0, L, G);
      sctx.fillStyle = css('--dp-python-mark', '#c3b8a6');
      for (let x = G * 0.6, i = 0; x < L; x += G * 1.25, i++) {
        sctx.beginPath();
        sctx.ellipse(x, G / 2 + (i % 2 ? 0.12 : -0.12) * G, G * 0.42, G * 0.34, 0, 0, Math.PI * 2);
        sctx.fill();
      }
    }
    // roundness: the body turns away from the light at both edges, a soft light along the back
    sctx.globalCompositeOperation = 'source-atop';
    const g = sctx.createLinearGradient(0, 0, 0, G);
    g.addColorStop(0, 'rgba(0,0,0,.62)');
    g.addColorStop(0.2, 'rgba(0,0,0,.16)');
    g.addColorStop(0.36, 'rgba(255,255,255,.07)');
    g.addColorStop(0.5, 'rgba(0,0,0,0)');
    g.addColorStop(0.8, 'rgba(0,0,0,.16)');
    g.addColorStop(1, 'rgba(0,0,0,.66)');
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, L, G);
    // the silhouette: neck, full body, a tapering tail
    sctx.globalCompositeOperation = 'destination-in';
    sctx.beginPath();
    sctx.moveTo(0, (G - widthAt(0)) / 2);
    for (let d = 2; d <= L; d += 2) sctx.lineTo(d, (G - widthAt(d)) / 2);
    for (let d = L; d >= 0; d -= 2) sctx.lineTo(d, (G + widthAt(d)) / 2);
    sctx.closePath();
    sctx.fillStyle = '#000';
    sctx.fill();
    sctx.globalCompositeOperation = 'source-over';
    baked = true;
  }

  function drawFallbackHead(x, y, ang) {
    const hw = G * 0.62; const hl = G * 1.05;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(-hl * 0.35, -hw * 0.5);
    ctx.quadraticCurveTo(hl * 0.55, -hw * 0.62, hl * 0.78, 0);
    ctx.quadraticCurveTo(hl * 0.55, hw * 0.62, -hl * 0.35, hw * 0.5);
    ctx.closePath();
    ctx.fillStyle = css('--dp-python-body', '#d6cfc3'); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.beginPath(); ctx.arc(hl * 0.42, -hw * 0.26, Math.max(1, G * 0.05), 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(hl * 0.42, hw * 0.26, Math.max(1, G * 0.05), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function draw() {
    if (!baked) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // walk from the head up the body; each step lays one slice of the baked strip
    let x0 = trackX(pos); let y0 = headY; let u = 0;
    const hx = x0; const hy = y0;
    let headAng = Math.PI / 2;
    for (let i = 1; u < L; i++) {
      const y1 = headY - i * STEP;
      const x1 = trackX(pos - i * STEP);
      const dx = x1 - x0; const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      const seg = Math.min(len, L - u);
      if (i === 1) headAng = Math.atan2(-dy, -dx); // the head points back along the first slice
      if (y1 < H + G && y0 > -G) {
        const c = dx / len; const s = dy / len;
        const w = Math.min(seg + OVERLAP, L - u);
        ctx.setTransform(c * dpr, s * dpr, -s * dpr, c * dpr, x0 * dpr, y0 * dpr);
        ctx.drawImage(strip, u * dpr, 0, Math.max(1, w * dpr), strip.height, 0, -G / 2, w, G);
      }
      u += seg; x0 = x1; y0 = y1;
      if (y0 < -G * 2) break; // the rest of the tail is above the screen
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ready(skin.head)) {
      // the head photo faces right with its neck at the left edge; it overlaps the neck
      ctx.translate(hx, hy); ctx.rotate(headAng);
      ctx.drawImage(skin.head, -headSize * 0.34, -headSize / 2, headSize, headSize);
    } else {
      drawFallbackHead(hx, hy, headAng);
    }
  }

  function scrollTarget() {
    if (qaAt === qaAt) return qaAt;
    return reduced() ? 0 : window.scrollY;
  }

  function frame(t) {
    raf = 0;
    const dt = Math.min(64, t - (lastT || t)); lastT = t;
    target = scrollTarget();
    // glide after the scroll: quick enough to follow, slow enough to look alive
    pos += (target - pos) * (1 - Math.exp(-dt / 120));
    if (Math.abs(target - pos) < 0.3) pos = target;
    draw();
    if (pos !== target) raf = requestAnimationFrame(frame);
    else lastT = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  function resize() {
    geometry();
    bake();
    pos = target = scrollTarget();
    draw();
  }

  function start() {
    document.body.prepend(canvas);
    if (params.has('dp_snake_top')) canvas.style.zIndex = '60'; // QA only
    resize();
    window.addEventListener('scroll', () => { if (!reduced()) kick(); }, { passive: true });
    let rt = 0; let lastW = window.innerWidth;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        // phones resize the viewport when the address bar slides; only the height changes, so
        // keep the baked body and follow the new height
        if (window.innerWidth === lastW && Math.abs(window.innerHeight - H) < 140) {
          H = window.innerHeight;
          headY = headAt();
          canvas.style.height = H + 'px';
          canvas.height = Math.round(H * dpr);
          draw();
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
