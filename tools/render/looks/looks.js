/* Preview-only look picker. Not part of the Shopify theme.
   The Atelier finish is built into the theme (Theme settings → Brand finish). The picker lets the
   founder compare it with an optional serif-headline proposal and with the original glass finish.
   The choice comes from ?look= in the address (atelier | atelier-serif | glass) or from the last
   choice saved in this browser. Older links (actual, signature, maison…) open the Atelier finish. */
(() => {
  'use strict';
  const KEY = 'dp-preview-look-v2';
  const LOOKS = {
    atelier: { label: 'Atelier', note: 'În temă: cupru, piele presată cu solzi, cusături.', cls: [], atelier: true },
    'atelier-serif': { label: 'Atelier + titluri serif', note: 'Propunere: titluri cu serif clasic, mai mari.', cls: ['pv-maison'], atelier: true },
    glass: { label: 'Original (sticlă)', note: 'Designul anterior, doar pentru comparație.', cls: [], atelier: false }
  };
  const ALL = ['pv-maison', 'pv-signature'];
  const html = document.documentElement;

  const fromUrl = () => { try { return new URLSearchParams(location.search).get('look'); } catch (e) { return null; } };
  const saved = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const save = (v) => { try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ } };

  function apply(name) {
    const look = LOOKS[name] ? name : 'atelier';
    ALL.forEach((c) => html.classList.remove(c));
    LOOKS[look].cls.forEach((c) => html.classList.add(c));
    html.classList.toggle('dp-atelier', LOOKS[look].atelier);
    return look;
  }

  let current = fromUrl();
  if (current && LOOKS[current]) save(current); else current = saved();
  current = apply(current);

  function build() {
    if (document.querySelector('.pv-looks')) return;
    const box = document.createElement('div');
    box.className = 'pv-looks';
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'pv-looks__tab';
    tab.textContent = 'Aspect';
    tab.setAttribute('aria-expanded', 'false');
    tab.setAttribute('aria-controls', 'pv-looks-panel');
    const panel = document.createElement('div');
    panel.className = 'pv-looks__panel';
    panel.id = 'pv-looks-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', 'Alege aspectul previzualizării');
    const title = document.createElement('p');
    title.className = 'pv-looks__title';
    title.textContent = 'Aspectul site-ului';
    panel.appendChild(title);
    Object.keys(LOOKS).forEach((key) => {
      const lab = document.createElement('label');
      lab.className = 'pv-looks__opt';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'pv-look';
      input.value = key;
      input.checked = key === current;
      input.addEventListener('change', () => {
        current = apply(key);
        save(current);
        try {
          const u = new URL(location.href);
          u.searchParams.set('look', current);
          history.replaceState(history.state, '', u);
        } catch (e) { /* ignore */ }
      });
      const name = document.createElement('span');
      name.textContent = LOOKS[key].label;
      const note = document.createElement('small');
      note.textContent = LOOKS[key].note;
      lab.append(input, name, note);
      panel.appendChild(lab);
    });
    const toggle = (open) => {
      panel.hidden = !open;
      tab.setAttribute('aria-expanded', String(open));
    };
    tab.addEventListener('click', () => toggle(panel.hidden));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { toggle(false); tab.focus(); } });
    document.addEventListener('click', (e) => { if (!panel.hidden && !box.contains(e.target)) toggle(false); });
    box.append(tab, panel);
    document.body.appendChild(box);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();

  /* Keep the chosen look when following links inside the preview. */
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || current === 'atelier' || a.target === '_blank') return;
    try {
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin) return;
      u.searchParams.set('look', current);
      a.href = u.toString();
    } catch (err) { /* ignore */ }
  }, true);
})();
