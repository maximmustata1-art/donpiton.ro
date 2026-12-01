/* Don Piton — static preview shim (GitHub Pages).
   Loaded synchronously from content_for_header, before the theme's deferred scripts.
   Stands in for the Shopify storefront back end:
     · localStorage cart answering /cart.js, /cart/add.js, /cart/change.js, /cart/update.js, /cart/clear.js
     · Section Rendering API: ?sections=dp-cart-drawer, ?section_id=… (cart page, collection/search filtering,
       product variant refresh), /recommendations/products
     · predictive search /search/suggest.json from a product index
     · POST forms are stopped with a toast (the withdrawal form still walks through its three steps)
     · the dismissible "preview" banner
   Nothing here is part of the theme. */
(() => {
  'use strict';
  const P = window.__DP_PREVIEW__ || {};
  const BASE = P.base || '/';
  const CART_KEY = 'dp-preview-cart-v1';
  const NOTE_KEY = 'dp-preview-cart-note';
  const origFetch = window.fetch.bind(window);
  let dataPromise = null;
  const data = () => dataPromise || (dataPromise = origFetch(P.data, { credentials: 'same-origin' }).then((r) => r.json()));

  /* ------------------------------------------------------------ helpers */
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
  const htmlResponse = (s, status = 200) => new Response(s, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  const rel = (pathname) => (pathname.startsWith(BASE) ? pathname.slice(BASE.length) : pathname.replace(/^\//, '')).replace(/\/+$/, '');
  const pageUrl = (r) => BASE + (r ? r.replace(/\/?$/, '/') : '');

  function delimit(cents, precision, thousands, decimal) {
    const neg = cents < 0;
    const fixed = (Math.abs(cents) / 100).toFixed(precision);
    const [whole, frac] = fixed.split('.');
    return (neg ? '-' : '') + whole.replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1' + thousands) + (frac ? decimal + frac : '');
  }
  function money(cents, fmt) {
    const c = Math.round(Number(cents) || 0);
    return String(fmt || '{{amount}}').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => ({
      amount: () => delimit(c, 2, ',', '.'),
      amount_no_decimals: () => delimit(c, 0, ',', '.'),
      amount_with_comma_separator: () => delimit(c, 2, '.', ','),
      amount_no_decimals_with_comma_separator: () => delimit(c, 0, '.', ','),
      amount_with_apostrophe_separator: () => delimit(c, 2, "'", '.'),
      amount_with_space_separator: () => delimit(c, 2, ' ', ','),
    }[k] || (() => delimit(c, 2, ',', '.')))());
  }
  function toast(msg) {
    const D = window.DonPiton;
    if (D && typeof D.toast === 'function') { D.toast(msg); return; }
    let el = document.getElementById('dp-toast');
    if (!el) { el = document.createElement('div'); el.id = 'dp-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg;
  }
  async function readBody(init, input) {
    let body = init && init.body;
    if (body == null && input && typeof input !== 'string' && input.clone) {
      try { body = await input.clone().text(); } catch (_) { body = null; }
    }
    if (body == null) return {};
    if (typeof body === 'string') {
      try { return JSON.parse(body); } catch (_) { return Object.fromEntries(new URLSearchParams(body)); }
    }
    if (body instanceof FormData || body instanceof URLSearchParams) {
      const o = {};
      for (const [k, v] of body.entries()) {
        const m = /^items\[(\d+)\]\[(\w+)\]$/.exec(k);
        if (m) { (o.items = o.items || [])[m[1]] = Object.assign((o.items || [])[m[1]] || {}, { [m[2]]: v }); }
        else o[k] = v;
      }
      return o;
    }
    return {};
  }

  /* ------------------------------------------------------------ cart store */
  const loadLines = () => { try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch (_) { return []; } };
  const saveLines = (l) => { try { localStorage.setItem(CART_KEY, JSON.stringify(l)); } catch (_) { /* private mode */ } };
  const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h.toString(16); };
  const keyFor = (id, props) => `${id}:${hash(JSON.stringify(props || {}))}`;

  function lineJSON(d, l) {
    const v = d.variants[String(l.id)];
    const img = v.image ? { url: v.image, alt: v.image_alt, width: 1200, height: 1500, aspect_ratio: 0.8 } : null;
    const opts = v.has_only_default_variant ? [] : v.option_names.map((n, i) => ({ name: n, value: v.options[i] }));
    return {
      id: v.id, properties: l.properties || {}, quantity: l.quantity, variant_id: v.id, key: l.key,
      title: v.has_only_default_variant ? v.product_title : `${v.product_title} - ${v.title}`,
      price: v.price, original_price: v.price, discounted_price: v.price, presentment_price: v.price / 100,
      line_price: v.price * l.quantity, original_line_price: v.price * l.quantity, final_price: v.price,
      final_line_price: v.price * l.quantity, total_discount: 0, discounts: [], line_level_discount_allocations: [],
      line_level_total_discount: 0, sku: v.sku, grams: 0, vendor: v.vendor, taxable: true, product_id: v.product_id,
      product_has_only_default_variant: v.has_only_default_variant, gift_card: false,
      url: v.url, featured_image: img, image: v.image, handle: v.handle, requires_shipping: true,
      product_type: v.type, product_title: v.product_title, product_description: '', variant_title: v.has_only_default_variant ? null : v.title,
      variant_options: v.options, options_with_values: opts, leather_type: v.leather,
    };
  }
  async function cartJSON() {
    const d = await data();
    const lines = loadLines().filter((l) => d.variants[String(l.id)]);
    const items = lines.map((l) => lineJSON(d, l));
    const total = items.reduce((s, i) => s + i.final_line_price, 0);
    return {
      token: 'preview', note: localStorage.getItem(NOTE_KEY) || '', attributes: {}, original_total_price: total, total_price: total,
      total_discount: 0, total_weight: 0, item_count: items.reduce((s, i) => s + i.quantity, 0), items,
      requires_shipping: items.length > 0, currency: 'RON', items_subtotal_price: total, cart_level_discount_applications: [],
    };
  }
  async function cartAdd(body) {
    const d = await data();
    let list = body.items;
    if (!list) list = [{ id: body.id, quantity: body.quantity, properties: body.properties }];
    const lines = loadLines();
    const added = [];
    for (const it of list) {
      if (!it) continue;
      const v = d.variants[String(it.id)];
      if (!v) return json({ status: 404, message: 'Cart Error', description: 'Varianta nu a fost găsită.' }, 404);
      if (!v.available) return json({ status: 422, message: 'Cart Error', description: `${v.product_title} este epuizat.` }, 422);
      const qty = Math.max(1, parseInt(it.quantity, 10) || 1);
      const key = keyFor(v.id, it.properties);
      const line = lines.find((l) => l.key === key);
      if (line) line.quantity += qty; else lines.push({ key, id: v.id, quantity: qty, properties: it.properties || {} });
      added.push(key);
    }
    saveLines(lines);
    const cart = await cartJSON();
    return json({ items: cart.items.filter((i) => added.includes(i.key)) });
  }
  async function cartChange(body) {
    const lines = loadLines();
    let idx = -1;
    if (body.line != null) idx = (parseInt(body.line, 10) || 0) - 1;
    else if (body.id != null) {
      const id = String(body.id);
      idx = lines.findIndex((l) => l.key === id);
      if (idx < 0) idx = lines.findIndex((l) => String(l.id) === id);
    }
    if (idx < 0 || idx >= lines.length) return json({ status: 400, message: 'Cart Error', description: 'Produsul nu este în coș.' }, 400);
    const q = Math.max(0, parseInt(body.quantity, 10) || 0);
    if (q === 0) lines.splice(idx, 1); else lines[idx].quantity = q;
    saveLines(lines);
    return json(await cartJSON());
  }
  async function cartUpdate(body) {
    const lines = loadLines();
    const up = body.updates || {};
    const pairs = Array.isArray(up) ? up.map((q, i) => [i, q]) : Object.entries(up);
    pairs.forEach(([k, q]) => {
      const i = Array.isArray(up) ? Number(k) : lines.findIndex((l) => l.key === k || String(l.id) === String(k));
      if (i > -1 && lines[i]) lines[i].quantity = Math.max(0, parseInt(q, 10) || 0);
    });
    saveLines(lines.filter((l) => l.quantity > 0));
    if (body.note != null) { try { localStorage.setItem(NOTE_KEY, String(body.note)); } catch (_) { /* ignore */ } }
    return json(await cartJSON());
  }

  /* ------------------------------------------------------------ cart sections (pre-rendered templates) */
  function fillTokens(s, vals, fmt) {
    return s
      .replace(/@@(money|money_wc|money_nc):(\w+)@@/g, (m, kind, name) => {
        const v = vals[name];
        if (v == null) return m;
        if (kind === 'money_wc') return esc(money(v, fmt.withCurrency));
        if (kind === 'money_nc') return esc(money(v, (fmt.money.match(/\{\{\s*\w+\s*\}\}/) || ['{{amount}}'])[0]));
        return esc(money(v, fmt.money));
      })
      .replace(/@@(\w+)@@/g, (m, name) => (vals[name] == null ? m : esc(vals[name])));
  }
  function smallestWith(root, token) {
    let best = null;
    root.querySelectorAll('*').forEach((el) => { if (el.textContent.includes(token)) best = el; });
    return best;
  }
  async function renderCartSection(which) {
    const d = await data();
    const cart = await cartJSON();
    const tpl = d.cart_templates[which];
    const fmt = { money: d.moneyFormat, withCurrency: d.moneyWithCurrencyFormat };
    if (!cart.item_count) return tpl.empty;
    const doc = new DOMParser().parseFromString(`<body>${tpl.filled}</body>`, 'text/html');
    const line = doc.querySelector('[data-line-key="@@key@@"]');
    if (!line) return tpl.empty;
    const parent = line.parentNode;
    const proto = line.outerHTML;
    const marker = doc.createComment('lines');
    parent.replaceChild(marker, line);
    cart.items.forEach((it) => {
      const t = doc.createElement('template');
      t.innerHTML = proto;
      const el = t.content.firstElementChild;
      const opt = smallestWith(el, '@@optname@@');
      if (opt) {
        if (!it.options_with_values.length) opt.remove();
        else opt.textContent = it.options_with_values.map((o) => `${o.name}: ${o.value}`).join(' · ');
      }
      const lea = smallestWith(el, '@@leather@@');
      if (lea && !it.leather_type) lea.remove();
      if (it.quantity <= 1) { const each = smallestWith(el, '@@money:price@@'); if (each) each.remove(); }
      if (!it.image) el.querySelectorAll('img[src="@@img@@"]').forEach((img) => { const s = doc.createElement('span'); s.innerHTML = d.cart_templates.placeholder; img.replaceWith(s.firstChild); });
      const vals = {
        key: it.key, url: it.url, url_remove: `${BASE}cart/change?id=${encodeURIComponent(it.key)}&quantity=0`, img: it.image || '',
        title: it.product_title, leather: it.leather_type || '', qty: it.quantity, line_price: it.final_line_price, price: it.final_price,
        variant_id: it.variant_id, product_id: it.product_id, handle: it.handle, sku: it.sku, variant_title: it.variant_title || '',
        type: it.product_type, optname: '', optvalue: '',
      };
      marker.parentNode.insertBefore(doc.createRange().createContextualFragment(fillTokens(el.outerHTML, vals, fmt)), marker);
    });
    marker.remove();
    return fillTokens(doc.body.innerHTML, { count: cart.item_count, total: cart.total_price, qty: cart.item_count }, fmt);
  }

  /* ------------------------------------------------------------ predictive search */
  const fold = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  const matches = (text, q) => fold(q).split(/\s+/).filter(Boolean).every((t) => fold(text).includes(t));
  async function suggest(u) {
    const d = await data();
    const q = (u.searchParams.get('q') || '').trim();
    const types = (u.searchParams.get('resources[type]') || 'product,collection,page,article').split(',');
    const limit = parseInt(u.searchParams.get('resources[limit]'), 10) || 4;
    const res = { products: [], collections: [], pages: [], articles: [], queries: [] };
    if (q) {
      if (types.includes('product')) {
        res.products = d.products.filter((p) => matches(p.search, q))
          .sort((a, b) => Number(b.available) - Number(a.available))
          .slice(0, limit)
          .map((p) => ({
            id: p.id, title: p.title, handle: p.handle, url: p.url, price: (p.price / 100).toFixed(2),
            price_min: (p.price / 100).toFixed(2), price_max: (p.price_max / 100).toFixed(2), available: p.available,
            vendor: p.vendor, type: p.type, body: p.description, image: p.image,
            featured_image: p.image ? { url: p.image, alt: p.image_alt, width: 1200, height: 1500, aspect_ratio: 0.8 } : null,
          }));
      }
      if (types.includes('collection')) {
        res.collections = Object.entries(d.collections).filter(([h, c]) => d.listed_collections.includes(h) && matches(c.title.toLowerCase(), q))
          .slice(0, limit).map(([h, c]) => ({ title: c.title, handle: h, url: c.url, body: '' }));
      }
      if (types.includes('page')) res.pages = d.pages.filter((p) => matches(p.title.toLowerCase(), q)).slice(0, limit).map((p) => ({ title: p.title, url: p.url, handle: p.handle, body: '' }));
      if (types.includes('article')) res.articles = d.articles.filter((a) => matches(a.search, q)).slice(0, limit).map((a) => ({ title: a.title, url: a.url, body: '' }));
    }
    return json({ resources: { results: res } });
  }

  /* ------------------------------------------------------------ collection / search filtering (client side) */
  const SORTS = {
    'title-ascending': (a, b) => a.title.localeCompare(b.title, 'ro'),
    'title-descending': (a, b) => b.title.localeCompare(a.title, 'ro'),
    'price-ascending': (a, b) => a.price - b.price,
    'price-descending': (a, b) => b.price - a.price,
    'created-ascending': (a, b) => a.created_at.localeCompare(b.created_at),
    'created-descending': (a, b) => b.created_at.localeCompare(a.created_at),
  };
  function pluralRo(n) {
    if (n === 1) return 'one';
    if (n === 0 || (n % 100 >= 1 && n % 100 <= 19)) return 'few';
    return 'other';
  }
  function transformListing(doc, u, page, d) {
    const root = doc.querySelector('[data-dp-collection]');
    if (!root) return false;
    const body = root.querySelector('[data-dp-col-body]');
    const params = u.searchParams;
    const isSearch = page.type === 'search';
    const terms = isSearch ? (params.get('q') || '').trim() : '';
    let base;
    if (isSearch) base = terms ? d.products.filter((p) => matches(p.search, terms)) : [];
    else {
      const c = d.collections[page.collection];
      if (!c) return false;
      base = c.products.map((h) => d.products.find((p) => p.handle === h)).filter(Boolean);
    }
    const avail = params.getAll('filter.v.availability');
    const colours = params.getAll('filter.v.option.culoare');
    const gte = params.get('filter.v.price.gte');
    const lte = params.get('filter.v.price.lte');
    const sort = params.get('sort_by');
    let list = base.filter((p) => {
      if (avail.length && !avail.includes(p.available ? '1' : '0')) return false;
      if (colours.length && !p.colours.some((c) => colours.includes(c))) return false;
      if (gte !== null && gte !== '' && p.price_max < Number(gte) * 100) return false;
      if (lte !== null && lte !== '' && p.price > Number(lte) * 100) return false;
      return true;
    });
    if (sort && SORTS[sort]) list = list.slice().sort(SORTS[sort]);
    const S = d.strings;
    // text results (journal) on search
    const texts = [];
    if (isSearch) {
      d.articles.filter((a) => terms && matches(a.search, terms)).forEach((a) => {
        const li = Array.from(doc.querySelectorAll('li.dp-grid__item--text')).find((x) => (x.querySelector('a') || {}).getAttribute && x.querySelector('a').getAttribute('href').replace(/\/$/, '') === a.url.replace(/\/$/, ''));
        if (li) texts.push(li.outerHTML);
      });
    }
    const total = list.length + texts.length;
    if (isSearch && total === 0 && !avail.length && !colours.length && !gte && !lte) {
      body.innerHTML = d.search_zero_body.split('@@terms@@').join(esc(terms));
    } else {
      let grid = body.querySelector('[data-dp-grid]');
      if (!grid) {
        const empty = body.querySelector('.dp-empty');
        grid = doc.createElement('ul'); grid.className = 'dp-grid'; grid.setAttribute('data-dp-grid', ''); grid.setAttribute('role', 'list');
        if (empty) empty.replaceWith(grid); else body.appendChild(grid);
      }
      if (total === 0) {
        const empty = doc.createElement('div');
        empty.className = 'dp-empty';
        empty.innerHTML = `<p class="dp-empty__mark" aria-hidden="true">∅</p><h2 class="dp-empty__title">${S.empty_title}</h2><p class="dp-empty__body">${S.empty_body}</p><a class="dp-btn" href="${esc(u.pathname)}${isSearch ? '?q=' + encodeURIComponent(terms) : ''}" data-dp-filter-link>${S.clear_all}</a>`;
        grid.replaceWith(empty);
      } else {
        grid.innerHTML = list.map((p, i) => `<li class="dp-grid__item" style="--dp-i: ${i % 12}">${d.cards[p.handle]}</li>`).join('') + texts.join('');
      }
    }
    const countText = isSearch
      ? (total === 0 ? S.search_results_zero : (S.search_results_for[pluralRo(total)] || S.search_results_for.other)).replace('[[count]]', total).replace('[[terms]]', esc(terms))
      : S.products_count[pluralRo(total)].replace('[[count]]', total);
    root.querySelectorAll('[data-dp-count]').forEach((el) => { el.innerHTML = countText; });
    root.querySelectorAll('[data-dp-live]').forEach((el) => { el.innerHTML = isSearch ? String(total) : countText; });
    // the theme renders the text to announce on the results body (as Shopify would in the section response)
    root.querySelectorAll('[data-dp-col-body]').forEach((el) => { el.setAttribute('data-dp-live-text', countText.replace(/<[^>]*>/g, '')); });
    if (isSearch) {
      root.querySelectorAll('input[name="q"]').forEach((i) => { i.value = terms; i.setAttribute('value', terms); });
      doc.querySelectorAll('input[name="q"][type="search"]').forEach((i) => i.setAttribute('value', terms));
    }
    // filter sheet state, badge, chips
    const form = root.querySelector('[data-dp-filter-form]');
    let active = 0;
    const chips = [];
    const chipUrl = (name, value) => { const q = new URLSearchParams(params); const all = q.getAll(name).filter((x) => x !== value); q.delete(name); all.forEach((x) => q.append(name, x)); return u.pathname + (q.toString() ? '?' + q : ''); };
    if (form) {
      form.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        const on = params.getAll(cb.name).includes(cb.value);
        cb.checked = on; if (on) cb.setAttribute('checked', ''); else cb.removeAttribute('checked');
        if (on) { active++; chips.push([cb.closest('label') ? cb.closest('label').querySelector('.dp-check__label').textContent : cb.value, chipUrl(cb.name, cb.value)]); }
      });
      ['filter.v.price.gte', 'filter.v.price.lte'].forEach((n) => { const i = form.querySelector(`input[name="${n}"]`); if (i) i.setAttribute('value', params.get(n) || ''); });
      if ((gte && gte !== '') || (lte && lte !== '')) {
        active++;
        const q = new URLSearchParams(params); q.delete('filter.v.price.gte'); q.delete('filter.v.price.lte');
        chips.push([`Preț: ${gte || 0} – ${lte || '∞'} lei`, u.pathname + (q.toString() ? '?' + q : '')]);
      }
    }
    const btn = root.querySelector('[data-dp-fsheet-open]');
    if (btn) {
      let badge = btn.querySelector('.dp-tools__badge');
      if (active) { if (!badge) { badge = doc.createElement('span'); badge.className = 'dp-tools__badge'; badge.setAttribute('aria-hidden', 'true'); btn.appendChild(badge); } badge.textContent = active; }
      else if (badge) badge.remove();
    }
    const tools = root.querySelector('[data-dp-tools]');
    if (tools) {
      const old = tools.querySelector('.dp-chips'); if (old) old.remove();
      if (chips.length) {
        const ul = doc.createElement('ul'); ul.className = 'dp-chips'; ul.setAttribute('aria-label', 'Filtre active');
        const clear = u.pathname + (isSearch ? '?q=' + encodeURIComponent(terms) + '&options%5Bprefix%5D=last' : '');
        ul.innerHTML = chips.map(([label, href]) => `<li><a class="dp-chip" href="${esc(href)}" data-dp-filter-link><span>${esc(label)}</span><span aria-hidden="true">×</span><span class="dp-sr">${esc(S.remove_filter.replace('[[label]]', label))}</span></a></li>`).join('')
          + `<li><a class="dp-chip dp-chip--clear" href="${esc(clear)}" data-dp-filter-link>${S.clear_all}</a></li>`;
        tools.appendChild(ul);
      }
    }
    const sel = root.querySelector('[data-dp-sort]');
    if (sel && sort) { sel.value = sort; sel.querySelectorAll('option').forEach((o) => { if (o.value === sort) o.setAttribute('selected', ''); else o.removeAttribute('selected'); }); }
    return true;
  }

  /* ------------------------------------------------------------ fetch */
  window.fetch = async function previewFetch(input, init) {
    let u;
    try { u = new URL(typeof input === 'string' ? input : input.url, location.href); } catch (_) { return origFetch(input, init); }
    if (u.origin !== location.origin || !u.pathname.startsWith(BASE) || u.pathname.startsWith(BASE + 'preview/') || u.pathname.startsWith(BASE + 'assets/')) {
      return origFetch(input, init);
    }
    const method = String((init && init.method) || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
    const r = rel(u.pathname);
    try {
      if (r === 'cart.js' || r === 'cart.json') return json(await cartJSON());
      if (r === 'cart/add.js' || r === 'cart/add') return cartAdd(await readBody(init, input));
      if (r === 'cart/change.js' || r === 'cart/change') return cartChange(await readBody(init, input));
      if (r === 'cart/update.js' || r === 'cart/update') return cartUpdate(await readBody(init, input));
      if (r === 'cart/clear.js' || r === 'cart/clear') { saveLines([]); return json(await cartJSON()); }
      if (r === 'search/suggest.json' || r === 'search/suggest') return suggest(u);
      if (r === 'recommendations/products' || r === 'recommendations/products.json') {
        const id = u.searchParams.get('product_id');
        return origFetch(`${BASE}preview/recommendations/${encodeURIComponent(id)}.html`);
      }
      if (u.searchParams.has('sections')) {
        const out = {};
        for (const name of u.searchParams.get('sections').split(',')) {
          out[name] = name === 'dp-cart-drawer' ? await renderCartSection('drawer') : null;
        }
        return json(out);
      }
      if (u.searchParams.has('section_id')) {
        if (r === 'cart') return htmlResponse(await renderCartSection('main'));
        const res = await origFetch(pageUrl(r), { credentials: 'same-origin' });
        const text = await res.text();
        const page = pageInfo(r);
        if (page && (page.type === 'collection' || page.type === 'search')) {
          const d = await data();
          const doc = new DOMParser().parseFromString(text, 'text/html');
          if (transformListing(doc, u, page, d)) return htmlResponse('<!doctype html>' + doc.documentElement.outerHTML);
        }
        return htmlResponse(text, res.status);
      }
      if (method === 'POST') return json({ status: 'ok', preview: true });
    } catch (err) {
      console.warn('[preview shim]', err);
      return json({ status: 500, message: 'Preview', description: (P && P.toast) || 'Preview' }, 500);
    }
    return origFetch(input, init);
  };

  function pageInfo(r) {
    const m = /^collections\/([^/]+)$/.exec(r);
    if (m) return { type: 'collection', collection: m[1] };
    if (r === 'search') return { type: 'search' };
    return null;
  }

  /* ------------------------------------------------------------ forms & disabled controls */
  document.addEventListener('submit', (e) => {
    if (e.defaultPrevented) return;
    const f = e.target;
    if (!(f instanceof HTMLFormElement)) return;
    const method = (f.getAttribute('method') || 'get').toLowerCase();
    if (method === 'get') return; // search / filter forms navigate normally
    e.preventDefault();
    toast(P.toast || 'Preview');
    // withdrawal: after its own handler stored the summary, show what Shopify renders after the POST (step 3)
    const wd = f.closest('dp-withdrawal') || f.querySelector('dp-withdrawal');
    if (wd) {
      data().then((d) => {
        if (!d.withdrawal_posted) { if (typeof wd.showAck === 'function') wd.showAck(); return; }
        wd.outerHTML = d.withdrawal_posted;
        const n = f.querySelector('dp-withdrawal') || document.querySelector('dp-withdrawal');
        if (n) n.scrollIntoView({ block: 'start' });
      });
    }
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-dp-preview-disabled]');
    if (t) { e.preventDefault(); toast(P.toast || 'Preview'); }
    const x = e.target.closest('[data-dp-pv-close]');
    if (x) {
      document.documentElement.classList.add('dp-pv-hide');
      try { localStorage.setItem('dp-preview-banner', 'hidden'); } catch (_) { /* ignore */ }
    }
  });

  /* ------------------------------------------------------------ boot */
  document.addEventListener('DOMContentLoaded', async () => {
    const page = P.page || {};
    // listing pages opened with filters / another search term (static hosting ignores the query)
    const u = new URL(location.href);
    if (page.type === 'collection' || page.type === 'search') {
      const hasParams = Array.from(u.searchParams.keys()).some((k) => k.startsWith('filter.') || k === 'sort_by');
      const otherTerms = page.type === 'search' && u.searchParams.has('q') && (u.searchParams.get('q') || '').trim().toLowerCase() !== String(page.terms || '').toLowerCase();
      if (hasParams || otherTerms) {
        const d = await data();
        if (page.type === 'search' && !u.searchParams.has('q')) u.searchParams.set('q', page.terms || '');
        transformListing(document, u, page, d);
      }
    }
    if (loadLines().length) {
      const cart = await cartJSON();
      document.dispatchEvent(new CustomEvent('dp:cart:change', { detail: { cart, source: 'preview' }, bubbles: true }));
    }
  });
})();
