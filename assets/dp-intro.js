/* dp-intro.js: the neon banner at the top of the home page (sections/dp-home-intro.liquid).
   1. Far leaves: a frame of leaves on the wall behind the sign, from the garden's leaf photos
      (window.DonPitonGarden.leaves, night or day), dimmed in the CSS and drifting slower than the
      page, so they read as further away than the near leaves dp-garden.js lays in front.
   2. As the page scrolls over it, the sign sinks a little and fades out. While the dark wall is under
      the header bar, the bar lets it show (html[data-dp-over-intro]).
   Reduced motion: nothing drifts or sinks, only the fade. */
(() => {
  const root = document.querySelector('[data-dp-intro]');
  if (!root) return;
  const sign = root.querySelector('[data-dp-intro-sign]');
  const far = root.querySelector('[data-dp-intro-leaves]');
  const html = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const FADE = 40; // px: the foot of the wall that fades into the garden (--dp-intro-fade in dp-intro.css)
  let h = 0; let bar = 60; let raf = 0; let over = null; let builtW = 0;

  /* ---------- 1. far leaves ---------- */
  const LEAVES = (window.DonPitonGarden && window.DonPitonGarden.leaves) || null;
  // where the stalk is in each photo (degrees, 0 = right, 90 = down), as in dp-garden.js
  const BASE = { 'mon-a': -40, plant: 90, 'mon-b': -90, broad: -100, 'mon-c': -110, long: 175 };
  // [kind, middle from its side's edge (share of the banner's width), middle from the top (share of
  //  its height), width (share of its height), tilt of the stalk (deg), depth]
  const WIDE = {
    left: [['mon-b', 0.015, 0.22, 1.05, -22, 'far'], ['plant', 0.07, 0.8, 1, 18, 'far'], ['long', 0.13, 0.36, 0.78, 8, 'mid'],
      ['mon-c', 0.19, 0.74, 0.66, -14, 'far'], ['broad', 0.245, 0.3, 0.55, 26, 'mid'], ['mon-a', 0.29, 0.82, 0.5, -8, 'far']],
    right: [['mon-a', 0.02, 0.3, 1.1, 20, 'far'], ['long', 0.08, 0.82, 0.86, -18, 'mid'], ['broad', 0.14, 0.22, 0.62, -10, 'far'],
      ['mon-b', 0.2, 0.7, 0.7, 14, 'far'], ['plant', 0.25, 0.36, 0.56, -24, 'mid'], ['mon-c', 0.3, 0.8, 0.48, 6, 'far']]
  };
  const NARROW = {
    left: [['mon-b', -0.04, 0.25, 0.85, -20, 'far'], ['plant', 0, 0.82, 0.8, 16, 'far'], ['broad', 0.07, 0.52, 0.5, 24, 'mid']],
    right: [['mon-a', -0.03, 0.32, 0.9, 18, 'far'], ['long', 0.02, 0.84, 0.7, -16, 'mid'], ['mon-c', 0.08, 0.2, 0.5, -8, 'far']]
  };
  const mode = () => (html.getAttribute('data-dp-mode') === 'day' ? 'day' : 'night');
  function src(kind, w) {
    const k = LEAVES[kind];
    const set = k[mode()] || k.night;
    return w > 300 ? set.l : set.s || set.l;
  }
  function buildFar() {
    if (!far || !LEAVES) return;
    const W = root.offsetWidth; const H = root.offsetHeight;
    if (Math.abs(W - builtW) < 40 && far.childElementCount) return; // only when the width really changed
    builtW = W;
    const phone = window.innerWidth < 750;
    far.textContent = '';
    const plan = phone ? NARROW : WIDE;
    ['left', 'right'].forEach((sideName) => {
      const side = sideName === 'right' ? 1 : -1;
      plan[sideName].forEach(([kind, fx, fy, fw, tilt, depth]) => {
        if (!LEAVES[kind]) return;
        const dims = LEAVES[kind].dims || [1, 1];
        const w = H * fw;
        const lh = (w * dims[1]) / dims[0];
        const cx = side > 0 ? W * (1 - fx) : W * fx;
        const el = document.createElement('span');
        el.className = 'dp-intro__leaf' + (depth === 'mid' ? ' dp-intro__leaf--mid' : '');
        el.style.width = w.toFixed(0) + 'px';
        el.style.height = lh.toFixed(0) + 'px';
        el.style.left = ((cx - w / 2) / W * 100).toFixed(2) + '%';
        el.style.top = ((H * fy - lh / 2) / H * 100).toFixed(2) + '%';
        // the stalk points out past its edge, so the leaf reaches in toward the sign
        el.style.transform = 'rotate(' + ((side > 0 ? 0 : 180) - BASE[kind] + tilt) + 'deg)';
        const img = document.createElement('img');
        img.alt = '';
        img.decoding = 'async';
        img.draggable = false;
        img.dataset.kind = kind;
        img.dataset.w = String(Math.round(w));
        img.src = src(kind, w);
        img.style.animationDelay = (-((fx * 31 + fy * 17) % 9)).toFixed(1) + 's';
        el.appendChild(img);
        far.appendChild(el);
      });
    });
  }
  window.addEventListener('dp:mode', () => {
    if (!far || !LEAVES) return;
    far.querySelectorAll('img[data-kind]').forEach((img) => { img.src = src(img.dataset.kind, Number(img.dataset.w)); });
  });

  /* ---------- 2. the sign as the page scrolls ---------- */
  function measure() {
    h = root.offsetHeight || window.innerHeight;
    const b = document.querySelector('.dp-header__bar');
    bar = b ? b.getBoundingClientRect().bottom : 60;
  }
  function update() {
    raf = 0;
    const y = Math.max(0, window.scrollY);
    // 0 at the top, 1 once a little over half the banner has gone by
    const p = Math.min(1, y / (h * 0.58));
    const still = reduced.matches;
    if (sign) {
      const sink = still ? 0 : y * 0.3; // it moves slower than the page: further away, sinking behind it
      sign.style.transform = sink ? 'translate3d(0,' + sink.toFixed(1) + 'px,0) scale(' + (1 - p * 0.05).toFixed(3) + ')' : '';
      sign.style.opacity = Math.max(0, 1 - p).toFixed(3);
    }
    // the far leaves drift slower still than the page goes by
    if (far) far.style.transform = still || !y ? '' : 'translate3d(0,' + (Math.min(y, h) * 0.22).toFixed(1) + 'px,0)';
    // clear only while the dark part of the wall is under the bar
    const now = y < h - FADE - bar;
    if (now !== over) { over = now; html.toggleAttribute('data-dp-over-intro', now); }
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(update); };

  measure();
  buildFar();
  update();
  window.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('resize', () => { measure(); buildFar(); kick(); });
  if (reduced.addEventListener) reduced.addEventListener('change', kick);
  // back from the browser's page cache: the scroll may have changed
  window.addEventListener('pageshow', (e) => { if (e.persisted) { measure(); update(); } });
})();
