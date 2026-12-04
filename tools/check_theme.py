#!/usr/bin/env python3
"""Static checks for the don piton Shopify theme. Read-only: never writes to the theme.

Usage:  python3 -I tools/check_theme.py [--quiet-info]

Exit code 1 when any ERROR is reported. Levels:
  ERROR  would break on Shopify, or breaks a rule the store must hold
  WARN   suspicious; each remaining warning needs a reason in docs/agent/STATUS.md
  INFO   worth a look, not a defect by itself

Checks (brief section 7.2):
  - every JSON file parses (the theme editor's /* ... */ banner is tolerated)
  - templates and section groups: order entries, section types, block types, stored settings
  - section schemas: valid JSON, unique ids, header/paragraph without id, range and select rules,
    name length, presets
  - section.settings.x / block.settings.x / settings.x exist in the matching schema
  - config/settings_data.json values match settings_schema.json
  - translation keys: used keys exist, RO and EN have the same keys, plural forms, interpolation
  - Liquid block tags are closed in the right order (including {% liquid %} blocks)
  - render / section / sections / asset_url targets exist; no deprecated include
  - {% doc %} only in snippets and blocks
  - no unfinished-work markers, no Romanian cedilla letters
  - images in Liquid carry an alt attribute
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THEME_DIRS = ['assets', 'blocks', 'config', 'layout', 'locales', 'sections', 'snippets', 'templates']
BLOCK_TAGS = ['if', 'unless', 'case', 'for', 'capture', 'form', 'paginate', 'comment', 'raw', 'style',
              'javascript', 'stylesheet', 'schema', 'tablerow', 'doc']
INPUT_TYPES = {
    'checkbox', 'number', 'radio', 'range', 'select', 'text', 'textarea', 'article', 'blog', 'collection',
    'collection_list', 'color', 'color_background', 'color_scheme', 'color_scheme_group', 'font_picker', 'html',
    'image_picker', 'inline_richtext', 'link_list', 'liquid', 'metaobject', 'metaobject_list', 'page', 'product',
    'product_list', 'richtext', 'text_alignment', 'url', 'video', 'video_url', 'article_list',
}
SIDEBAR_TYPES = {'header', 'paragraph'}
PLURAL_KEYS = {'zero', 'one', 'two', 'few', 'many', 'other'}
PLURALS_NEEDED = {'ro.json': {'one', 'few', 'other'}, 'en.default.json': {'one', 'other'}}

MARKERS = (r'\b(?:TODO|FIXME|XXX|HACK)\b|(?i:lorem ipsum)|/\*\s*\.\.\.\s*\*/|//\s*\.\.\.\s*$|(?i:rest of (?:styles|code))'
           r'|\[(?i:de completat|to be completed|de confirmat|placeholder|tbd)[^\]\n]{0,80}\]')

out = {'ERROR': [], 'WARN': [], 'INFO': []}


def rel(p):
    return os.path.relpath(p, ROOT)


def add(level, path, msg):
    out[level].append('%s: %s' % (rel(path) if os.path.isabs(path) else path, msg))


def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def load_json(p):
    txt = re.sub(r'^\s*/\*.*?\*/', '', read(p), flags=re.S)
    return json.loads(txt)


def files(d, ext=None):
    full = os.path.join(ROOT, d)
    if not os.path.isdir(full):
        return []
    return sorted(os.path.join(full, f) for f in os.listdir(full)
                  if os.path.isfile(os.path.join(full, f)) and (ext is None or f.endswith(ext)))


def line_of(txt, pos):
    return txt.count('\n', 0, pos) + 1


# ------------------------------------------------------------------ Liquid structure

TAG_RE = re.compile(r'\{%-?\s*(.*?)\s*-?%\}', re.S)


def strip_blocks(txt, names):
    for n in names:
        txt = re.sub(r'\{%-?\s*' + n + r'\b.*?-?%\}.*?\{%-?\s*end' + n + r'\s*-?%\}',
                     lambda m: '\n' * m.group(0).count('\n'), txt, flags=re.S)
    return txt


def liquid_tags(txt):
    """Yield (tagname, line) for every Liquid tag, expanding {% liquid %} blocks line by line."""
    for m in TAG_RE.finditer(txt):
        body = m.group(1)
        ln = line_of(txt, m.start())
        if not body:
            continue
        first = body.split(None, 1)[0]
        if first == 'liquid':
            for i, line in enumerate(body.split('\n')[0:]):
                w = line.strip().split(None, 1)
                if i == 0:
                    w = w[1:] if len(w) > 1 else []
                    w = w[0].split(None, 1) if w else []
                if w and not w[0].startswith('#'):
                    yield w[0], ln + i
        elif not first.startswith('#'):
            yield first, ln


def check_balance(path, txt):
    body = strip_blocks(txt, ['raw', 'comment', 'doc', 'schema', 'javascript', 'stylesheet'])
    stack = []
    for name, ln in liquid_tags(body):
        if name in BLOCK_TAGS:
            stack.append((name, ln))
        elif name.startswith('end') and name[3:] in BLOCK_TAGS:
            if not stack:
                add('ERROR', path, 'line %d: {%% %s %%} without an opening tag' % (ln, name))
                return
            top, tln = stack.pop()
            if top != name[3:]:
                add('ERROR', path, 'line %d: {%% %s %%} closes {%% %s %%} opened on line %d' % (ln, name, top, tln))
                return
    for name, ln in stack:
        add('ERROR', path, 'line %d: {%% %s %%} is never closed' % (ln, name))
    if body.count('{{') != body.count('}}'):
        add('ERROR', path, 'unbalanced {{ }} (%d vs %d)' % (body.count('{{'), body.count('}}')))


def get_schema(path, txt):
    m = re.search(r'\{%-?\s*schema\s*-?%\}(.*?)\{%-?\s*endschema\s*-?%\}', txt, flags=re.S)
    if not m:
        return None
    try:
        return json.loads(m.group(1))
    except Exception as e:  # noqa: BLE001
        add('ERROR', path, 'schema JSON invalid: %s' % e)
        return None


def check_settings_list(path, settings, where):
    ids = []
    for s in settings:
        t = s.get('type')
        if t in SIDEBAR_TYPES:
            if 'id' in s:
                add('ERROR', path, '%s: %s setting must not have an id (%s)' % (where, t, s['id']))
            if not s.get('content'):
                add('ERROR', path, '%s: %s setting without content' % (where, t))
            continue
        if t not in INPUT_TYPES:
            add('ERROR', path, '%s: unknown setting type %r' % (where, t))
            continue
        sid = s.get('id')
        if not sid:
            add('ERROR', path, '%s: %s setting without an id' % (where, t))
            continue
        ids.append(sid)
        if not s.get('label'):
            add('ERROR', path, '%s: setting %s has no label' % (where, sid))
        d = s.get('default')
        if t == 'range':
            mn, mx, st = s.get('min'), s.get('max'), s.get('step', 1)
            if mn is None or mx is None:
                add('ERROR', path, '%s: range %s needs min and max' % (where, sid))
            elif d is None:
                add('ERROR', path, '%s: range %s needs a default' % (where, sid))
            else:
                if not (mn <= d <= mx):
                    add('ERROR', path, '%s: range %s default %s outside %s..%s' % (where, sid, d, mn, mx))
                steps = (mx - mn) / st
                if abs(round((d - mn) / st) - (d - mn) / st) > 1e-9:
                    add('ERROR', path, '%s: range %s default %s is not on a step of %s' % (where, sid, d, st))
                if steps > 101 + 1e-9:
                    add('ERROR', path, '%s: range %s has %d steps (max 101)' % (where, sid, steps))
                if abs(round(steps) - steps) > 1e-9:
                    add('ERROR', path, '%s: range %s: (max - min) is not a multiple of step' % (where, sid))
        if t in ('select', 'radio'):
            opts = [o.get('value') for o in s.get('options', [])]
            if not opts:
                add('ERROR', path, '%s: %s %s has no options' % (where, t, sid))
            elif d is not None and d not in opts:
                add('ERROR', path, '%s: %s %s default %r is not one of its options' % (where, t, sid, d))
            elif d is None:
                add('WARN', path, '%s: %s %s has no default (Shopify uses the first option)' % (where, t, sid))
        if t in ('text', 'textarea', 'html', 'liquid', 'inline_richtext', 'richtext') and d == '':
            add('ERROR', path, '%s: %s default is an empty string (Shopify rejects it)' % (where, sid))
        if t == 'url' and d not in (None, '/collections', '/collections/all'):
            add('ERROR', path, '%s: url %s default %r (only /collections or /collections/all are allowed)' % (where, sid, d))
        if t == 'richtext' and isinstance(d, str) and d and not d.lstrip().startswith(('<p', '<ul', '<ol', '<h')):
            add('ERROR', path, '%s: richtext %s default must be wrapped in <p>/<ul>/<ol>/<h*>' % (where, sid))
        if t in ('image_picker', 'video', 'collection', 'product', 'page', 'blog', 'article', 'link_list') and d not in (None,) and t != 'link_list':
            add('ERROR', path, '%s: %s %s must not have a default' % (where, t, sid))
    dup = sorted({i for i in ids if ids.count(i) > 1})
    if dup:
        add('ERROR', path, '%s: duplicate setting ids %s' % (where, dup))
    return set(ids)


# ------------------------------------------------------------------ run

def main():
    quiet_info = '--quiet-info' in sys.argv
    n_files = 0

    # ---- JSON files
    for d in ('config', 'locales', 'templates', 'sections'):
        for p in files(d, '.json'):
            n_files += 1
            try:
                load_json(p)
            except Exception as e:  # noqa: BLE001
                add('ERROR', p, 'invalid JSON: %s' % e)

    assets = {os.path.basename(p) for p in files('assets')}
    snippets = {os.path.basename(p)[:-7] for p in files('snippets', '.liquid')}
    section_files = {os.path.basename(p)[:-7]: p for p in files('sections', '.liquid')}
    groups = {os.path.basename(p)[:-5] for p in files('sections', '.json')}

    # ---- global settings schema
    gschema = load_json(os.path.join(ROOT, 'config', 'settings_schema.json'))
    global_ids = set()
    for grp in gschema:
        if grp.get('name') == 'theme_info':
            continue
        global_ids |= check_settings_list(os.path.join(ROOT, 'config', 'settings_schema.json'),
                                          grp.get('settings', []), 'group %r' % grp.get('name'))
    gdata = load_json(os.path.join(ROOT, 'config', 'settings_data.json'))
    cur = gdata.get('current')
    if isinstance(cur, str):
        cur = gdata.get('presets', {}).get(cur, {})
    for k in (cur or {}):
        if k not in global_ids and k not in ('sections', 'content_for_index', 'blocks'):
            add('WARN', 'config/settings_data.json', 'stored value %r has no setting in settings_schema.json' % k)

    # ---- locales
    loc = {}
    for lf in ('ro.json', 'en.default.json'):
        p = os.path.join(ROOT, 'locales', lf)
        data = load_json(p)
        flat = {}

        def walk(node, prefix):
            if isinstance(node, dict):
                if node and set(node) <= PLURAL_KEYS:
                    flat[prefix] = node
                    return
                for k, v in node.items():
                    walk(v, prefix + '.' + k if prefix else k)
            else:
                flat[prefix] = node
        walk(data, '')
        loc[lf] = flat
        for k, v in flat.items():
            if isinstance(v, dict):
                missing = PLURALS_NEEDED[lf] - set(v)
                if missing:
                    add('ERROR', p, 'plural key %s lacks the forms %s' % (k, sorted(missing)))
            vals = v.values() if isinstance(v, dict) else [v]
            for s in vals:
                if isinstance(s, str) and s.strip() == '':
                    add('WARN', p, 'key %s is empty' % k)
    ro, en = loc['ro.json'], loc['en.default.json']
    for k in sorted(set(ro) - set(en)):
        add('ERROR', 'locales/en.default.json', 'missing key %s (present in ro.json)' % k)
    for k in sorted(set(en) - set(ro)):
        add('ERROR', 'locales/ro.json', 'missing key %s (present in en.default.json)' % k)
    var_re = re.compile(r'\{\{\s*([\w.]+)\s*\}\}')
    for k in sorted(set(ro) & set(en)):
        def vars_of(v):
            vals = v.values() if isinstance(v, dict) else [v]
            return {x for s in vals if isinstance(s, str) for x in var_re.findall(s)}
        a, b = vars_of(ro[k]), vars_of(en[k])
        if a != b:
            add('ERROR', 'locales', 'interpolation differs for %s: ro %s vs en %s' % (k, sorted(a), sorted(b)))
        if isinstance(ro[k], dict) != isinstance(en[k], dict):
            add('ERROR', 'locales', '%s is plural in one language only' % k)

    # ---- Liquid files
    used_keys = {}
    dynamic_keys = []
    liquid_paths = files('layout', '.liquid') + files('sections', '.liquid') + files('snippets', '.liquid') + \
        files('templates', '.liquid') + files('blocks', '.liquid')
    schemas = {}
    static_sections = set()
    all_liquid_txt = {}
    for p in liquid_paths:
        n_files += 1
        txt = read(p)
        all_liquid_txt[p] = txt
        folder = os.path.basename(os.path.dirname(p))
        check_balance(p, txt)
        code = strip_blocks(txt, ['comment', 'doc', 'raw'])
        code_noschema = strip_blocks(code, ['schema'])

        if re.search(r'\{%-?\s*doc\b', txt) and folder not in ('snippets', 'blocks'):
            add('ERROR', p, '{% doc %} is only valid in snippets and blocks')
        if re.search(r'\{%-?\s*include\b', code) or re.search(r'^\s*include\s', code, flags=re.M):
            add('ERROR', p, 'deprecated include tag')

        for m in re.finditer(r"(?:\{%-?\s*|^\s*)render\s+['\"]([\w-]+)['\"]", code, flags=re.M):
            if m.group(1) not in snippets:
                add('ERROR', p, 'line %d: render target %r does not exist' % (line_of(code, m.start()), m.group(1)))
        for m in re.finditer(r"(?:\{%-?\s*|^\s*)section\s+['\"]([\w-]+)['\"]", code, flags=re.M):
            static_sections.add(m.group(1))
            if m.group(1) not in section_files:
                add('ERROR', p, 'section tag target %r does not exist' % m.group(1))
        for m in re.finditer(r"(?:\{%-?\s*|^\s*)sections\s+['\"]([\w-]+)['\"]", code, flags=re.M):
            if m.group(1) not in groups:
                add('ERROR', p, 'section group %r does not exist' % m.group(1))
        for m in re.finditer(r"['\"]([^'\"|{}]+?\.[A-Za-z0-9]{2,5})['\"]\s*\|\s*asset(?:_img)?_url", code):
            if m.group(1) not in assets:
                add('ERROR', p, 'line %d: asset %r does not exist' % (line_of(code, m.start()), m.group(1)))

        for m in re.finditer(r"['\"]([A-Za-z0-9_.-]+)['\"]\s*\|\s*t\b(?!\w)", code_noschema):
            used_keys.setdefault(m.group(1), []).append('%s:%d' % (rel(p), line_of(code_noschema, m.start())))
        for m in re.finditer(r"\|\s*append:[^|%}]*\|\s*t\b(?!\w)", code_noschema):
            dynamic_keys.append('%s:%d' % (rel(p), line_of(code_noschema, m.start())))

        # markers and letters
        for m in re.finditer(MARKERS, txt, flags=re.M):
            add('ERROR', p, 'line %d: unfinished-work marker or placeholder %r' % (line_of(txt, m.start()), m.group(0)))

        # images need alt
        for m in re.finditer(r'<img\b[^>]*>', code_noschema, flags=re.S):
            if not re.search(r'\balt\s*=', m.group(0)):
                add('ERROR', p, 'line %d: <img> without an alt attribute' % line_of(code_noschema, m.start()))

        # schema + settings usage
        sch = get_schema(p, txt) if folder in ('sections', 'blocks') else None
        if folder == 'sections':
            if sch is None:
                add('ERROR', p, 'section without a {% schema %}')
                continue
            schemas[os.path.basename(p)[:-7]] = sch
            name = sch.get('name')
            if not name:
                add('ERROR', p, 'schema without a name')
            elif isinstance(name, str) and len(name) > 25:
                add('ERROR', p, 'schema name longer than 25 characters (%r)' % name)
            sids = check_settings_list(p, sch.get('settings', []), 'section')
            btypes = [b.get('type') for b in sch.get('blocks', [])]
            if len(btypes) != len(set(btypes)):
                add('ERROR', p, 'duplicate block types')
            bids = set()
            for b in sch.get('blocks', []):
                if b.get('type', '').startswith('@'):
                    continue
                if not b.get('name'):
                    add('ERROR', p, 'block %r without a name' % b.get('type'))
                bids |= check_settings_list(p, b.get('settings', []), 'block %r' % b.get('type'))
            if isinstance(sch.get('max_blocks'), int) and sch['max_blocks'] > 50:
                add('ERROR', p, 'max_blocks above 50')
            for pr in sch.get('presets', []):
                for k in (pr.get('settings') or {}):
                    if k not in sids:
                        add('ERROR', p, 'preset sets unknown setting %r' % k)
                for b in pr.get('blocks', []) or []:
                    if b.get('type') not in btypes:
                        add('ERROR', p, 'preset uses unknown block type %r' % b.get('type'))
            default = sch.get('default') or {}
            for k in (default.get('settings') or {}):
                if k not in sids:
                    add('ERROR', p, 'schema default sets unknown setting %r' % k)
            for b in default.get('blocks', []) or []:
                if b.get('type') not in btypes:
                    add('ERROR', p, 'schema default uses unknown block type %r' % b.get('type'))

            sec_alias = set(re.findall(r'assign\s+(\w+)\s*=\s*section\.settings\s*(?:-?%\}|\n|$)', code_noschema, flags=re.M))
            blk_alias = set(re.findall(r'assign\s+(\w+)\s*=\s*block\.settings\s*(?:-?%\}|\n|$)', code_noschema, flags=re.M))
            used_s = set(re.findall(r'section\.settings\.(\w+)', code_noschema))
            for a in sec_alias:
                used_s |= set(re.findall(r'(?<![\w.])' + re.escape(a) + r'\.(\w+)', code_noschema))
            used_b = set(re.findall(r'block\.settings\.(\w+)', code_noschema))
            for a in blk_alias:
                used_b |= set(re.findall(r'(?<![\w.])' + re.escape(a) + r'\.(\w+)', code_noschema))
            liquid_props = {'size', 'first', 'last'}
            for k in sorted(used_s - sids - liquid_props):
                add('ERROR', p, 'section.settings.%s is not in the schema' % k)
            for k in sorted(used_b - bids - liquid_props):
                add('ERROR', p, 'block.settings.%s is not in any block schema' % k)
            for k in sorted(sids - used_s):
                add('INFO', p, 'section setting %r is defined but never read' % k)
        for k in sorted(set(re.findall(r'(?<![\w.])settings\.(\w+)', code_noschema))):
            if k not in global_ids:
                add('ERROR', p, 'settings.%s is not in config/settings_schema.json' % k)

    # ---- translation key usage
    for k, where in sorted(used_keys.items()):
        if k not in ro:
            add('ERROR', where[0], 'translation key %r is missing from the locale files' % k)
    if dynamic_keys:
        add('INFO', 'locales', 'dynamic translation keys (not checkable): %s' % ', '.join(dynamic_keys[:12]))
    js_txt = '\n'.join(read(p) for p in files('assets', '.js'))
    for k in sorted(set(ro) - set(used_keys)):
        top = k.split('.')[0]
        if top in ('shopify',):
            continue
        # keys reached through dynamic prefixes or Shopify's own lookups are not errors
        add('INFO', 'locales', 'key %s is not referenced by a static | t' % k)

    # ---- templates and groups
    def check_section_instance(p, sid, inst):
        t = inst.get('type')
        if t not in schemas:
            add('ERROR', p, 'section %r has type %r, which does not exist' % (sid, t))
            return
        sch = schemas[t]
        sids = {s['id'] for s in sch.get('settings', []) if 'id' in s}
        for k in (inst.get('settings') or {}):
            if k not in sids:
                add('WARN', p, 'section %r (%s) stores unknown setting %r' % (sid, t, k))
        bdefs = {b.get('type'): b for b in sch.get('blocks', [])}
        blocks = inst.get('blocks') or {}
        for bid, b in blocks.items():
            bt = b.get('type')
            if bt not in bdefs and '@app' not in bdefs and '@theme' not in bdefs:
                add('ERROR', p, 'section %r: block %r has type %r not allowed by %s' % (sid, bid, bt, t))
                continue
            bsids = {s['id'] for s in bdefs.get(bt, {}).get('settings', []) if 'id' in s}
            for k in (b.get('settings') or {}):
                if k not in bsids:
                    add('WARN', p, 'section %r block %r stores unknown setting %r' % (sid, bid, k))
        for bid in inst.get('block_order') or []:
            if bid not in blocks:
                add('ERROR', p, 'section %r: block_order names missing block %r' % (sid, bid))
        for bid in blocks:
            if bid not in (inst.get('block_order') or []):
                add('WARN', p, 'section %r: block %r is not in block_order' % (sid, bid))
        mb = sch.get('max_blocks')
        if isinstance(mb, int) and len(blocks) > mb:
            add('ERROR', p, 'section %r has %d blocks (max %d)' % (sid, len(blocks), mb))

    template_types = set()
    for p in files('templates', '.json') + files('sections', '.json'):
        try:
            data = load_json(p)
        except Exception:  # noqa: BLE001
            continue
        secs = data.get('sections') or {}
        for sid in data.get('order') or []:
            if sid not in secs:
                add('ERROR', p, 'order names missing section %r' % sid)
        for sid, inst in secs.items():
            if sid not in (data.get('order') or []):
                add('WARN', p, 'section %r is not in order' % sid)
            template_types.add(inst.get('type'))
            check_section_instance(p, sid, inst)
    for sid, inst in ((cur or {}).get('sections') or {}).items():
        check_section_instance(os.path.join(ROOT, 'config', 'settings_data.json'), sid, inst)

    for name, sch in sorted(schemas.items()):
        referenced = name in template_types or name in static_sections
        if not referenced and not sch.get('presets'):
            add('WARN', 'sections/%s.liquid' % name, 'not used by any template or layout and has no preset (unreachable)')
        if not sch.get('presets') and name not in static_sections:
            add('INFO', 'sections/%s.liquid' % name, 'no preset: the founder cannot add it in the theme editor')

    # ---- every file: cedilla letters, JS/CSS markers, asset references from CSS/JS
    for d in THEME_DIRS:
        for p in files(d):
            if p.endswith(('.woff', '.woff2', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.mp4')):
                continue
            txt = read(p)
            if not p.endswith('.liquid') and not p.endswith('.json'):
                n_files += 1
                for m in re.finditer(MARKERS, txt, flags=re.M):
                    add('ERROR', p, 'line %d: unfinished-work marker or placeholder %r' % (line_of(txt, m.start()), m.group(0)))
            if p.endswith('.json'):
                for m in re.finditer(MARKERS, txt, flags=re.M):
                    add('ERROR', p, 'line %d: unfinished-work marker or placeholder %r' % (line_of(txt, m.start()), m.group(0)))
            for m in re.finditer('[ŞşŢţ]', txt):
                add('ERROR', p, 'line %d: cedilla letter %r (use comma-below ș/ț)' % (line_of(txt, m.start()), m.group(0)))
            if p.endswith('.css'):
                for m in re.finditer(r'''url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)''', txt):
                    u = (m.group(1) or m.group(2) or m.group(3) or '').strip()
                    if not u or u.startswith(('data:', 'http', '#', '{{')):
                        continue
                    if os.path.basename(u.split('?')[0]) not in assets:
                        add('ERROR', p, 'line %d: url(%s) does not exist in assets/' % (line_of(txt, m.start()), u))

    # ---- required templates
    required = ['404.json', 'article.json', 'blog.json', 'cart.json', 'collection.json', 'collection.runway.json',
                'collection.vault.json', 'gift_card.liquid', 'index.json', 'list-collections.json', 'page.json',
                'page.about.json', 'page.contact.json', 'page.faq.json', 'page.guide.json', 'page.withdrawal.json',
                'password.json', 'product.json', 'search.json']
    have = {os.path.basename(p) for p in files('templates')}
    for t in required:
        if t not in have:
            add('ERROR', 'templates/%s' % t, 'required template is missing')
    for lay in ('theme.liquid', 'password.liquid'):
        txt = all_liquid_txt.get(os.path.join(ROOT, 'layout', lay), '')
        for needle in ('content_for_header', 'content_for_layout'):
            if needle not in txt:
                add('ERROR', 'layout/%s' % lay, 'missing {{ %s }}' % needle)

    for level in ('ERROR', 'WARN', 'INFO'):
        if level == 'INFO' and quiet_info:
            continue
        for line in out[level]:
            print('%-6s %s' % (level, line))
    print('\n%d error(s), %d warning(s), %d info across %d files' % (len(out['ERROR']), len(out['WARN']), len(out['INFO']), n_files))
    sys.exit(1 if out['ERROR'] else 0)


if __name__ == '__main__':
    main()
