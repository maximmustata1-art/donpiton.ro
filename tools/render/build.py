#!/usr/bin/env python3
"""Render the Don Piton Shopify theme into a browsable static site (GitHub Pages).

Usage:
  python3 -I tools/render/build.py --base /donpiton.ro/ --out /tmp/donpiton-site
Options:
  --origin URL        host the site is served from (default https://maximmustata1-art.github.io)
  --theme DIR         theme root (default: two levels up from this file)

Writes <out>/<path>/index.html for every page, copies assets/, adds the preview shim
(localStorage cart, Section Rendering API, predictive search, form toasts), robots.txt,
.nojekyll, 404.html and <out>/_render-report.md.
"""
import argparse
import hashlib
import html as htmllib
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import liquid  # noqa: E402
import preview_data as D  # noqa: E402
import shopify  # noqa: E402

BANNER_TEXT = 'Previzualizare de design — magazinul nu este încă deschis · prețurile și materialele sunt orientative'
TOAST_TEXT = 'Previzualizare — nimic nu se trimite'


def parse_args():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='/donpiton.ro/')
    ap.add_argument('--out', default='/tmp/donpiton-site')
    ap.add_argument('--origin', default='https://maximmustata1-art.github.io')
    ap.add_argument('--theme', default=os.path.abspath(os.path.join(HERE, '..', '..')))
    ap.add_argument('--locale', default='ro', help='ro (default) or en: renders every page in that language, for checking translations')
    a = ap.parse_args()
    if not a.base.startswith('/'):
        a.base = '/' + a.base
    if not a.base.endswith('/'):
        a.base += '/'
    return a


# ------------------------------------------------------------------------------ pages

def page_specs(shop):
    s = shop
    strip = lambda _ctx, h: shopify.plain_text(h)  # noqa: E731
    specs = []

    def add(out, template, page_type, path, **kw):
        d = {'out': out, 'template': template, 'page_type': page_type, 'path': path}
        d.update(kw)
        specs.append(d)

    add('index.html', 'index', 'index', '/', title=s.data.SHOP['name'])
    for h, c in s.collections.items():
        img = c['products'][0]['featured_image'] if c['products'] else None
        add('collections/%s/index.html' % h, 'collection', 'collection', '/collections/' + h, suffix=c['template_suffix'],
            objects={'collection': c}, title=c['title'], description=strip(None, c['description']) or None, image=img, handle=h)
    add('collections/index.html', 'list-collections', 'list-collections', '/collections', title='Colecții')
    for h, p in s.products.items():
        add('products/%s/index.html' % h, 'product', 'product', '/products/' + h, objects={'product': p},
            title=p['title'], description=strip(None, p['description']), image=p['featured_image'], handle=h)
    add('cart/index.html', 'cart', 'cart', '/cart', title='Coșul tău')
    add('search/index.html', 'search', 'search', '/search', objects={'search': s.search_drop(D.SEARCH_TERMS)},
        title='Căutare: „%s”' % D.SEARCH_TERMS)
    for h, pg in s.pages.items():
        add('pages/%s/index.html' % h, 'page', 'page', '/pages/' + h, suffix=pg['template_suffix'], objects={'page': pg},
            title=pg['title'], handle=h)
    b = s.blog
    add('blogs/%s/index.html' % b['handle'], 'blog', 'blog', '/blogs/' + b['handle'], objects={'blog': b}, title=b['title'], handle=b['handle'])
    for a in b['articles']:
        add('blogs/%s/%s/index.html' % (b['handle'], a['handle']), 'article', 'article', '/blogs/%s/%s' % (b['handle'], a['handle']),
            objects={'blog': b, 'article': a}, title=a['title'], description=strip(None, a['content'])[:160], image=a['image'], handle=a['handle'])
    for pol in s.policies:
        body = ('<div class="shopify-policy__container"><div class="shopify-policy__title"><h1>%s</h1></div>'
                '<div class="shopify-policy__body"><div class="rte">%s</div></div></div>') % (htmllib.escape(pol['title']), pol['body'])
        add('policies/%s/index.html' % pol['handle'], 'policy', 'policy', '/policies/' + pol['handle'], content=body, title=pol['title'])
    add('password/index.html', 'password', 'password', '/password', title=s.data.SHOP['name'])
    add('404.html', '404', '404', '/404', title='Pagina nu a fost găsită')
    return specs


# ------------------------------------------------------------------------------ url rewriting

class Rewriter:
    ATTR = re.compile(r'(\s(?:href|src|action|poster|content|formaction|srcset|imagesrcset|data-[\w-]+)\s*=\s*)(["\'])(.*?)\2', re.S)
    STYLE_URL = re.compile(r'url\((["\']?)(/[^/)"\'][^)"\']*)\1\)')

    def __init__(self, base, dirs):
        self.base = base
        self.dirs = dirs  # site paths (relative, no slashes at ends) that are directories with index.html
        self.count = 0

    def fix(self, u, strict=True):
        if not u or u.startswith('//') or re.match(r'^[a-zA-Z][\w+.-]*:', u) or u.startswith('#') or '@@' in u:
            return u
        if not u.startswith('/'):
            return u
        b = self.base
        bare = b.rstrip('/')
        if u == bare or u.startswith(bare + '?') or u.startswith(bare + '#'):
            u = b + u[len(bare):]
        elif not u.startswith(b):
            u = b + u[1:]
            self.count += 1
        # trailing slash for built directories (saves a redirect)
        path, sep, rest = re.match(r'([^?#]*)([?#]?)(.*)', u, re.S).groups()
        rel = path[len(b):].strip('/')
        if rel in self.dirs and not path.endswith('/'):
            path += '/'
        return path + sep + rest

    def attr(self, m):
        pre, q, val = m.group(1), m.group(2), m.group(3)
        name = pre.strip().split('=')[0].strip()
        if name in ('srcset', 'imagesrcset'):
            parts = []
            for part in re.split(r',\s+', val):   # candidates are separated by comma + whitespace (data: URIs contain commas)
                bits = part.strip().split(' ', 1)
                if bits and bits[0]:
                    bits[0] = self.fix(bits[0])
                parts.append(' '.join(bits))
            new = ', '.join(parts)
        elif name.startswith('data-') or name == 'content':
            new = self.fix(val) if val.startswith('/') and not val.startswith('//') else val
        else:
            new = self.fix(val)
        return pre + q + new + q

    def html(self, s):
        s = self.ATTR.sub(self.attr, s)
        s = self.STYLE_URL.sub(lambda m: 'url(%s%s%s)' % (m.group(1), self.fix(m.group(2)), m.group(1)), s)
        return s


# ------------------------------------------------------------------------------ head / banner

BANNER_CSS = """
.dp-pv{position:fixed;top:0;left:0;right:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;
  min-height:16px;padding:2px 30px;margin:0;box-sizing:border-box;pointer-events:none;
  font:500 9px/1.35 "DP Text","Inter","Helvetica Neue",Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;text-align:center;
  color:rgba(255,255,255,.88);background:rgba(5,5,5,.66);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);
  border-bottom:1px solid rgba(255,255,255,.1)}
.dp-pv p{margin:0}
.dp-pv__x{pointer-events:auto;position:absolute;top:0;right:0;width:30px;height:100%;margin:0;padding:0;border:0;
  background:transparent;color:inherit;font:400 13px/1 "DP Text",Arial,sans-serif;cursor:pointer}
.dp-pv__x:focus-visible{outline:1px solid currentColor;outline-offset:-3px}
body[data-dp-scheme="light"] .dp-pv{color:#151413;background:rgba(255,255,255,.84);border-bottom-color:#e4e4e4}
html.dp-pv-hide .dp-pv{display:none}
@media (max-width:749px){.dp-pv{font-size:7.5px;line-height:1.2;letter-spacing:.05em;padding:1px 28px 1px 10px}}
@media print{.dp-pv{display:none}}
"""

BANNER_HTML = ('<div class="dp-pv" role="note" data-dp-pv><p>%s</p>'
               '<button type="button" class="dp-pv__x" data-dp-pv-close aria-label="Ascunde mesajul de previzualizare">×</button></div>') % BANNER_TEXT


def content_for_header(base, page):
    cfg = {'base': base, 'data': base + 'preview/data.json', 'toast': TOAST_TEXT, 'page': page}
    shopify_js = {'shop': 'donpiton.myshopify.com', 'locale': 'ro', 'currency': {'active': 'RON', 'rate': '1.0'}, 'country': 'RO',
                  'routes': {'root': base}, 'designMode': False, 'theme': {'name': 'Don Piton (preview)', 'role': 'unpublished'}}
    return (
        '<meta name="robots" content="noindex,nofollow">\n'
        '<script>window.Shopify=Object.assign(window.Shopify||{},%s);window.__DP_PREVIEW__=%s;'
        'try{if(localStorage.getItem("dp-preview-banner")==="hidden")document.documentElement.classList.add("dp-pv-hide")}catch(e){}</script>\n'
        '<script src="%spreview/preview-shim.js"></script>\n'
        '<style id="dp-preview-banner-css">%s</style>\n'
        # preview-only design looks the founder can switch between (tools/render/looks/)
        '<link rel="stylesheet" href="%spreview/looks/looks.css">\n'
        '<script src="%spreview/looks/looks.js"></script>'
    ) % (json.dumps(shopify_js), json.dumps(cfg, ensure_ascii=False), base, BANNER_CSS, base, base)


# ------------------------------------------------------------------------------ report

def write_report(path, env, shop, built, fixes, extra_sections):
    rows = env.report
    by_level = {}
    for r in rows:
        by_level.setdefault(r['level'], []).append(r)
    out = ['# Render report — Don Piton theme → static preview', '']
    out.append('Generated by `tools/render/build.py`. Pages built: %d.' % len(built))
    out.append('')
    out.append('Levels: **error** = would print a Liquid error or break on Shopify; **warning** = suspicious (nil where a value was meant); '
               '**notice** = harmless; **mock** = a real Shopify property the preview data does not provide.')
    out.append('')
    out.append('| level | count |\n|---|---|')
    for lv in ('error', 'warning', 'notice', 'mock'):
        out.append('| %s | %d |' % (lv, len(by_level.get(lv, []))))
    out.append('')
    if fixes:
        out.append('## Theme fixes applied (bugs that break on Shopify too)')
        out.append('')
        for f in fixes:
            out.append('- ' + f)
        out.append('')
    for sec in extra_sections:
        out.extend(sec)
        out.append('')
    for lv, title in (('error', 'Errors'), ('warning', 'Warnings'), ('notice', 'Notices'), ('mock', 'Preview-data gaps (not theme bugs)')):
        items = by_level.get(lv, [])
        out.append('## %s (%d)' % (title, len(items)))
        out.append('')
        if not items:
            out.append('None.')
            out.append('')
            continue
        for r in sorted(items, key=lambda r: (r['file'], r['line'])):
            pages = sorted(p for p in r['pages'] if p)
            ptxt = (' — pages: ' + ', '.join(pages[:4]) + (' …+%d' % (len(pages) - 4) if len(pages) > 4 else '')) if pages else ''
            out.append('- `%s:%s` %s%s' % (r['file'], r['line'], r['msg'].replace('|', '\\|'), ptxt))
        out.append('')
    if env.unknowns:
        out.append('## Unknown tags / filters')
        out.append('')
        for (kind, name), locs in sorted(env.unknowns.items()):
            out.append('- %s `%s` at %s' % (kind, name, ', '.join(sorted(locs))))
        out.append('')
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(out) + '\n')


# ------------------------------------------------------------------------------ main

def main():
    a = parse_args()
    theme = a.theme
    out = a.out
    if os.path.isdir(out):
        for name in os.listdir(out):
            p = os.path.join(out, name)
            shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
    os.makedirs(out, exist_ok=True)

    env = liquid.Environment()
    shop = shopify.Shop(theme, D, base=a.base, origin=a.origin, env=env, locale=a.locale)
    specs = page_specs(shop)
    dirs = {os.path.dirname(sp['out']) for sp in specs if sp['out'].endswith('/index.html')}
    rw = Rewriter(a.base, dirs)

    built = []
    page_meta = {}
    for sp in specs:
        page = {'path': '/' + os.path.dirname(sp['out']) if sp['out'].endswith('index.html') else '/' + sp['out'],
                'template': sp['template'] + ('.' + sp['suffix'] if sp.get('suffix') else ''), 'type': sp['page_type']}
        if sp['page_type'] == 'collection':
            page['collection'] = sp['handle']
        if sp['page_type'] == 'search':
            page['terms'] = D.SEARCH_TERMS
        sp['content_for_header'] = content_for_header(a.base, page)
        html = shop.render_page(sp)
        html = re.sub(r'(<body\b[^>]*>)', lambda m: m.group(1) + '\n' + BANNER_HTML, html, count=1)
        html = rw.html(html)
        dest = os.path.join(out, sp['out'])
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, 'w', encoding='utf-8') as f:
            f.write(html)
        built.append(sp['out'])
        page_meta[sp['out']] = dict(shop.page_section_ids)
        print('built', sp['out'], len(html))

    # ---- fragments for the shim
    env.current_page = 'preview/data.json'
    spec_cart = {'out': 'preview/data.json (cart templates)', 'template': 'cart', 'page_type': 'cart', 'path': '/cart'}
    drawer_empty = rw.html(shop.render_static_fragment(dict(spec_cart, cart=shop.cart_drop()), 'dp-cart-drawer'))
    drawer_full = rw.html(shop.render_static_fragment(dict(spec_cart, cart=shop.cart_drop(sentinel=True)), 'dp-cart-drawer'))
    main_empty = rw.html(shop.render_section_fragment(dict(spec_cart, cart=shop.cart_drop()), 'templates/cart.json', 'main'))
    main_full = rw.html(shop.render_section_fragment(dict(spec_cart, cart=shop.cart_drop(sentinel=True)), 'templates/cart.json', 'main'))
    placeholder = shopify.placeholder_svg('product-1', 'dp-placeholder')

    # recommendations (Section Rendering API answers for dp-related-products)
    rec_dir = os.path.join(out, 'preview', 'recommendations')
    os.makedirs(rec_dir, exist_ok=True)
    for h, p in shop.products.items():
        spec = {'out': 'preview/recommendations/%s.html' % p['id'], 'template': 'product', 'page_type': 'product', 'path': '/products/' + h}
        frag = shop.render_section_fragment(spec, 'templates/product.json', 'related',
                                            objects={'product': p, 'recommendations': shop.recommendations_drop(p)})
        with open(os.path.join(rec_dir, '%s.html' % p['id']), 'w', encoding='utf-8') as f:
            f.write(rw.html(frag))

    # product cards (client-side filtering / search) and the zero-result search body
    card_tpl = env.get_template('snippets/dp-product-card.liquid')
    g = shop.globals_for({'out': 'preview/data.json (cards)', 'template': 'search', 'page_type': 'search', 'path': '/search'})
    cards = {}
    for h, p in shop.products.items():
        env.current_page = 'preview/data.json (cards)'
        html_card, _ = env.render(card_tpl, g, {'product': p, 'lazy': True, 'index': 0,
                                                'sizes': '(min-width: 1100px) 28vw, (min-width: 750px) 33vw, 50vw'})
        cards[h] = rw.html(html_card)
    zero = shop.render_section_fragment({'out': 'preview/data.json (search zero)', 'template': 'search', 'page_type': 'search', 'path': '/search'},
                                        'templates/search.json', 'main', objects={'search': shop.search_drop('@@terms@@')})
    zero_body = re.search(r'<div[^>]*data-dp-col-body[^>]*>(.*)</div>\s*</section>', rw.html(zero), re.S)

    # withdrawal page as Shopify re-renders it after a successful POST (step 3, acknowledgement)
    shop.form_posted = {'contact'}
    wd = shop.render_section_fragment({'out': 'preview/data.json (withdrawal posted)', 'template': 'page', 'suffix': 'withdrawal', 'page_type': 'page',
                                       'path': '/pages/retragere'}, 'templates/page.withdrawal.json', 'main', objects={'page': shop.pages['retragere']})
    shop.form_posted = set()
    wd_posted = re.search(r'<dp-withdrawal\b.*?</dp-withdrawal>', rw.html(wd), re.S)

    T = lambda key, **kw: shop.translate(None, key, kw)  # noqa: E731
    products_idx, variants_idx = [], {}
    for h, p in shop.products.items():
        mf = p['metafields'].liquid_get('dp')
        leather = mf.liquid_get('leather_type')
        leather = leather['value'] if leather else ''
        fi = p['featured_image']
        products_idx.append({
            'id': p['id'], 'handle': h, 'title': p['title'], 'url': p['url'], 'type': p['type'], 'vendor': p['vendor'],
            'price': p['price'], 'price_max': p['price_max'], 'available': p['available'], 'created_at': p['created_at'],
            'image': fi['src'] if fi else None, 'image_alt': fi['alt'] if fi else '', 'leather': leather,
            'options': [o['name'] for o in p['options_with_values']],
            'colours': sorted({v['options'][0] for v in p['variants']}) if p['options_with_values'] else [],
            'search': p.search_text, 'collections': [c['handle'] for c in p['collections']],
            'has_only_default_variant': p['has_only_default_variant'],
            'description': shopify.plain_text(p['description']),
        })
        for v in p['variants']:
            fm = v['featured_image'] or fi
            variants_idx[str(v['id'])] = {
                'id': v['id'], 'product_id': p['id'], 'handle': h, 'product_title': p['title'], 'title': v['title'],
                'options': v['options'], 'option_names': [o['name'] for o in p['options_with_values']],
                'price': v['price'], 'available': v['available'], 'sku': v['sku'], 'url': v['url'], 'product_url': p['url'],
                'image': fm['src'] if fm else None, 'image_alt': fm['alt'] if fm else '', 'leather': leather, 'type': p['type'],
                'has_only_default_variant': p['has_only_default_variant'], 'vendor': 'don piton',
            }
    data = {
        'base': a.base,
        'moneyFormat': shop.money_format, 'moneyWithCurrencyFormat': shop.money_with_currency_format,
        'toast': TOAST_TEXT,
        'products': products_idx, 'variants': variants_idx,
        'collections': {h: {'title': c['title'], 'url': c['url'], 'products': [p['handle'] for p in c['products']]} for h, c in shop.collections.items()},
        'listed_collections': D.LISTED_COLLECTIONS,
        'pages': [{'title': pg['title'], 'url': pg['url'], 'handle': h} for h, pg in shop.pages.items()],
        'articles': [{'title': ar['title'], 'url': ar['url'], 'search': ar.search_text} for ar in shop.blog['articles']],
        'cards': cards,
        'search_terms': D.SEARCH_TERMS,
        'withdrawal_posted': wd_posted.group(0) if wd_posted else '',
        'search_zero_body': zero_body.group(1) if zero_body else '',
        'cart_templates': {'drawer': {'empty': drawer_empty, 'filled': drawer_full},
                           'main': {'empty': main_empty, 'filled': main_full}, 'placeholder': placeholder},
        'strings': {
            'products_count': {k: T('collections.products_count', count=n) for k, n in (('one', 1), ('few', 2), ('other', 20))},
            'search_results_for': {k: T('search.results_for', count=n, terms='[[terms]]') for k, n in (('one', 1), ('few', 2), ('other', 20))},
            'search_results_zero': T('search.results_zero', terms='[[terms]]'),
            'remove_filter': T('collections.remove_filter', label='[[label]]'),
            'clear_all': T('collections.clear_all'),
            'empty_title': T('collections.empty_title'), 'empty_body': T('collections.empty_body'),
            'sold_out': T('general.price.sold_out'),
            'cart_error': T('cart.errors.generic'),
        },
    }
    for k in ('one', 'few', 'other'):
        data['strings']['products_count'][k] = re.sub(r'\b(1|2|20)\b', '[[count]]', data['strings']['products_count'][k], count=1)
    os.makedirs(os.path.join(out, 'preview'), exist_ok=True)
    with open(os.path.join(out, 'preview', 'data.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False)
    shutil.copy(os.path.join(HERE, 'preview-shim.js'), os.path.join(out, 'preview', 'preview-shim.js'))
    shutil.copytree(os.path.join(HERE, 'looks'), os.path.join(out, 'preview', 'looks'), dirs_exist_ok=True)

    # ---- assets, robots, .nojekyll
    shutil.copytree(os.path.join(theme, 'assets'), os.path.join(out, 'assets'), dirs_exist_ok=True)
    with open(os.path.join(out, 'robots.txt'), 'w') as f:
        f.write('User-agent: *\nDisallow: /\n')
    open(os.path.join(out, '.nojekyll'), 'w').close()

    fixes = []
    fp = os.path.join(HERE, 'THEME-FIXES.md')
    if os.path.exists(fp):
        fixes = [ln[2:].strip() for ln in open(fp, encoding='utf-8') if ln.startswith('- ')]
    extra = []
    vp = os.path.join(HERE, 'visual-report.md')
    if os.path.exists(vp):
        extra.append(open(vp, encoding='utf-8').read().splitlines())
    write_report(os.path.join(out, '_render-report.md'), env, shop, built, fixes, extra)
    counts = {}
    for r in env.report:
        counts[r['level']] = counts.get(r['level'], 0) + 1
    print('done: %d pages, report %s, rewritten urls %d' % (len(built), counts, rw.count))


if __name__ == '__main__':
    main()
