/* ==========================================================================
   don piton — the garden (Stone finish)
   1. Night or day. The visitor's choice is kept in localStorage ('dp-mode'); the small script at
      the top of <body> (layout/theme.liquid) applies it before anything paints, so a page never
      flashes the other mode. Day turns the page light (body[data-dp-scheme="light"], the Stone
      tokens) over the garden in daylight; night is the dark site over the garden at night. Pages
      that are always light (the Runway) keep their look and show no switch.
   2. Depth. The garden photo drifts slower than the page, and a few pixels against the pointer on
      a desktop. Leaves cut from the same photos lie in front of the page, larger than life: they
      move faster than the page, throw a soft shadow on it, sway a little and never take a click.
      Reduced motion: no drift, no sway; the leaves scroll with the page.
   ========================================================================== */
(() => {
  'use strict';
  const root = document.documentElement;
  if (!root.classList.contains('dp-stone')) return;
  const body = document.body;
  const fixed = root.hasAttribute('data-dp-mode-fixed');
  const reduced = () => !!(window.DonPiton ? window.DonPiton.reducedMotion : matchMedia('(prefers-reduced-motion: reduce)').matches);
  const garden = window.DonPitonGarden || {};
  const mode = () => (root.getAttribute('data-dp-mode') === 'day' ? 'day' : 'night');
  const small = () => window.innerWidth < 750 || (window.innerWidth <= 1100 && window.innerHeight > window.innerWidth);

  /* ---------------- 1. night / day ---------------- */
  const meta = document.querySelector('meta[name="theme-color"]');
  function paintControls() {
    const m = mode();
    document.querySelectorAll('[data-dp-mode-set]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-dp-mode-set') === m));
    });
    document.querySelectorAll('[data-dp-mode-flip]').forEach((b) => {
      const label = b.getAttribute(m === 'day' ? 'data-to-night' : 'data-to-day');
      if (label) b.setAttribute('aria-label', label);
    });
  }
  function apply(m) {
    root.setAttribute('data-dp-mode', m);
    body.setAttribute('data-dp-scheme', m === 'day' ? 'light' : 'dark');
    if (meta) meta.setAttribute('content', m === 'day' ? '#e8e4dd' : '#050505');
    try { localStorage.setItem('dp-mode', m); } catch (e) { /* private mode: the choice lasts for this page */ }
    paintControls();
    leafImages();
    window.dispatchEvent(new CustomEvent('dp:mode', { detail: { mode: m } }));
  }
  // the other mode's garden is fetched first, so the change is one smooth cross-fade
  function preload(m) {
    const set = garden[m] || {};
    const src = small() ? set.m || set.d : set.d;
    if (!src) return Promise.resolve();
    const im = new Image();
    im.src = src;
    const wait = im.decode ? im.decode().catch(() => {}) : new Promise((r) => { im.onload = im.onerror = r; });
    return Promise.race([wait, new Promise((r) => setTimeout(r, 1800))]);
  }
  let switching = false;
  function setMode(m) {
    if (fixed || switching || m === mode()) return;
    switching = true;
    preload(m).then(() => {
      if (document.startViewTransition && !reduced()) {
        // a plain cross-fade (the page-to-page transition slides; this one only changes the light)
        root.classList.add('dp-mode-switch');
        const t = document.startViewTransition(() => apply(m));
        t.finished.finally(() => { root.classList.remove('dp-mode-switch'); switching = false; });
      } else {
        apply(m);
        switching = false;
      }
    });
  }
  if (!fixed) {
    document.querySelectorAll('.dp-mode[data-dp-mode]').forEach((el) => { el.hidden = false; });
    document.addEventListener('click', (e) => {
      const set = e.target.closest && e.target.closest('[data-dp-mode-set]');
      if (set) { setMode(set.getAttribute('data-dp-mode-set')); return; }
      const flip = e.target.closest && e.target.closest('[data-dp-mode-flip]');
      if (flip) setMode(mode() === 'day' ? 'night' : 'day');
    });
    paintControls();
  }

  /* ---------------- 2. depth ---------------- */
  const layer = document.querySelector('.dp-garden__img');
  const box = document.querySelector('.dp-leaves');
  const LEAVES = garden.leaves || null;
  // where the stalk is in each photo (degrees, 0 = right, 90 = down), its share of the size, and
  // how large it is drawn relative to the largest
  const KINDS = {
    'mon-a': { base: -40, size: 1 },
    plant: { base: 90, size: 1.1 },
    'mon-b': { base: -90, size: 1 },
    broad: { base: -100, size: 0.62 },
    'mon-c': { base: -110, size: 0.78 },
    long: { base: 175, size: 0.7 }
  };
  const ORDER = ['mon-a', 'plant', 'mon-b', 'broad', 'mon-c', 'long'];
  let leaves = [];
  let W = 0; let H = 0; let docH = 0; let layerH = 0;
  let px = 0; let py = 0; let tx = 0; let ty = 0; // pointer, eased toward its target
  let raf = 0;

  function leafSrc(kind) {
    const k = LEAVES && LEAVES[kind];
    if (!k) return '';
    const set = k[mode()] || k.night;
    return small() ? set.s || set.l : set.l;
  }
  function leafImages() {
    leaves.forEach((l) => { if (l.img.getAttribute('src')) l.img.src = leafSrc(l.kind); });
  }

  function measure() {
    W = window.innerWidth; H = window.innerHeight;
    docH = Math.max(document.documentElement.scrollHeight, H);
    layerH = layer ? layer.offsetHeight : 0;
  }
  // one leaf in front of the page every screen or so, on alternating sides
  function placeLeaves() {
    measure();
    if (!box || !LEAVES || fixed || body.classList.contains('template-cart')) return;
    box.textContent = '';
    leaves = [];
    const phone = small();
    const big = phone ? Math.min(W * 0.36, 170) : Math.min(Math.max(W * 0.2, 240), 400);
    // on the home page the neon sign's screen comes first: one leaf over its top right corner
    const intro = document.querySelector('[data-dp-intro]');
    const top = intro ? intro.offsetHeight : 0;
    const marks = []; // [where on the page, side: 1 right, -1 left]
    if (top) marks.push([H * 0.24, 1]);
    // then one in the hero's free corner (top right), clear of its headlines
    marks.push([top + H * 0.28, 1], [top + H * 1.12, -1]);
    let next = 1;
    for (let y = top + H * (phone ? 2.07 : 2.2); y < docH - H * 0.15; y += H * (phone ? 0.95 : 1.08)) { marks.push([y, next]); next = -next; }
    marks.forEach(([y, side], i) => {
      const kind = ORDER[i % ORDER.length];
      const k = KINDS[kind];
      const w = big * k.size * (phone && side < 0 ? 0.85 : 1); // on phones the left ones are a little smaller
      const dims = LEAVES[kind].dims || [1, 1];
      const h = (w * dims[1]) / dims[0];
      const jitter = ((i * 37) % 23) - 11;
      const rot = (side > 0 ? 0 : 180) - k.base + jitter;
      // its middle sits on the edge or just past it: the stalk is off screen and the leaf reaches in,
      // less far on the left, where the type starts (on phones only its tip, over the margin)
      const inset = side > 0 ? (phone ? -0.02 : 0.08) : (phone ? -0.28 : -0.06);
      const x = side > 0 ? W - w * inset : w * inset;
      const el = document.createElement('div');
      el.className = 'dp-leaf';
      el.style.width = w + 'px';
      el.style.height = h + 'px';
      const turn = document.createElement('div');
      turn.className = 'dp-leaf__turn';
      turn.style.transform = 'rotate(' + rot + 'deg)';
      const img = document.createElement('img');
      img.className = 'dp-leaf__img';
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      // it sways from its stalk
      const a = (k.base * Math.PI) / 180;
      img.style.transformOrigin = (50 + Math.cos(a) * 42) + '% ' + (50 + Math.sin(a) * 42) + '%';
      img.style.animationDelay = (-(i * 1.7) % 7) + 's';
      turn.appendChild(img);
      el.appendChild(turn);
      box.appendChild(el);
      leaves.push({ el, img, kind, y, x: x - w / 2, w, h, k: phone ? 1.22 : 1.3, shown: false });
    });
    update();
  }

  function update() {
    raf = 0;
    const sy = window.scrollY;
    const still = reduced();
    // the garden drifts a short way over the whole page: far away, so slowly
    if (layer) {
      const extra = Math.max(0, layerH - H);
      const p = docH > H ? Math.min(1, sy / (docH - H)) : 0;
      const gx = still ? 0 : -px * 10; const gy = still ? 0 : -extra * p - py * 8;
      layer.style.transform = 'translate3d(' + gx.toFixed(1) + 'px,' + gy.toFixed(1) + 'px,0)';
    }
    for (const l of leaves) {
      // nearer than the page, so faster than it; it lines up with its place on the page when that
      // place is in the middle of the screen
      const k = still ? 1 : l.k;
      const y = H / 2 + (l.y - sy - H / 2) * k - l.h / 2 + (still ? 0 : py * 12);
      const on = y > -l.h * 1.2 && y < H + l.h * 0.2;
      if (on && !l.img.getAttribute('src')) l.img.src = leafSrc(l.kind);
      if (on !== l.shown) { l.el.style.visibility = on ? 'visible' : 'hidden'; l.shown = on; }
      if (on) l.el.style.transform = 'translate3d(' + (l.x + (still ? 0 : px * 18)).toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    }
    // the pointer eases in, then everything rests
    if (Math.abs(tx - px) > 0.002 || Math.abs(ty - py) > 0.002) {
      px += (tx - px) * 0.08; py += (ty - py) * 0.08;
      raf = requestAnimationFrame(update);
    }
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(update); };

  function start() {
    placeLeaves();
    update();
    window.addEventListener('scroll', kick, { passive: true });
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      window.addEventListener('pointermove', (e) => {
        if (reduced()) return;
        tx = (e.clientX / W) * 2 - 1; ty = (e.clientY / H) * 2 - 1;
        kick();
      }, { passive: true });
    }
    // the page grows as photos load, and phones change height as the address bar slides
    let rt = 0; let lastW = W;
    const relayout = () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const h = document.documentElement.scrollHeight;
        if (window.innerWidth !== lastW || Math.abs(h - docH) > 40) { lastW = window.innerWidth; placeLeaves(); }
        else { measure(); kick(); }
      }, 200);
    };
    window.addEventListener('resize', relayout);
    if (window.ResizeObserver) new ResizeObserver(relayout).observe(body);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
