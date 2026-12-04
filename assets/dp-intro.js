/* dp-intro.js: the neon sign on the first screen of the home page (sections/dp-home-intro.liquid).
   As the page scrolls over it, the sign sinks a little and fades out, so the page seems to slide up
   over it. While the sign is on screen the header bar lets it show (html[data-dp-over-intro]).
   Reduced motion: no sinking, only the fade. */
(() => {
  const root = document.querySelector('[data-dp-intro]');
  if (!root) return;
  const sign = root.querySelector('[data-dp-intro-sign]');
  const html = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const FADE = 0.16; // the foot of the wall that fades into the garden, in screen heights (dp-intro.css)
  let h = 0; let bar = 60; let raf = 0; let over = null;

  function measure() {
    h = root.offsetHeight || window.innerHeight;
    const b = document.querySelector('.dp-header__bar');
    bar = b ? b.getBoundingClientRect().bottom : 60;
  }
  function update() {
    raf = 0;
    const y = Math.max(0, window.scrollY);
    // 0 at the top, 1 once a little over half the sign's screen has gone by
    const p = Math.min(1, y / (h * 0.58));
    if (sign) {
      const sink = reduced.matches ? 0 : y * 0.3; // it moves slower than the page: further away, sinking behind it
      sign.style.transform = sink ? 'translate3d(0,' + sink.toFixed(1) + 'px,0) scale(' + (1 - p * 0.05).toFixed(3) + ')' : '';
      sign.style.opacity = Math.max(0, 1 - p).toFixed(3);
    }
    root.style.setProperty('--dp-intro-p', p.toFixed(3));
    // clear only while the dark part of the wall is under the bar (its foot fades: FADE, as in the CSS)
    const now = y < h - window.innerHeight * FADE - bar;
    if (now !== over) { over = now; html.toggleAttribute('data-dp-over-intro', now); }
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(update); };

  measure();
  update();
  window.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('resize', () => { measure(); kick(); });
  if (reduced.addEventListener) reduced.addEventListener('change', kick);
  // back from the browser's page cache: the scroll may have changed
  window.addEventListener('pageshow', (e) => { if (e.persisted) { measure(); update(); } });
})();
