"""Shopify objects (drops), filters and render hooks for the Liquid engine in liquid.py.

Everything is base-path aware: every URL an object produces already starts with the
site base (e.g. /donpiton.ro/), the way a Shopify locale prefix (/en) would.
"""
import base64
import colorsys
import datetime as dt
import hashlib
import hmac
import html as htmllib
import json
import math
import os
import re
import unicodedata
import urllib.parse

from liquid import (BLANK, EMPTY, MISSING, Drop, LiquidError, MethodLiteral, Sentinel,
                    is_blank, is_number, iter_items, liquid_eq, to_int, to_s, to_value, truthy)

try:
    from zoneinfo import ZoneInfo
    TZ = ZoneInfo('Europe/Bucharest')
except Exception:  # pragma: no cover
    TZ = dt.timezone(dt.timedelta(hours=2))

# Properties Shopify defines (docs) per object kind. Reading one of these that the preview
# mock doesn't provide returns nil quietly ("mock gap"); reading anything else is reported
# as "not a Shopify property" (a likely theme bug).
KNOWN = {
    'product': 'adjusted_price available category collections compare_at_price compare_at_price_max compare_at_price_min compare_at_price_varies content created_at description featured_image featured_media first_available_variant gift_card? handle has_only_default_variant id images media metafields options options_by_name options_with_values price price_max price_min price_varies published_at quantity_price_breaks_configured? rating requires_selling_plan selected_or_first_available_selling_plan_allocation selected_or_first_available_variant selected_selling_plan selected_selling_plan_allocation selected_variant selling_plan_groups tags template_suffix title type url variants variants_count vendor',
    'variant': 'available barcode compare_at_price featured_image featured_media id image incoming inventory_management inventory_policy inventory_quantity matched metafields next_incoming_date option1 option2 option3 options price product quantity_price_breaks quantity_rule requires_selling_plan requires_shipping selected selected_selling_plan_allocation selling_plan_allocations sku store_availabilities taxable title unit_price unit_price_measurement url weight weight_in_unit weight_unit',
    'image': 'alt aspect_ratio attached_to_variant? height id media_type position presentation preview_image product_id src variants width',
    'media': 'alt id media_type position preview_image sources host external_id aspect_ratio',
    'video_source': 'format height mime_type url width',
    'collection': 'all_products_count all_tags all_types all_vendors current_type current_vendor default_sort_by description featured_image filters handle id image metafields next_product previous_product products products_count published_at sort_by sort_options tags template_suffix title url',
    'cart': 'attributes cart_level_discount_applications checkout_charge_amount currency discount_applications duties_included empty? item_count items items_subtotal_price note original_total_price requires_shipping taxes_included total_discount total_price total_weight',
    'line_item': 'discount_allocations error_message final_line_price final_price fulfillment fulfillment_service gift_card id image item_components key line_level_discount_allocations line_level_total_discount message options_with_values original_line_price original_price product product_id properties quantity requires_shipping selling_plan_allocation sku successfully_fulfilled_quantity taxable title unit_price unit_price_measurement url url_to_remove variant variant_id vendor',
    'shop': 'accepts_gift_cards? address brand collections_count currency customer_accounts_enabled customer_accounts_optional description domain email enabled_currencies enabled_locales enabled_payment_types id metafields metaobjects money_format money_with_currency_format name password_message permanent_domain phone policies privacy_policy products_count published_locales refund_policy secure_url shipping_policy subscription_policy taxes_included terms_of_service types url vendors contact_information legal_notice',
    'request': 'design_mode host locale origin page_type path visual_preview_mode',
    'page': 'author content handle id metafields published_at template_suffix title url',
    'blog': 'all_tags articles articles_count comments_enabled? handle id metafields moderated? next_article previous_article tags template_suffix title url',
    'article': 'author comment_post_url comments comments_count comments_enabled? content created_at excerpt excerpt_or_content handle id image metafields moderated? published_at tags template_suffix title updated_at url user',
    'link': 'active child_active child_current current handle levels links object title type url',
    'linklist': 'handle levels links title',
    'localization': 'available_countries available_languages country language market',
    'language': 'endonym_name iso_code name primary? root_url',
    'country': 'available_languages continent currency iso_code market name popular? unit_system',
    'currency': 'iso_code name symbol',
    'template': 'directory name suffix',
    'form': 'address1 address2 author body city company country email errors first_name id last_name name password_needed phone posted_successfully? province set_as_default_checkbox zip',
    'policy': 'body id title url',
    'search': 'default_sort_by filters performed results results_count sort_by sort_options terms types',
    'recommendations': 'intent performed? performed products products_count',
    'paginate': 'current_offset current_page items next page_param page_size pages parts previous',
    'section': 'blocks id index index0 location settings',
    'block': 'id settings shopify_attributes type',
    'filter': 'active_values false_value inactive_values label max_value min_value operator param_name presentation range_max true_value type url_to_remove values',
    'filter_value': 'active count display image label param_name swatch url_to_add url_to_remove url_to_toggle value',
    'metafield': 'list? type value',
    'routes': 'account_addresses_url account_login_url account_logout_url account_recover_url account_register_url account_url all_products_collection_url cart_add_url cart_change_url cart_clear_url cart_update_url cart_url collections_url predictive_search_url product_recommendations_url root_url search_url storefront_login_url',
    'option': 'name position selected_value values',
    'option_value': 'available id name product_url selected swatch variant',
    'locale': 'endonym_name iso_code name primary root_url',
    'font': 'baseline_ratio fallback_families family style system? variants weight',
    'video_url': 'id type',
    'color': 'alpha blue green hue lightness red rgb rgba saturation',
}
KNOWN = {k: set(v.split()) for k, v in KNOWN.items()}


class Obj(Drop):
    """Generic Shopify object: a dict of values (callables are evaluated lazily)."""

    def __init__(self, kind, data=None, text='', blank=False, value=None, items=None):
        self.kind = kind
        self.data = data or {}
        self.text = text
        self._blank = blank
        self._value = value
        self._items = items

    def liquid_get(self, key):
        if not isinstance(key, str):
            key = to_s(key)
        if key in self.data:
            v = self.data[key]
            if callable(v) and not isinstance(v, Drop):
                v = v()
                self.data[key] = v
            return v
        return MISSING

    def liquid_items(self):
        return self._items

    def liquid_blank(self):
        return self._blank

    def liquid_value(self):
        return self._value

    def __getitem__(self, k):
        v = self.liquid_get(k)
        return None if v is MISSING else v

    def get(self, k, default=None):
        v = self.liquid_get(k)
        return default if v is MISSING else v

    def __str__(self):
        return self.text

    def __repr__(self):
        return '<%s %s>' % (self.kind, self.text or self.data.get('handle') or self.data.get('id'))


class StrValue(str):
    """A string that also answers .property lookups (e.g. option values, image urls)."""
    kind = 'string'
    props = {}


# ------------------------------------------------------------------------ helpers

def esc(s):
    return htmllib.escape(to_s(s), quote=True).replace('&#x27;', '&#39;')


def num(v):
    v = to_value(v)
    if v is None or v is MISSING or v is False:
        return 0
    if v is True:
        return 0
    if is_number(v):
        return v
    s = to_s(v).strip()
    m = re.match(r'^-?\d+(\.\d+)?', s)
    if not m:
        return 0
    return float(m.group(0)) if m.group(1) else int(m.group(0))


def ruby_split(s, sep):
    s = to_s(s)
    if sep is None or sep == ' ':
        return s.split()
    if sep == '':
        return list(s)
    parts = s.split(sep)
    while parts and parts[-1] == '':
        parts.pop()
    return parts


def fold(s):
    """lowercase + strip diacritics (Shopify search is accent-insensitive)."""
    s = unicodedata.normalize('NFKD', to_s(s).lower())
    return ''.join(c for c in s if not unicodedata.combining(c))


def plain_text(html):
    """Text of an HTML fragment with block boundaries kept as spaces (for descriptions)."""
    s = re.sub(r'(?i)<br\s*/?>|</(p|div|li|h[1-6])>', ' ', to_s(html))
    s = re.sub(r'<[^>]+>', '', s)
    return re.sub(r'\s+', ' ', htmllib.unescape(s)).strip()


def handleize(s):
    s = unicodedata.normalize('NFKD', to_s(s))
    s = ''.join(c for c in s if not unicodedata.combining(c))
    s = s.lower()
    s = re.sub(r"['\"()\[\]]", '', s)
    s = re.sub(r'[^a-z0-9]+', '-', s)
    return s.strip('-')


def attrs_html(pairs):
    out = []
    for k, v in pairs:
        if v is None or v is False or v is MISSING:
            continue
        if v is True:
            out.append(' %s' % k)
        else:
            out.append(' %s="%s"' % (k, esc(v)))
    return ''.join(out)


# ------------------------------------------------------------------------ money

def _delimit(cents, precision, thousands, decimal):
    neg = cents < 0
    val = abs(cents) / 100.0
    fixed = ('%.' + str(precision) + 'f') % (round(val + 1e-9, precision) if precision else math.floor(val + 0.5))
    if '.' in fixed:
        whole, frac = fixed.split('.')
    else:
        whole, frac = fixed, ''
    whole = re.sub(r'(\d)(?=(\d{3})+(?!\d))', r'\1' + thousands, whole)
    return ('-' if neg else '') + whole + ((decimal + frac) if frac else '')


def format_money(cents, fmt):
    cents = num(cents)
    if isinstance(cents, float):
        cents = int(round(cents))

    def rep(m):
        k = m.group(1)
        return {
            'amount': lambda: _delimit(cents, 2, ',', '.'),
            'amount_no_decimals': lambda: _delimit(cents, 0, ',', '.'),
            'amount_with_comma_separator': lambda: _delimit(cents, 2, '.', ','),
            'amount_no_decimals_with_comma_separator': lambda: _delimit(cents, 0, '.', ','),
            'amount_with_apostrophe_separator': lambda: _delimit(cents, 2, "'", '.'),
            'amount_no_decimals_with_space_separator': lambda: _delimit(cents, 0, ' ', ''),
            'amount_with_space_separator': lambda: _delimit(cents, 2, ' ', ','),
            'amount_with_period_and_space_separator': lambda: _delimit(cents, 2, ' ', '.'),
        }.get(k, lambda: _delimit(cents, 2, ',', '.'))()
    return re.sub(r'{{\s*(\w+)\s*}}', rep, fmt)


# ------------------------------------------------------------------------ colors

def parse_color(v):
    s = to_s(v).strip().lower()
    if not s:
        return None
    m = re.match(r'^#?([0-9a-f]{3,8})$', s)
    if m:
        h = m.group(1)
        if len(h) in (3, 4):
            h = ''.join(c * 2 for c in h)
        r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
        a = int(h[6:8], 16) / 255 if len(h) == 8 else 1.0
        return [r, g, b, a]
    m = re.match(r'^rgba?\(([^)]*)\)$', s)
    if m:
        p = [x.strip() for x in re.split(r'[,\s/]+', m.group(1)) if x.strip()]
        r, g, b = [int(float(x.rstrip('%')) * (2.55 if x.endswith('%') else 1)) for x in p[:3]]
        a = float(p[3]) if len(p) > 3 else 1.0
        return [r, g, b, a]
    m = re.match(r'^hsla?\(([^)]*)\)$', s)
    if m:
        p = [x.strip().rstrip('%').replace('deg', '') for x in re.split(r'[,\s/]+', m.group(1)) if x.strip()]
        h, sat, l = float(p[0]) / 360, float(p[1]) / 100, float(p[2]) / 100
        a = float(p[3]) if len(p) > 3 else 1.0
        r, g, b = colorsys.hls_to_rgb(h, l, sat)
        return [round(r * 255), round(g * 255), round(b * 255), a]
    return None


def color_hex(c):
    return '#%02x%02x%02x' % tuple(max(0, min(255, int(round(x)))) for x in c[:3])


def color_rgb_str(c):
    if c[3] < 1:
        return 'rgba(%d, %d, %d, %s)' % (c[0], c[1], c[2], ('%.2f' % c[3]).rstrip('0').rstrip('.'))
    return 'rgb(%d, %d, %d)' % tuple(c[:3])


def color_hsl(c):
    h, l, s = colorsys.rgb_to_hls(c[0] / 255, c[1] / 255, c[2] / 255)
    return h * 360, s * 100, l * 100


def color_from_hsl(h, s, l, a):
    r, g, b = colorsys.hls_to_rgb((h % 360) / 360, max(0, min(100, l)) / 100, max(0, min(100, s)) / 100)
    return [r * 255, g * 255, b * 255, a]


def color_out(orig, c):
    o = to_s(orig).strip().lower()
    if o.startswith('rgb'):
        return color_rgb_str([int(round(x)) for x in c[:3]] + [c[3]])
    if o.startswith('hsl'):
        h, s, l = color_hsl(c)
        return 'hsl(%d, %d%%, %d%%)' % (round(h), round(s), round(l))
    return color_hex(c)


def brightness(c):
    return (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000


def luminance(c):
    def ch(x):
        x = x / 255
        return x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2])


class ColorDrop(Obj):
    def __init__(self, s):
        c = parse_color(s) or [0, 0, 0, 0]
        h, sat, l = color_hsl(c)
        super().__init__('color', {
            'red': c[0], 'green': c[1], 'blue': c[2], 'alpha': c[3], 'hue': round(h), 'saturation': round(sat),
            'lightness': round(l), 'rgb': '%d %d %d' % tuple(c[:3]), 'rgba': '%d %d %d / %s' % (c[0], c[1], c[2], c[3]),
        }, text=to_s(s), value=to_s(s))


# ------------------------------------------------------------------------ dates

def to_datetime(v):
    v = to_value(v)
    if isinstance(v, dt.datetime):
        return v if v.tzinfo else v.replace(tzinfo=TZ)
    if isinstance(v, dt.date):
        return dt.datetime(v.year, v.month, v.day, tzinfo=TZ)
    if is_number(v):
        return dt.datetime.fromtimestamp(v, TZ)
    s = to_s(v).strip()
    if not s:
        return None
    if s.lower() in ('now', 'today'):
        return dt.datetime.now(TZ)
    if re.match(r'^\d+$', s):
        return dt.datetime.fromtimestamp(int(s), TZ)
    s2 = s.replace('Z', '+00:00')
    for f in (None, '%Y-%m-%d %H:%M:%S %z', '%Y-%m-%d %H:%M:%S', '%Y-%m-%d', '%d.%m.%Y', '%B %d, %Y', '%b %d, %Y'):
        try:
            d = dt.datetime.fromisoformat(s2) if f is None else dt.datetime.strptime(s2, f)
            return d if d.tzinfo else d.replace(tzinfo=TZ)
        except ValueError:
            continue
    return None


RO_MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie']


def strftime(d, fmt):
    def rep(m):
        flag, code = m.group(1), m.group(2)
        if code == '%':
            return '%'
        if code == 'N' or code == 'L':
            return '%03d' % (d.microsecond // 1000)
        if code == 'P':
            return d.strftime('%p').lower()
        if code == 's':
            return str(int(d.timestamp()))
        if code == 'z' and flag == ':':
            z = d.strftime('%z')
            return z[:3] + ':' + z[3:]
        if code == 'e':
            return '%2d' % d.day
        if code == 'k':
            return '%2d' % d.hour
        if code == 'l':
            return '%2d' % (d.hour % 12 or 12)
        out = d.strftime('%' + code)
        if flag == '-':
            out = out.lstrip('0') or '0'
        elif flag == '^':
            out = out.upper()
        return out
    return re.sub(r'%([-^:_0#]?)([a-zA-Z%])', rep, fmt)


# ------------------------------------------------------------------------ placeholder svgs

PLACEHOLDER_PATHS = {
    'product': '<path d="M182 122h162l40 64-28 18v200H170V204l-28-18z" fill="none" stroke="currentColor" stroke-width="3"/><path d="M220 122c8 28 26 40 43 40s35-12 43-40" fill="none" stroke="currentColor" stroke-width="3"/>',
    'collection': '<rect x="120" y="150" width="285" height="225" rx="6" fill="none" stroke="currentColor" stroke-width="3"/><path d="M120 320l80-70 60 50 50-40 95 60" fill="none" stroke="currentColor" stroke-width="3"/>',
    'image': '<rect x="110" y="140" width="305" height="245" rx="6" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="200" cy="215" r="24" fill="none" stroke="currentColor" stroke-width="3"/><path d="M110 340l95-85 70 60 45-35 95 70" fill="none" stroke="currentColor" stroke-width="3"/>',
}


def placeholder_svg(name, cls=None):
    kind = 'product' if 'product' in name or 'apparel' in name else ('collection' if 'collection' in name or 'lifestyle' in name else 'image')
    return ('<svg class="%s" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 525.5 525.5" role="img" aria-hidden="true" '
            'data-placeholder="%s">%s</svg>') % (esc(cls or 'placeholder-svg'), esc(name), PLACEHOLDER_PATHS[kind])


PAYMENT_SVG = {
    'visa': ('Visa', '<rect width="38" height="24" rx="3" fill="#fff"/><path d="M15.2 15.6l1.3-7.2h2l-1.3 7.2zm9.1-7c-.4-.2-1-.3-1.8-.3-2 0-3.4 1-3.4 2.4 0 1.1 1 1.6 1.8 2 .8.4 1 .6 1 1 0 .5-.6.8-1.2.8-.8 0-1.3-.1-2-.4l-.3-.1-.3 1.7c.5.2 1.4.4 2.3.4 2.1 0 3.5-1 3.5-2.5 0-.8-.5-1.5-1.7-2-.7-.4-1.1-.6-1.1-1s.4-.7 1.2-.7c.7 0 1.2.1 1.6.3l.2.1zm5.2-.2h-1.6c-.5 0-.8.1-1 .6l-3 6.6h2.1l.4-1.1h2.6l.2 1.1H31zm-2.5 4.6l.8-2.1.5 2.1zM13.5 8.4l-2 4.9-.2-1c-.4-1.2-1.5-2.4-2.7-3l1.8 6.3h2.1l3.2-7.2z" fill="#1a1f71"/>'),
    'master': ('Mastercard', '<rect width="38" height="24" rx="3" fill="#fff"/><circle cx="15" cy="12" r="7" fill="#eb001b"/><circle cx="23" cy="12" r="7" fill="#f79e1b"/><path d="M19 6.5a7 7 0 010 11 7 7 0 010-11z" fill="#ff5f00"/>'),
    'apple_pay': ('Apple Pay', '<rect width="38" height="24" rx="3" fill="#fff" stroke="#000" stroke-opacity=".2"/><text x="19" y="15.5" font-family="Helvetica,Arial,sans-serif" font-size="8" font-weight="600" text-anchor="middle" fill="#000">Pay</text>'),
    'google_pay': ('Google Pay', '<rect width="38" height="24" rx="3" fill="#fff" stroke="#000" stroke-opacity=".2"/><text x="19" y="15.5" font-family="Helvetica,Arial,sans-serif" font-size="7.5" font-weight="600" text-anchor="middle" fill="#3c4043">G Pay</text>'),
}


# ------------------------------------------------------------------------ the filter set

class Filters:
    """All filters. `env` is the Shop renderer (for t, money, assets, base path)."""

    def __init__(self, shop):
        self.shop = shop

    def table(self):
        t = {}
        for name in dir(self):
            if name.startswith('f_'):
                t[name[2:]] = getattr(self, name)
        t['translate'] = t['t']
        t['handle'] = t['handleize']
        t['img_tag'] = t['image_tag_legacy']
        return t

    # ---- standard string filters
    def f_append(self, ctx, v, s=''):
        return to_s(v) + to_s(s)

    def f_prepend(self, ctx, v, s=''):
        return to_s(s) + to_s(v)

    def f_capitalize(self, ctx, v):
        s = to_s(v)
        return s[:1].upper() + s[1:].lower() if s else s

    def f_downcase(self, ctx, v):
        return to_s(v).lower()

    def f_upcase(self, ctx, v):
        return to_s(v).upper()

    def f_escape(self, ctx, v):
        if v is None:
            return None
        return esc(v)

    def f_escape_once(self, ctx, v):
        return re.sub(r'&(?!(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);)', '&amp;', to_s(v)).replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;').replace("'", '&#39;')

    def f_h(self, ctx, v):
        return self.f_escape(ctx, v)

    def f_strip(self, ctx, v):
        return to_s(v).strip()

    def f_lstrip(self, ctx, v):
        return to_s(v).lstrip()

    def f_rstrip(self, ctx, v):
        return to_s(v).rstrip()

    def f_strip_newlines(self, ctx, v):
        return re.sub(r'\r?\n', '', to_s(v))

    def f_strip_html(self, ctx, v):
        s = to_s(v)
        s = re.sub(r'<script.*?</script>|<!--.*?-->|<style.*?</style>', '', s, flags=re.S | re.I)
        return re.sub(r'<.*?>', '', s, flags=re.S)

    def f_newline_to_br(self, ctx, v):
        return re.sub(r'\r?\n', '<br />\n', to_s(v))

    def f_replace(self, ctx, v, a='', b=''):
        return to_s(v).replace(to_s(a), to_s(b))

    def f_replace_first(self, ctx, v, a='', b=''):
        return to_s(v).replace(to_s(a), to_s(b), 1)

    def f_replace_last(self, ctx, v, a='', b=''):
        s, a = to_s(v), to_s(a)
        i = s.rfind(a)
        return s if i < 0 else s[:i] + to_s(b) + s[i + len(a):]

    def f_remove(self, ctx, v, a=''):
        return to_s(v).replace(to_s(a), '')

    def f_remove_first(self, ctx, v, a=''):
        return to_s(v).replace(to_s(a), '', 1)

    def f_remove_last(self, ctx, v, a=''):
        return self.f_replace_last(ctx, v, a, '')

    def f_split(self, ctx, v, sep=' '):
        return ruby_split(v, None if sep is None else to_s(sep))

    def f_truncate(self, ctx, v, n=50, ell='...'):
        s = to_s(v)
        n = to_int(n)
        ell = to_s(ell)
        if len(s) <= n:
            return s
        keep = max(n - len(ell), 0)
        return s[:keep] + ell

    def f_truncatewords(self, ctx, v, n=15, ell='...'):
        words = to_s(v).split()
        n = max(to_int(n), 1)
        if len(words) <= n:
            return ' '.join(words) if len(words) != len(to_s(v).split(' ')) else to_s(v)
        return ' '.join(words[:n]) + to_s(ell)

    def f_slice(self, ctx, v, start=0, length=1):
        start, length = to_int(start), to_int(length)
        if isinstance(v, (list, tuple)):
            seq = list(v)
        else:
            seq = to_s(v)
        n = len(seq)
        if start < 0:
            start += n
            if start < 0:
                return seq[0:0]
        r = seq[start:start + length]
        return r

    def f_url_encode(self, ctx, v):
        return urllib.parse.quote_plus(to_s(v))

    def f_url_decode(self, ctx, v):
        return urllib.parse.unquote_plus(to_s(v))

    def f_url_escape(self, ctx, v):
        return urllib.parse.quote(to_s(v), safe="!$&'()*+,;=:@/?#[]~-._")

    def f_url_param_escape(self, ctx, v):
        return urllib.parse.quote(to_s(v), safe="!$'()*+,;=:@/?~-._")

    def f_base64_encode(self, ctx, v):
        return base64.b64encode(to_s(v).encode()).decode()

    def f_base64_decode(self, ctx, v):
        return base64.b64decode(to_s(v)).decode('utf-8', 'replace')

    def f_base64_url_safe_encode(self, ctx, v):
        return base64.urlsafe_b64encode(to_s(v).encode()).decode()

    def f_base64_url_safe_decode(self, ctx, v):
        return base64.urlsafe_b64decode(to_s(v)).decode('utf-8', 'replace')

    def f_md5(self, ctx, v):
        return hashlib.md5(to_s(v).encode()).hexdigest()

    def f_sha1(self, ctx, v):
        return hashlib.sha1(to_s(v).encode()).hexdigest()

    def f_sha256(self, ctx, v):
        return hashlib.sha256(to_s(v).encode()).hexdigest()

    def f_hmac_sha1(self, ctx, v, key=''):
        return hmac.new(to_s(key).encode(), to_s(v).encode(), hashlib.sha1).hexdigest()

    def f_hmac_sha256(self, ctx, v, key=''):
        return hmac.new(to_s(key).encode(), to_s(v).encode(), hashlib.sha256).hexdigest()

    def f_handleize(self, ctx, v):
        return handleize(v)

    def f_camelize(self, ctx, v):
        return ''.join(w.capitalize() for w in re.split(r'[-_\s]+', to_s(v)))

    def f_pluralize(self, ctx, v, singular='', plural=''):
        return to_s(singular) if num(v) == 1 else to_s(plural)

    def f_highlight(self, ctx, v, terms=''):
        s, terms = to_s(v), to_s(terms).strip()
        if not terms:
            return s
        pat = re.compile('(%s)' % '|'.join(re.escape(t) for t in terms.split()), re.I)
        parts = re.split(r'(<[^>]+>)', s)
        return ''.join(p if p.startswith('<') else pat.sub(r'<strong class="highlight">\1</strong>', p) for p in parts)

    def f_format_code(self, ctx, v):
        s = re.sub(r'\s+', '', to_s(v))
        return ' '.join(s[i:i + 4] for i in range(0, len(s), 4))

    # ---- math
    def _num2(self, a, b):
        return num(a), num(b)

    def f_plus(self, ctx, v, x=0):
        a, b = self._num2(v, x)
        return a + b

    def f_minus(self, ctx, v, x=0):
        a, b = self._num2(v, x)
        return a - b

    def f_times(self, ctx, v, x=1):
        a, b = self._num2(v, x)
        return a * b

    def f_divided_by(self, ctx, v, x=1):
        a, b = self._num2(v, x)
        if b == 0:
            raise LiquidError('divided by 0')
        if isinstance(a, int) and isinstance(b, int):
            return a // b
        return a / b

    def f_modulo(self, ctx, v, x=1):
        a, b = self._num2(v, x)
        if b == 0:
            raise LiquidError('divided by 0')
        if isinstance(a, int) and isinstance(b, int):
            return a % b
        return math.fmod(a, b) if (a < 0) == (b < 0) else a % b

    def f_round(self, ctx, v, p=0):
        a = num(v)
        p = to_int(p)
        if p <= 0:
            r = math.floor(abs(a) + 0.5) * (1 if a >= 0 else -1)
            return int(r)
        if isinstance(a, int):
            return a
        q = 10 ** p
        return math.floor(abs(a) * q + 0.5) / q * (1 if a >= 0 else -1)

    def f_ceil(self, ctx, v):
        return int(math.ceil(num(v)))

    def f_floor(self, ctx, v):
        return int(math.floor(num(v)))

    def f_abs(self, ctx, v):
        return abs(num(v))

    def f_at_least(self, ctx, v, x=0):
        a, b = self._num2(v, x)
        return max(a, b)

    def f_at_most(self, ctx, v, x=0):
        a, b = self._num2(v, x)
        return min(a, b)

    # ---- arrays
    def _list(self, ctx, v):
        if v is None or v is MISSING:
            return []
        return iter_items(ctx, v)

    def _prop(self, ctx, item, key):
        if key is None:
            return item
        return ctx.env.lookup(ctx, item, key, 'item', True)

    def f_first(self, ctx, v):
        if isinstance(v, str):
            return v[:1]
        l = self._list(ctx, v)
        return l[0] if l else None

    def f_last(self, ctx, v):
        if isinstance(v, str):
            return v[-1:]
        l = self._list(ctx, v)
        return l[-1] if l else None

    def f_size(self, ctx, v):
        if isinstance(v, str):
            return len(v)
        if isinstance(v, dict):
            return len(v)
        if v is None:
            return 0
        if isinstance(v, Drop):
            got = v.liquid_get('size')
            if got is not MISSING:
                return got
        return len(self._list(ctx, v))

    def f_join(self, ctx, v, sep=' '):
        if isinstance(v, str):
            return v
        return to_s(sep).join(to_s(x) for x in self._list(ctx, v))

    def f_reverse(self, ctx, v):
        return self._list(ctx, v)[::-1]

    def f_compact(self, ctx, v, prop=None):
        return [x for x in self._list(ctx, v) if (self._prop(ctx, x, prop) if prop else x) is not None]

    def f_uniq(self, ctx, v, prop=None):
        out, seen = [], []
        for x in self._list(ctx, v):
            k = self._prop(ctx, x, prop) if prop else x
            if not any(liquid_eq(k, s) for s in seen):
                seen.append(k)
                out.append(x)
        return out

    def f_concat(self, ctx, v, other=None):
        return self._list(ctx, v) + self._list(ctx, other)

    def f_map(self, ctx, v, prop=''):
        res = []
        for x in self._list(ctx, v):
            r = self._prop(ctx, x, to_s(prop))
            if isinstance(r, list):
                res.extend(r)
            else:
                res.append(r)
        return res

    def f_where(self, ctx, v, prop='', value=MISSING):
        out = []
        for x in self._list(ctx, v):
            pv = self._prop(ctx, x, to_s(prop))
            if value is MISSING:
                if truthy(pv):
                    out.append(x)
            elif liquid_eq(pv, value):
                out.append(x)
        return out

    def f_reject(self, ctx, v, prop='', value=MISSING):
        keep = self.f_where(ctx, v, prop, value)
        return [x for x in self._list(ctx, v) if not any(x is k for k in keep)]

    def f_find(self, ctx, v, prop='', value=MISSING):
        r = self.f_where(ctx, v, prop, value)
        return r[0] if r else None

    def f_find_index(self, ctx, v, prop='', value=MISSING):
        r = self.f_where(ctx, v, prop, value)
        if not r:
            return None
        for i, x in enumerate(self._list(ctx, v)):
            if x is r[0]:
                return i
        return None

    def f_has(self, ctx, v, prop='', value=MISSING):
        return bool(self.f_where(ctx, v, prop, value))

    def f_sum(self, ctx, v, prop=None):
        return sum(num(self._prop(ctx, x, prop) if prop else x) for x in self._list(ctx, v))

    def _sortkey(self, val, natural):
        val = to_value(val)
        if val is None:
            return (2, '')
        if is_number(val):
            return (0, val)
        s = to_s(val)
        return (1, s.lower() if natural else s)

    def f_sort(self, ctx, v, prop=None):
        return sorted(self._list(ctx, v), key=lambda x: self._sortkey(self._prop(ctx, x, prop) if prop else x, False))

    def f_sort_natural(self, ctx, v, prop=None):
        return sorted(self._list(ctx, v), key=lambda x: self._sortkey(self._prop(ctx, x, prop) if prop else x, True))

    def f_default(self, ctx, v, d=None, allow_false=False):
        if allow_false and v is False:
            return v
        if v is None or v is MISSING or v is False or (isinstance(v, (str, list, tuple, dict)) and len(v) == 0):
            return d
        if isinstance(v, Drop) and v.liquid_items() is not None and len(v.liquid_items()) == 0 and v.kind in ('array',):
            return d
        return v

    def f_date(self, ctx, v, fmt=None, format=None):
        d = to_datetime(v)
        if d is None:
            return v
        if format is not None:
            fmt = {'abbreviated_date': '%b %d, %Y', 'basic': '%m/%d/%Y', 'date': '%B %d, %Y', 'date_at_time': '%B %d, %Y at %-I:%M %P',
                   'default': '%a, %b %d, %Y, %-I:%M %P %z', 'on_date': 'on %b %d, %Y', 'short_date': '%b %d, %Y'}.get(to_s(format), '%B %d, %Y')
            out = strftime(d, fmt)
            if self.shop.locale == 'ro':
                out = d.strftime('%-d ') + RO_MONTHS[d.month - 1] + d.strftime(' %Y')
            return out
        if fmt is None or to_s(fmt) == '':
            return v
        return strftime(d, to_s(fmt))

    # ---- json
    def f_json(self, ctx, v):
        def conv(x, depth=0):
            if depth > 6:
                return None
            x0 = x
            if isinstance(x, Sentinel):
                return x.num
            if isinstance(x, Drop):
                j = getattr(x, 'to_json', None)
                if j:
                    return conv(j(), depth + 1)
                lv = x.liquid_value()
                if lv is not None:
                    return conv(lv, depth + 1)
                items = x.liquid_items()
                if items is not None:
                    return [conv(i, depth + 1) for i in items]
                return None
            if isinstance(x, MethodLiteral) or x is MISSING:
                return None
            if isinstance(x, range):
                return list(x)
            if isinstance(x, (list, tuple)):
                return [conv(i, depth + 1) for i in x]
            if isinstance(x, dict):
                return {to_s(k): conv(val, depth + 1) for k, val in x.items()}
            if isinstance(x, (dt.datetime, dt.date)):
                return x.isoformat()
            return x0
        s = json.dumps(conv(v), ensure_ascii=False, separators=(',', ':'))
        return s.replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')

    # ---- translations
    def f_t(self, ctx, key, **kw):
        return self.shop.translate(ctx, to_s(key), kw)

    # ---- money
    def _money_in(self, ctx, v, name):
        if isinstance(v, Sentinel):
            return None, '@@%s:%s@@' % (name, v.name)
        if v is None or v is MISSING:
            return None, ''
        if isinstance(v, Drop) and v.kind == 'money':
            return v.liquid_value(), None
        if isinstance(v, str) and not re.match(r'^\s*-?\d+(\.\d+)?\s*$', v):
            ctx.env.record('warning', ctx.template_name, ctx.line, "money filter got a non-numeric string %r" % v[:40])
        return num(v), None

    def f_money(self, ctx, v):
        n, tok = self._money_in(ctx, v, 'money')
        return tok if tok is not None else format_money(n, self.shop.money_format)

    def f_unit_price_with_measurement(self, ctx, v, measurement=None):
        # Shopify: appends "/{reference_value}{reference_unit}" to a formatted unit price; the value is left out when it is 1
        price = to_s(v)
        if measurement is None:
            return price
        get = measurement.liquid_get if hasattr(measurement, 'liquid_get') else (lambda k: measurement.get(k) if isinstance(measurement, dict) else None)
        ref_value, ref_unit = get('reference_value'), get('reference_unit')
        ref = '' if ref_value in (None, 1, '1') else to_s(ref_value)
        return '%s/%s%s' % (price, ref, to_s(ref_unit) if ref_unit is not None else '')

    def f_money_with_currency(self, ctx, v):
        n, tok = self._money_in(ctx, v, 'money_wc')
        return tok if tok is not None else format_money(n, self.shop.money_with_currency_format)

    def f_money_without_currency(self, ctx, v):
        n, tok = self._money_in(ctx, v, 'money_nc')
        if tok is not None:
            return tok
        m = re.search(r'{{\s*\w+\s*}}', self.shop.money_format)
        return format_money(n, m.group(0) if m else '{{amount}}')

    def f_money_without_trailing_zeros(self, ctx, v):
        n, tok = self._money_in(ctx, v, 'money')
        if tok is not None:
            return tok
        s = format_money(n, self.shop.money_format)
        return re.sub(r'([.,])00(?!\d)', '', s)

    # ---- urls & assets
    def f_asset_url(self, ctx, v):
        return self.shop.asset_url(to_s(v))

    def f_asset_img_url(self, ctx, v, size=None):
        return self.shop.asset_url(to_s(v))

    def f_file_url(self, ctx, v):
        return self.shop.base + 'files/' + to_s(v)

    def f_file_img_url(self, ctx, v, size=None):
        return self.shop.base + 'files/' + to_s(v)

    def f_global_asset_url(self, ctx, v):
        return '//cdn.shopify.com/s/global/' + to_s(v)

    def f_shopify_asset_url(self, ctx, v):
        return '//cdn.shopify.com/s/shopify/' + to_s(v)

    def f_stylesheet_tag(self, ctx, v, media='all', preload=False):
        return '<link href="%s" rel="stylesheet" type="text/css" media="%s" />' % (esc(v), esc(media))

    def f_script_tag(self, ctx, v):
        return '<script src="%s" type="text/javascript"></script>' % esc(v)

    def f_preload_tag(self, ctx, v, **kw):
        a = kw.get('as') or ('style' if to_s(v).split('?')[0].endswith('.css') else 'script')
        return '<link href="%s" rel="preload" as="%s"%s>' % (esc(v), esc(a), attrs_html([(k, x) for k, x in kw.items() if k != 'as']))

    def f_link_to(self, ctx, text, url='', title=None, **kw):
        return '<a href="%s"%s>%s</a>' % (esc(url), attrs_html([('title', title)] + list(kw.items())), to_s(text))

    def f_within(self, ctx, url, collection=None):
        if not collection or not isinstance(collection, Drop):
            return url
        h = collection.liquid_get('handle')
        u = to_s(url)
        b = self.shop.base
        if h and u.startswith(b + 'products/'):
            return '%scollections/%s/%s' % (b, h, u[len(b):])
        return u

    def f_url_for_type(self, ctx, v):
        return self.shop.base + 'collections/types?q=' + urllib.parse.quote_plus(to_s(v))

    def f_url_for_vendor(self, ctx, v):
        return self.shop.base + 'collections/vendors?q=' + urllib.parse.quote_plus(to_s(v))

    def f_link_to_type(self, ctx, v, **kw):
        return '<a href="%s" title="%s">%s</a>' % (self.f_url_for_type(ctx, v), esc(v), esc(v))

    def f_link_to_vendor(self, ctx, v, **kw):
        return '<a href="%s" title="%s">%s</a>' % (self.f_url_for_vendor(ctx, v), esc(v), esc(v))

    def f_link_to_tag(self, ctx, label, tag=None):
        tag = tag if tag is not None else label
        return '<a title="Show products matching tag %s" href="%s">%s</a>' % (esc(tag), esc(self.shop.request_path + '/' + handleize(tag)), to_s(label))

    def f_link_to_add_tag(self, ctx, label, tag=None):
        return self.f_link_to_tag(ctx, label, tag)

    def f_link_to_remove_tag(self, ctx, label, tag=None):
        return '<a href="%s">%s</a>' % (esc(self.shop.request_path), to_s(label))

    def f_highlight_active_tag(self, ctx, tag, cls='active'):
        return '<span class="%s">%s</span>' % (esc(cls), to_s(tag))

    def f_sort_by(self, ctx, url, value=''):
        u = urllib.parse.urlsplit(to_s(url))
        q = dict(urllib.parse.parse_qsl(u.query))
        q['sort_by'] = to_s(value)
        return urllib.parse.urlunsplit((u.scheme, u.netloc, u.path, urllib.parse.urlencode(q), u.fragment))

    def f_weight_with_unit(self, ctx, grams, unit=None):
        g = num(grams)
        return '%s kg' % ('%g' % (g / 1000.0))

    # ---- media
    def _image_of(self, v):
        """Return ImageDrop for image-ish input (image, media, product, variant, url string)."""
        if isinstance(v, ImageUrl):
            return v.image
        if isinstance(v, Drop):
            k = v.kind
            if k == 'image':
                return v
            if k in ('media', 'video', 'external_video', 'model', 'generic_file'):
                p = v.liquid_get('preview_image')
                return p if p is not MISSING else None
            if k in ('product', 'variant', 'collection', 'article', 'line_item'):
                for key in ('featured_image', 'image'):
                    p = v.liquid_get(key)
                    if p not in (MISSING, None):
                        return p
                return None
        if isinstance(v, str) and v:
            return self.shop.image_from_url(v)
        return None

    def f_image_url(self, ctx, v, width=None, height=None, crop=None, format=None, pad_color=None):
        img = self._image_of(v)
        if img is None:
            if v is None or v is MISSING:
                raise LiquidError('invalid url input')
            raise LiquidError('image_url: unsupported input %s' % type(v).__name__)
        return ImageUrl(img, width, height)

    def f_img_url(self, ctx, v, size=None, **kw):
        img = self._image_of(v)
        if img is None:
            return '//cdn.shopify.com/s/images/admin/no-image-large.gif'
        w = None
        if size:
            m = re.match(r'(\d+)?x?(\d+)?', to_s(size))
            if m and m.group(1):
                w = int(m.group(1))
        return ImageUrl(img, w, None)

    def f_product_img_url(self, ctx, v, size=None):
        return self.f_img_url(ctx, v, size)

    def f_collection_img_url(self, ctx, v, size=None):
        return self.f_img_url(ctx, v, size)

    def f_article_img_url(self, ctx, v, size=None):
        return self.f_img_url(ctx, v, size)

    def _dims(self, img, rw, rh):
        W, H = num(img.liquid_get('width')) or 1200, num(img.liquid_get('height')) or 1500
        rw, rh = (num(rw) or None), (num(rh) or None)
        if rw and rh:
            return int(min(rw, W)), int(min(rh, H))
        if rw:
            w = min(rw, W)
            return int(w), int(round(w * H / W))
        if rh:
            h = min(rh, H)
            return int(round(h * W / H)), int(h)
        return int(W), int(H)

    def f_image_tag(self, ctx, v, **kw):
        if v is None or v is MISSING or v == '':
            raise LiquidError('image_tag: invalid input (nil)')
        if isinstance(v, ImageUrl):
            iu = v
        else:
            img = self._image_of(v)
            if img is None:
                raise LiquidError('image_tag: invalid input')
            iu = ImageUrl(img, None, None)
        img = iu.image
        w, h = self._dims(img, kw.pop('width', iu.req_w), kw.pop('height', iu.req_h))
        src = str(iu)
        widths = kw.pop('widths', None)
        srcset = kw.pop('srcset', MISSING)
        sizes = kw.pop('sizes', None)
        alt = kw.pop('alt', MISSING)
        if alt is MISSING:
            alt = img.liquid_get('alt') or ''
        preload = kw.pop('preload', None)
        W = num(img.liquid_get('width')) or w
        if srcset is MISSING:
            if widths:
                ws = [int(x) for x in re.findall(r'\d+', to_s(widths))]
            else:
                ws = [352, 832, 1200, 1920, 2560, 3840]
            ws = sorted(set(x for x in ws if x <= max(W, w)) or {w})
            srcset = ', '.join('%s %dw' % (src, x) for x in ws)
        pairs = [('src', src), ('alt', alt if alt is not None else ''), ('srcset', srcset or None), ('width', w), ('height', h)]
        for k, val in kw.items():
            pairs.append((k.replace('_', '-') if k.startswith('data_') else k, val))
        if sizes is not None:
            pairs.append(('sizes', sizes))
        out = '<img' + ''.join(' %s="%s"' % (k, esc(x)) for k, x in pairs if x is not None and x is not MISSING and x is not False and not (k == 'srcset' and x is None)) + '>'
        return out

    def f_image_tag_legacy(self, ctx, v, alt='', cls=None):
        return '<img src="%s" alt="%s"%s>' % (esc(v), esc(alt), attrs_html([('class', cls)]))

    def f_video_tag(self, ctx, v, *args, **kw):
        if not isinstance(v, Drop):
            raise LiquidError('video_tag: invalid input')
        sources = v.liquid_get('sources') or []
        poster = None
        pi = v.liquid_get('preview_image')
        size = kw.pop('image_size', None)
        if pi not in (None, MISSING):
            poster = str(ImageUrl(pi, None, None))
        cls = kw.pop('class', None)
        pairs = []
        for k in ('playsinline', 'autoplay', 'loop', 'muted', 'controls'):
            if k in kw:
                val = kw.pop(k)
                if truthy(val):
                    pairs.append((k, k))
        for k, val in kw.items():
            pairs.append((k, val))
        if cls:
            pairs.append(('class', cls))
        if poster:
            pairs.append(('poster', poster))
        out = '<video' + attrs_html(pairs) + '>'
        for s in sources:
            out += '<source src="%s" type="%s">' % (esc(s.liquid_get('url')), esc(s.liquid_get('mime_type')))
        if poster:
            out += '<img src="%s">' % esc(poster)
        return out + '</video>'

    def f_external_video_tag(self, ctx, v, **kw):
        if not isinstance(v, Drop):
            raise LiquidError('external_video_tag: invalid input')
        host, vid = v.liquid_get('host'), v.liquid_get('external_id')
        src = ('https://www.youtube.com/embed/%s?controls=1&enablejsapi=1&modestbranding=1&playsinline=1&rel=0' % vid) if host == 'youtube' else 'https://player.vimeo.com/video/%s' % vid
        return '<iframe frameborder="0" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen="allowfullscreen" src="%s" title="%s"%s></iframe>' % (esc(src), esc(v.liquid_get('alt') or ''), attrs_html(kw.items()))

    def f_external_video_url(self, ctx, v, **kw):
        host, vid = v.liquid_get('host'), v.liquid_get('external_id')
        return ('https://www.youtube.com/embed/%s' % vid) if host == 'youtube' else 'https://player.vimeo.com/video/%s' % vid

    def f_model_viewer_tag(self, ctx, v, **kw):
        if not isinstance(v, Drop):
            raise LiquidError('model_viewer_tag: invalid input')
        src = ''
        for s in v.liquid_get('sources') or []:
            if s.liquid_get('format') == 'glb':
                src = s.liquid_get('url')
        kw.pop('image_size', None)
        return '<model-viewer src="%s" camera-controls="true" data-shopify-feature="1.12" alt="%s"%s></model-viewer>' % (esc(src), esc(v.liquid_get('alt') or ''), attrs_html(kw.items()))

    def f_media_tag(self, ctx, v, **kw):
        k = v.kind if isinstance(v, Drop) else ''
        if k == 'video':
            return self.f_video_tag(ctx, v, **kw)
        if k == 'external_video':
            return self.f_external_video_tag(ctx, v)
        if k == 'model':
            return self.f_model_viewer_tag(ctx, v, **kw)
        kw.pop('image_size', None)
        return self.f_image_tag(ctx, self.f_image_url(ctx, v), **kw)

    def f_placeholder_svg_tag(self, ctx, v, cls=None):
        return placeholder_svg(to_s(v), cls)

    def f_payment_type_svg_tag(self, ctx, v, cls=None, **kw):
        cls = kw.get('class', cls)
        t = to_s(v)
        label, body = PAYMENT_SVG.get(t, (t.replace('_', ' ').title(), '<rect width="38" height="24" rx="3" fill="#fff"/><text x="19" y="15" font-size="7" text-anchor="middle">%s</text>' % esc(t)))
        return '<svg class="%s" xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 38 24" width="38" height="24" aria-labelledby="pi-%s"><title id="pi-%s">%s</title>%s</svg>' % (esc(cls or 'icon icon--full-color'), esc(t), esc(t), esc(label), body)

    def f_payment_type_img_url(self, ctx, v):
        return '//cdn.shopify.com/shopifycloud/storefront/assets/payment_icons/%s.svg' % to_s(v)

    def f_payment_button(self, ctx, form):
        label = 'Cumpără acum' if self.shop.locale == 'ro' else 'Buy it now'
        return ('<div data-shopify="payment-button" class="shopify-payment-button"><button class="shopify-payment-button__button '
                'shopify-payment-button__button--unbranded" type="button" data-dp-preview-disabled>%s</button></div>') % label

    def f_payment_terms(self, ctx, form):
        return ''

    def f_default_errors(self, ctx, errors):
        if not errors:
            return ''
        msgs = []
        if isinstance(errors, Drop):
            for f in errors.liquid_items() or []:
                msgs.append('%s %s' % (errors.data.get('translated_fields', {}).get(f, f), errors.data.get('messages', {}).get(f, '')))
        return '<div class="errors"><ul>%s</ul></div>' % ''.join('<li>%s</li>' % esc(m) for m in msgs)

    def f_default_pagination(self, ctx, paginate, next=None, previous=None, **kw):
        if not isinstance(paginate, Drop):
            return ''
        out = []
        prev = paginate.liquid_get('previous')
        if prev:
            out.append('<span class="prev"><a href="%s">%s</a></span>' % (esc(prev['url']), previous or '&laquo; Previous'))
        for p in paginate.liquid_get('parts') or []:
            if p['is_link']:
                out.append('<span class="page"><a href="%s">%s</a></span>' % (esc(p['url']), p['title']))
            elif to_s(p['title']) == to_s(paginate.liquid_get('current_page')):
                out.append('<span class="page current">%s</span>' % p['title'])
            else:
                out.append('<span class="deco">%s</span>' % p['title'])
        nxt = paginate.liquid_get('next')
        if nxt:
            out.append('<span class="next"><a href="%s">%s</a></span>' % (esc(nxt['url']), next or 'Next &raquo;'))
        return ' '.join(out)

    def f_time_tag(self, ctx, v, fmt=None, format=None, datetime=None):
        d = to_datetime(v)
        if d is None:
            return to_s(v)
        text = self.f_date(ctx, d, fmt, format=format if fmt is None else None) if (fmt or format) else self.f_date(ctx, d, None, format='date')
        iso = strftime(d.astimezone(dt.timezone.utc), datetime or '%Y-%m-%dT%H:%M:%SZ')
        return '<time datetime="%s">%s</time>' % (esc(iso), esc(text))

    def f_structured_data(self, ctx, v):
        j = getattr(v, 'structured', None)
        data = j() if j else {}
        return '<script type="application/ld+json">%s</script>' % json.dumps(data, ensure_ascii=False)

    def f_metafield_tag(self, ctx, v, **kw):
        if not isinstance(v, Drop):
            return ''
        val = v.liquid_get('value')
        t = to_s(v.liquid_get('type'))
        if t.startswith('list.'):
            return '<ul class="metafield-%s_array">%s</ul>' % (t.replace('list.', '').replace('_', '-'), ''.join('<li class="metafield-%s">%s</li>' % (t, esc(x)) for x in (val or [])))
        if t == 'boolean':
            return '<span class="metafield-boolean">%s</span>' % to_s(val)
        if t == 'multi_line_text_field':
            return '<span class="metafield-multi_line_text_field">%s</span>' % esc(val).replace('\n', '<br />')
        if t == 'url':
            return '<a href="%s" class="metafield-url">%s</a>' % (esc(val), esc(val))
        if t == 'rich_text_field':
            return '<div class="metafield-rich_text_field">%s</div>' % to_s(val)
        return '<span class="metafield-%s">%s</span>' % (esc(t.replace('_', '-')), esc(val))

    def f_metafield_text(self, ctx, v, **kw):
        if not isinstance(v, Drop):
            return ''
        val = v.liquid_get('value')
        if isinstance(val, list):
            return ', '.join(to_s(x) for x in val)
        return self.f_strip_html(ctx, to_s(val))

    def f_inline_asset_content(self, ctx, v):
        return self.shop.asset_text(to_s(v))

    def f_avatar(self, ctx, v, **kw):
        return ''

    def f_login_button(self, ctx, v, **kw):
        return ''

    def f_customer_login_link(self, ctx, v):
        return '<a href="%saccount/login" id="customer_login_link">%s</a>' % (self.shop.base, to_s(v))

    def f_customer_logout_link(self, ctx, v):
        return '<a href="%saccount/logout" id="customer_logout_link">%s</a>' % (self.shop.base, to_s(v))

    def f_customer_register_link(self, ctx, v):
        return '<a href="%saccount/register" id="customer_register_link">%s</a>' % (self.shop.base, to_s(v))

    def f_currency_selector(self, ctx, v=None, **kw):
        return '<select name="currency"><option value="RON" selected="selected">RON</option></select>'

    def f_item_count_for_variant(self, ctx, cart, variant_id):
        return 0

    def f_line_items_for(self, ctx, cart, obj):
        return []

    # ---- fonts
    # Shopify-library faces that Google Fonts also serves: the static preview loads them from there
    GOOGLE_FONTS = {'Cormorant': 'Cormorant:wght@400;500;600'}

    def f_font_face(self, ctx, font, font_display=None):
        if not isinstance(font, Drop):
            return ''
        fam = font.liquid_get('family')
        if fam in self.GOOGLE_FONTS:
            return '@import url("https://fonts.googleapis.com/css2?family=%s&display=swap");' % self.GOOGLE_FONTS[fam]
        return '@font-face {\n  font-family: %s;\n  font-weight: %s;\n  font-style: %s;\n  %ssrc: local("%s");\n}' % (
            fam, font.liquid_get('weight'), font.liquid_get('style'), ('font-display: %s;\n  ' % font_display) if font_display else '', fam)

    def f_font_url(self, ctx, font, fmt='woff2'):
        return ''

    def f_font_modify(self, ctx, font, prop='', value=''):
        if not isinstance(font, Drop):
            return None
        d = dict(font.data)
        if prop == 'weight':
            w = to_s(value)
            base = int(d.get('weight', 400))
            if w.startswith(('+', '-')):
                base = base + int(w)
            elif w == 'bold':
                base = 700
            elif w == 'normal':
                base = 400
            elif w in ('bolder', 'lighter'):
                base = base + (300 if w == 'bolder' else -300)
            else:
                base = int(num(w)) or base
            d['weight'] = max(100, min(900, base))
        elif prop == 'style':
            d['style'] = to_s(value)
        return Obj('font', d, text=to_s(d.get('family')))

    # ---- colors
    def _c(self, v):
        if isinstance(v, Drop) and v.kind == 'color':
            v = v.liquid_value()
        c = parse_color(v)
        if c is None:
            raise LiquidError('invalid color %r' % to_s(v)[:30])
        return c

    def f_color_to_rgb(self, ctx, v):
        return color_rgb_str(self._c(v))

    def f_color_to_hex(self, ctx, v):
        return color_hex(self._c(v))

    def f_color_to_hsl(self, ctx, v):
        c = self._c(v)
        h, s, l = color_hsl(c)
        if c[3] < 1:
            return 'hsla(%d, %d%%, %d%%, %s)' % (round(h), round(s), round(l), c[3])
        return 'hsl(%d, %d%%, %d%%)' % (round(h), round(s), round(l))

    def f_color_extract(self, ctx, v, comp=''):
        c = self._c(v)
        h, s, l = color_hsl(c)
        return {'red': c[0], 'green': c[1], 'blue': c[2], 'alpha': c[3], 'hue': round(h), 'saturation': round(s), 'lightness': round(l)}.get(to_s(comp))

    def f_color_brightness(self, ctx, v):
        return round(brightness(self._c(v)), 2)

    def f_color_modify(self, ctx, v, comp='', value=0):
        c = self._c(v)
        comp, value = to_s(comp), num(value)
        if comp in ('red', 'green', 'blue'):
            c[['red', 'green', 'blue'].index(comp)] = max(0, min(255, value))
            return color_out(v, c)
        if comp == 'alpha':
            c[3] = max(0.0, min(1.0, float(value)))
            return color_rgb_str(c)
        h, s, l = color_hsl(c)
        if comp == 'hue':
            h = value
        elif comp == 'saturation':
            s = value
        elif comp == 'lightness':
            l = value
        return color_out(v, color_from_hsl(h, s, l, c[3]))

    def _hsl_shift(self, v, ds=0, dl=0):
        c = self._c(v)
        h, s, l = color_hsl(c)
        return color_out(v, color_from_hsl(h, s + ds, l + dl, c[3]))

    def f_color_lighten(self, ctx, v, amt=0):
        return self._hsl_shift(v, dl=num(amt))

    def f_color_darken(self, ctx, v, amt=0):
        return self._hsl_shift(v, dl=-num(amt))

    def f_color_saturate(self, ctx, v, amt=0):
        return self._hsl_shift(v, ds=num(amt))

    def f_color_desaturate(self, ctx, v, amt=0):
        return self._hsl_shift(v, ds=-num(amt))

    def f_color_mix(self, ctx, v, other='', weight=50):
        a, b = self._c(v), self._c(other)
        w = num(weight) / 100
        c = [a[i] * w + b[i] * (1 - w) for i in range(3)] + [a[3] * w + b[3] * (1 - w)]
        return color_rgb_str([int(round(x)) for x in c[:3]] + [c[3]]) if c[3] < 1 else color_out(v, c)

    def f_color_contrast(self, ctx, v, other=''):
        la, lb = luminance(self._c(v)), luminance(self._c(other))
        hi, lo = max(la, lb), min(la, lb)
        return round((hi + 0.05) / (lo + 0.05), 1)

    def f_color_difference(self, ctx, v, other=''):
        a, b = self._c(v), self._c(other)
        return int(sum(max(a[i], b[i]) - min(a[i], b[i]) for i in range(3)))

    def f_brightness_difference(self, ctx, v, other=''):
        return int(round(abs(brightness(self._c(v)) - brightness(self._c(other)))))

    def f_hex_to_rgba(self, ctx, v, alpha=1):
        c = self._c(v)
        return 'rgba(%d,%d,%d,%s)' % (c[0], c[1], c[2], to_s(alpha))


class ImageUrl(str):
    """Return value of image_url: prints as the URL, remembers the image + requested size."""

    def __new__(cls, image, w, h):
        s = str.__new__(cls, to_s(image.liquid_get('src')))
        s.image, s.req_w, s.req_h = image, w, h
        return s


# =========================================================================== objects

class SettingsDrop(Obj):
    """section.settings / block.settings / settings: warns when the theme reads an id the schema lacks."""

    def __init__(self, kind, values, known, owner):
        super().__init__(kind, values)
        self.known = set(known)
        self.owner = owner

    def liquid_get(self, key):
        v = super().liquid_get(key)
        if v is MISSING and to_s(key) in self.known:
            return None
        return v

    def to_json(self):
        return {k: (v.to_json() if hasattr(v, 'to_json') else v) for k, v in self.data.items()}


class MetafieldsDrop(Drop):
    kind = 'metafields'

    def __init__(self, ns):
        self.ns = ns  # {namespace: {key: MetafieldDrop}}

    def liquid_get(self, key):
        return NamespaceDrop(self.ns.get(to_s(key), {}))


class NamespaceDrop(Drop):
    kind = 'metafield_namespace'

    def __init__(self, d):
        self.d = d

    def liquid_get(self, key):
        return self.d.get(to_s(key))  # missing metafield = nil, never an error

    def liquid_blank(self):
        return not self.d

    def to_json(self):
        return {k: v.liquid_get('value') for k, v in self.d.items()}


def metafield(value, mtype):
    text = to_s(value) if not isinstance(value, dict) else json.dumps(value)
    return Obj('metafield', {'value': value, 'type': mtype, 'list?': mtype.startswith('list.')}, text=text,
               blank=is_blank(value))


class Shop:
    """Builds every Shopify object from preview data and renders pages through liquid.Environment."""

    def __init__(self, theme_dir, data, base='/', origin='https://example.com', env=None, locale='ro'):
        import liquid
        self.liquid = liquid
        self.theme = theme_dir
        self.data = data
        self.base = base if base.endswith('/') else base + '/'
        self.root_url = self.base.rstrip('/') or '/'
        self.origin = origin.rstrip('/')
        self.locale = locale
        self.request_path = self.base
        self.env = env or liquid.Environment()
        self.env.loader = self._load
        self.filters = Filters(self)
        self.env.filters = self.filters.table()
        self.env.hooks.update({
            'lookup': self.lookup, 'output': self.output, 'undefined': self.undefined,
            'section': self.hook_static_section, 'sections': self.hook_section_group, 'form': self.hook_form,
            'paginate': self.hook_paginate, 'content_for': self.hook_content_for,
        })
        self.money_format = data.SHOP['money_format']
        self.money_with_currency_format = data.SHOP['money_with_currency_format']
        self.asset_hashes = {}
        self.locales = {}
        for name, lang in (('ro.json', 'ro'), ('en.default.json', 'en')):
            p = os.path.join(theme_dir, 'locales', name)
            if os.path.exists(p):
                with open(p, encoding='utf-8') as f:
                    self.locales[lang] = json.load(f)
        self.page_section_ids = {}
        self.undefined_seen = set()
        self._ids = iter(range(1, 10 ** 6))
        self._build_catalog()
        self.settings_schema = self._json('config/settings_schema.json') or []
        self.settings = self._theme_settings()

    # ---------------------------------------------------------------- files
    def _load(self, name):
        p = os.path.join(self.theme, name)
        if not os.path.exists(p):
            return None
        with open(p, encoding='utf-8') as f:
            return f.read()

    def _json(self, name):
        src = self._load(name)
        if src is None:
            return None
        src = re.sub(r'^\s*/\*.*?\*/', '', src, flags=re.S)
        try:
            return json.loads(src)
        except ValueError as e:
            self.env.record('error', name, 0, 'Invalid JSON: %s' % e)
            return None

    def asset_url(self, name):
        p = os.path.join(self.theme, 'assets', name)
        if name not in self.asset_hashes:
            if os.path.exists(p):
                with open(p, 'rb') as f:
                    self.asset_hashes[name] = hashlib.md5(f.read()).hexdigest()[:10]
            else:
                self.asset_hashes[name] = None
        h = self.asset_hashes[name]
        if h is None:
            self.env.record('error', self.env_ctx_file(), 0, "asset_url: assets/%s does not exist" % name)
            return self.base + 'assets/' + name
        return '%sassets/%s?v=%s' % (self.base, name, h)

    def env_ctx_file(self):
        return getattr(self, '_cur_file', '?')

    def asset_text(self, name):
        p = os.path.join(self.theme, 'assets', name)
        if os.path.exists(p):
            with open(p, encoding='utf-8') as f:
                return f.read()
        return ''

    def url(self, path):
        """Shopify path ('/products/x') -> base-aware URL."""
        if not path:
            return path
        if path.startswith('//') or re.match(r'^[a-z]+:', path) or path.startswith('#'):
            return path
        if path.startswith(self.base) or path == self.root_url:
            return path
        if path == '/':
            return self.root_url
        if path.startswith('/'):
            return self.base + path[1:]
        return path

    def new_id(self, base=10000000000):
        return base + next(self._ids)

    # ---------------------------------------------------------------- catalog
    def image(self, d, pid=None, pos=1):
        iid = self.new_id(30000000000)
        o = Obj('image', {
            'src': d['src'], 'url': d['src'], 'width': d['w'], 'height': d['h'], 'alt': d.get('alt') or '',
            'aspect_ratio': round(d['w'] / d['h'], 4), 'id': iid, 'media_type': 'image', 'position': pos,
            'product_id': pid, 'variants': [], 'attached_to_variant?': False,
            'presentation': {'focal_point': {'x': 50, 'y': 50}},
        }, text=d['src'])
        o.data['preview_image'] = o
        o.to_json = lambda o=o: {'id': o['id'], 'src': o['src'], 'width': o['width'], 'height': o['height'], 'alt': o['alt'], 'aspect_ratio': o['aspect_ratio'], 'position': o['position']}
        return o

    def _files_handles(self):
        files = getattr(self.data, 'FILES', {})
        by = {name: self.image({'src': u, 'w': w, 'h': h, 'alt': alt}) for name, (u, w, h, alt) in files.items()}
        return Handles('images', by, list(by.values()), self.env)

    def image_from_url(self, url):
        return self.image({'src': url, 'w': 1200, 'h': 1500, 'alt': ''})

    def video(self, d, pos=1):
        vid = self.new_id(40000000000)
        src = Obj('video_source', {'format': 'mp4', 'mime_type': 'video/mp4', 'url': d['src'], 'width': d['w'], 'height': d['h']}, text=d['src'])
        poster = self.image({'src': poster_data_uri(d['w'], d['h']), 'w': d['w'], 'h': d['h'], 'alt': d.get('alt') or ''})
        o = Obj('video', {
            'id': vid, 'media_type': 'video', 'alt': d.get('alt') or '', 'sources': [src], 'preview_image': poster,
            'aspect_ratio': round(d['w'] / d['h'], 4), 'position': pos, 'duration': None, 'width': d['w'], 'height': d['h'],
        }, text=d['src'])
        o.to_json = lambda o=o: {'id': o['id'], 'media_type': 'video', 'alt': o['alt'], 'sources': [{'url': d['src'], 'mime_type': 'video/mp4', 'format': 'mp4'}]}
        return o

    def money(self, cents):
        return cents

    def _build_catalog(self):
        D = self.data
        self.products = {}
        self.variants = {}
        for i, p in enumerate(D.PRODUCTS):
            self.products[p['handle']] = self._product(p, i)
        self.collections = {}
        for c in D.COLLECTIONS:
            self.collections[c['handle']] = self._collection(c)
        for h, prod in self.products.items():
            prod.data['collections'] = [c for c in self.collections.values() if prod in c.data['products'] and c.data['handle'] != 'all']
        self.pages = {pg['handle']: self._page(pg) for pg in D.PAGES}
        self.blog = self._blog(D.BLOG)
        self.policies = [self._policy(*p) for p in D.POLICIES]
        self.linklists = {h: self._linklist(h, t, links) for h, (t, links) in D.LINKLISTS.items()}
        self.preview_media = {}
        for k, m in D.PREVIEW_MEDIA.items():
            self.preview_media[k] = self.image(m) if m['type'] == 'image' else self.video(m)

    def _product(self, p, idx):
        pid = 8000000000000 + idx * 1000
        handle = p['handle']
        url = self.url('/products/' + handle)
        media = []
        for pos, m in enumerate(p['media'], 1):
            media.append(self.image(m, pid, pos) if m['type'] == 'image' else self.video(m, pos))
        images = [m for m in media if m.kind == 'image']
        prod = Obj('product', {}, text=p['title'])
        variants = []
        for vi, (opts, sku, mi) in enumerate(p['variants']):
            vid = 46000000000000 + idx * 1000 + vi
            title = ' / '.join(opts) if opts else 'Default Title'
            fm = media[mi] if mi is not None and mi < len(media) else None
            v = Obj('variant', {
                'id': vid, 'title': title, 'options': list(opts) if opts else ['Default Title'],
                'option1': (opts[0] if opts else 'Default Title'), 'option2': None, 'option3': None,
                'price': p['price'], 'compare_at_price': None, 'available': True, 'sku': sku, 'barcode': '',
                'inventory_management': None, 'inventory_policy': 'deny', 'inventory_quantity': 1,
                'featured_media': fm, 'featured_image': fm if fm is not None and fm.kind == 'image' else None,
                'image': fm if fm is not None and fm.kind == 'image' else None,
                'requires_shipping': True, 'taxable': True, 'weight': 0, 'weight_unit': 'kg', 'weight_in_unit': 0,
                'url': url + '?variant=%d' % vid, 'product': prod, 'metafields': MetafieldsDrop({}), 'incoming': False,
                'next_incoming_date': None, 'matched': True, 'selected': False, 'unit_price': None, 'store_availabilities': [],
                'requires_selling_plan': False, 'selling_plan_allocations': [], 'quantity_rule': {'min': 1, 'max': None, 'increment': 1},
            }, text=title, value=None)
            v.to_json = (lambda v=v: {
                'id': v['id'], 'title': v['title'], 'option1': v['option1'], 'option2': None, 'option3': None, 'sku': v['sku'],
                'requires_shipping': True, 'taxable': True, 'featured_image': v['featured_image'].to_json() if v['featured_image'] else None,
                'available': v['available'], 'name': '%s - %s' % (p['title'], v['title']), 'public_title': v['title'] if opts else None,
                'options': v['options'], 'price': v['price'], 'weight': 0, 'compare_at_price': None, 'inventory_management': None,
                'barcode': '', 'featured_media': {'id': v['featured_media']['id']} if v['featured_media'] else None,
                'requires_selling_plan': False, 'selling_plan_allocations': []})
            variants.append(v)
            self.variants[vid] = (v, prod)
        has_default = not p['options']
        selected = next((v for v in variants if v['available']), variants[0])
        options_with_values = []
        for oi, oname in enumerate(p['options']):
            vals = []
            for v in variants:
                val = v['options'][oi]
                if not any(to_s(x) == val for x in vals):
                    ov = Obj('option_value', {'name': val, 'id': self.new_id(50000000000), 'available': True,
                                              'selected': selected['options'][oi] == val, 'swatch': None,
                                              'variant': v, 'product_url': url + '?variant=%d' % v['id']}, text=val, value=val)
                    vals.append(ov)
            options_with_values.append(Obj('option', {'name': oname, 'position': oi + 1, 'selected_value': selected['options'][oi], 'values': vals}, text=oname))
        mf = {}
        for k, val in p.get('metafields', {}).items():
            mtype = 'boolean' if isinstance(val, bool) else ('json' if isinstance(val, dict) else 'single_line_text_field')
            mf[k] = metafield(val, mtype)
        prices = [v['price'] for v in variants]
        prod.data.update({
            'id': pid, 'handle': handle, 'title': p['title'], 'url': url, 'vendor': 'don piton', 'type': p['type'],
            'description': p['description'], 'content': p['description'], 'tags': p['tags'],
            'price': min(prices), 'price_min': min(prices), 'price_max': max(prices), 'price_varies': len(set(prices)) > 1,
            'compare_at_price': None, 'compare_at_price_min': 0, 'compare_at_price_max': 0, 'compare_at_price_varies': False,
            'available': any(v['available'] for v in variants), 'variants': variants, 'variants_count': len(variants),
            'has_only_default_variant': has_default, 'options': list(p['options']) or ['Title'],
            'options_with_values': options_with_values,
            'options_by_name': {o['name']: o for o in options_with_values},
            'media': media, 'images': images,
            'featured_media': media[0] if media else None,
            'featured_image': images[0] if images else None,
            'selected_variant': None, 'selected_or_first_available_variant': selected,
            'first_available_variant': selected,
            'metafields': MetafieldsDrop({'donpiton': mf}),
            'created_at': p['created_at'], 'published_at': p['created_at'], 'template_suffix': None,
            'requires_selling_plan': False, 'selling_plan_groups': [], 'selected_selling_plan': None,
            'selected_or_first_available_selling_plan_allocation': None, 'gift_card?': False, 'rating': None,
            'quantity_price_breaks_configured?': False, 'category': None, 'collections': [], 'object_type': 'product',
        })
        prod.to_json = (lambda prod=prod: {
            'id': prod['id'], 'title': prod['title'], 'handle': prod['handle'], 'description': prod['description'],
            'published_at': prod['published_at'], 'created_at': prod['created_at'], 'vendor': prod['vendor'],
            'type': prod['type'], 'tags': prod['tags'], 'price': prod['price'], 'price_min': prod['price_min'],
            'price_max': prod['price_max'], 'available': prod['available'], 'price_varies': prod['price_varies'],
            'compare_at_price': None, 'compare_at_price_min': 0, 'compare_at_price_max': 0, 'compare_at_price_varies': False,
            'variants': [v.to_json() for v in prod['variants']], 'images': [i['src'] for i in prod['images']],
            'featured_image': prod['featured_image']['src'] if prod['featured_image'] else None,
            'options': [{'name': o['name'], 'position': o['position'], 'values': [to_s(x) for x in o['values']]} for o in prod['options_with_values']],
            'media': [m.to_json() for m in prod['media']], 'requires_selling_plan': False, 'selling_plan_groups': [],
            'content': prod['content'], 'url': prod['url']})
        prod.search_text = fold(' '.join([p['title'], self.filters.f_strip_html(None, p['description']), p['type'], 'don piton', ' '.join(p['tags'])] + [v['title'] for v in variants]))
        return prod

    def _collection(self, c):
        prods = [self.products[h] for h in c['products']]
        cid = self.new_id(600000000000)
        col = Obj('collection', {
            'id': cid, 'handle': c['handle'], 'title': c['title'], 'description': c['description'],
            'url': self.url('/collections/' + c['handle']), 'products': prods, 'products_count': len(prods),
            'all_products_count': len(prods), 'image': None, 'featured_image': None,
            'template_suffix': c.get('template_suffix'), 'sort_by': None, 'default_sort_by': 'manual',
            'sort_options': self._sort_options(), 'tags': sorted({t for p in prods for t in p['tags']}),
            'all_tags': sorted({t for p in prods for t in p['tags']}), 'all_types': sorted({p['type'] for p in prods}),
            'all_vendors': ['don piton'], 'current_type': None, 'current_vendor': None,
            'metafields': MetafieldsDrop({}), 'published_at': '2026-11-20T10:00:00+02:00',
            'next_product': None, 'previous_product': None,
        }, text=c['title'])
        col.data['filters'] = lambda col=col: self._filters(col.data['url'], col.data['products'])
        col.to_json = lambda col=col: {'id': col['id'], 'handle': col['handle'], 'title': col['title'], 'description': col['description'], 'products_count': col['products_count'], 'url': col['url']}
        return col

    def _sort_options(self):
        if self.locale == 'ro':
            opts = [('manual', 'Recomandate'), ('best-selling', 'Cele mai vândute'), ('title-ascending', 'Alfabetic, A–Z'),
                    ('title-descending', 'Alfabetic, Z–A'), ('price-ascending', 'Preț, crescător'), ('price-descending', 'Preț, descrescător'),
                    ('created-ascending', 'Dată, de la vechi la nou'), ('created-descending', 'Dată, de la nou la vechi')]
        else:
            opts = [('manual', 'Featured'), ('best-selling', 'Best selling'), ('title-ascending', 'Alphabetically, A–Z'),
                    ('title-descending', 'Alphabetically, Z–A'), ('price-ascending', 'Price, low to high'), ('price-descending', 'Price, high to low'),
                    ('created-ascending', 'Date, old to new'), ('created-descending', 'Date, new to old')]
        return [Obj('sort_option', {'value': v, 'name': n}, text=n) for v, n in opts]

    def _filters(self, url, products):
        """Search & Discovery-style filters: availability, price, colour."""
        def fv(label, value, count, param):
            q = urllib.parse.urlencode({param: value})
            return Obj('filter_value', {'label': label, 'value': value, 'count': count, 'active': False, 'param_name': param,
                                        'url_to_add': url + '?' + q, 'url_to_remove': url, 'url_to_toggle': url + '?' + q,
                                        'display': None, 'image': None, 'swatch': None}, text=label)
        avail = sum(1 for p in products if p['available'])
        ro = self.locale == 'ro'
        f_av = Obj('filter', {'label': 'Disponibilitate' if ro else 'Availability', 'type': 'list', 'param_name': 'filter.v.availability', 'presentation': 'text',
                              'values': [fv('În stoc' if ro else 'In stock', '1', avail, 'filter.v.availability'), fv('Stoc epuizat' if ro else 'Out of stock', '0', len(products) - avail, 'filter.v.availability')],
                              'active_values': [], 'inactive_values': [], 'url_to_remove': url, 'operator': 'OR'})
        f_av.data['inactive_values'] = f_av.data['values']
        pmax = max([p['price_max'] for p in products] or [0])
        f_pr = Obj('filter', {'label': 'Preț' if ro else 'Price', 'type': 'price_range', 'param_name': 'filter.v.price', 'presentation': None,
                              'min_value': Obj('filter_value', {'param_name': 'filter.v.price.gte', 'value': None}, text=''),
                              'max_value': Obj('filter_value', {'param_name': 'filter.v.price.lte', 'value': None}, text=''),
                              'range_max': pmax, 'values': [], 'active_values': [], 'inactive_values': [], 'url_to_remove': url})
        colours = {}
        for p in products:
            if 'Culoare' in p['options']:
                for v in p['options_with_values'][0]['values']:
                    colours[to_s(v)] = colours.get(to_s(v), 0) + 1
        out = [f_av, f_pr]
        if colours:
            vals = [fv(k, k, n, 'filter.v.option.culoare') for k, n in sorted(colours.items())]
            out.append(Obj('filter', {'label': 'Culoare', 'type': 'list', 'param_name': 'filter.v.option.culoare', 'presentation': 'text',
                                      'values': vals, 'active_values': [], 'inactive_values': vals, 'url_to_remove': url, 'operator': 'OR'}))
        return out

    def _page(self, pg):
        return Obj('page', {'id': self.new_id(100000000), 'handle': pg['handle'], 'title': pg['title'], 'content': pg['content'],
                            'url': self.url('/pages/' + pg['handle']), 'template_suffix': pg.get('template_suffix'),
                            'author': 'don piton', 'published_at': '2026-11-20T10:00:00+02:00', 'metafields': MetafieldsDrop({}),
                            'object_type': 'page'},
                   text=pg['title'])

    def _blog(self, b):
        blog = Obj('blog', {}, text=b['title'])
        burl = self.url('/blogs/' + b['handle'])
        arts = []
        for a in b['articles']:
            art = Obj('article', {
                'id': self.new_id(500000000), 'handle': a['handle'], 'title': a['title'], 'author': a['author'],
                'content': a['content'], 'excerpt': a['excerpt'], 'excerpt_or_content': a['excerpt'] or a['content'],
                'published_at': a['published_at'], 'created_at': a['published_at'], 'updated_at': a['published_at'],
                'tags': a['tags'], 'url': burl + '/' + a['handle'], 'image': self.image(a['image']) if a.get('image') else None,
                'comments': [], 'comments_count': 0, 'comments_enabled?': False, 'moderated?': False,
                'comment_post_url': burl + '/' + a['handle'] + '/comments', 'metafields': MetafieldsDrop({}),
                'template_suffix': None, 'user': None, 'object_type': 'article',
            }, text=a['title'])
            art.search_text = fold(a['title'] + ' ' + self.filters.f_strip_html(None, a['content']) + ' ' + ' '.join(a['tags']))
            arts.append(art)
        blog.data.update({'id': self.new_id(90000000), 'handle': b['handle'], 'title': b['title'], 'url': burl,
                          'articles': arts, 'articles_count': len(arts), 'all_tags': sorted({t for a in arts for t in a['tags']}),
                          'tags': sorted({t for a in arts for t in a['tags']}), 'comments_enabled?': False, 'moderated?': False,
                          'metafields': MetafieldsDrop({}), 'template_suffix': None, 'next_article': None, 'previous_article': None})
        return blog

    def _policy(self, key, handle, title):
        return Obj('policy', {'id': self.new_id(70000000), 'title': title, 'body': self.data.POLICY_BODY,
                              'url': self.url('/policies/' + handle), 'handle': handle, 'key': key}, text=title)

    def _links(self, links):
        ll = []
        for item in links:
            t, u = item[0], item[1]
            kids = self._links(item[2]) if len(item) > 2 else []
            target = u.split('?')[0]
            typ = 'collection_link' if '/collections/' in u else 'page_link' if '/pages/' in u else 'blog_link' if '/blogs/' in u else 'http_link'
            link = Obj('link', {'title': t, 'url': self.url(u), 'type': typ, 'handle': handleize(t), 'links': kids, 'levels': 1 if kids else 0,
                                'object': None, 'active': False, 'current': False, 'child_active': False, 'child_current': False}, text=t)
            link.target = self.url(target)
            ll.append(link)
        return ll

    def _linklist(self, handle, title, links):
        ll = self._links(links)
        levels = 2 if any(l['links'] for l in ll) else 1
        return Obj('linklist', {'handle': handle, 'title': title, 'links': ll, 'levels': levels}, text=title)

    # ---------------------------------------------------------------- settings
    def convert_setting(self, stype, val, where):
        if val is None:
            return None
        if stype in ('checkbox',):
            return bool(val)
        if stype in ('number', 'range'):
            if val == '' or val is None:
                return None
            return val if is_number(val) else num(val)
        if stype == 'url':
            v = to_s(val)
            if v.startswith('shopify://'):
                m = re.match(r'shopify://(\w+)/(.+)$', v)
                if m:
                    kind, h = m.groups()
                    return self.url({'collections': '/collections/', 'products': '/products/', 'pages': '/pages/', 'blogs': '/blogs/'}.get(kind, '/') + h)
            return self.url(v) if v else None
        if stype in ('image_picker',):
            if not val:
                return None
            v = to_s(val)
            if v.startswith('preview://'):
                return self.preview_media.get(v[10:])
            if v.startswith('http'):
                return self.image_from_url(v)
            if v.startswith('shopify://shop_images/'):
                f = getattr(self.data, 'FILES', {}).get(v[len('shopify://shop_images/'):])
                if f:
                    return self.image({'src': f[0], 'w': f[1], 'h': f[2], 'alt': f[3]})
            self.env.record('notice', where, 0, 'image_picker value %s has no preview image (rendered as empty)' % v)
            return None
        if stype == 'video':
            if not val:
                return None
            v = to_s(val)
            if v.startswith('preview://'):
                return self.preview_media.get(v[10:])
            self.env.record('notice', where, 0, 'video value %s has no preview file (rendered as empty)' % v)
            return None
        if stype == 'video_url':
            if not val:
                return None
            v = to_s(val)
            m = re.search(r'(?:youtu\.be/|v=)([\w-]+)', v)
            if m:
                return Obj('video_url', {'id': m.group(1), 'type': 'youtube'}, text=v)
            m = re.search(r'vimeo\.com/(\d+)', v)
            if m:
                return Obj('video_url', {'id': m.group(1), 'type': 'vimeo'}, text=v)
            return Obj('video_url', {'id': None, 'type': None}, text=v)
        if stype == 'product':
            if not val:
                return None
            p = self.products.get(to_s(val))
            if p is None:
                self.env.record('notice', where, 0, "product setting points to unknown handle '%s'" % val)
            return p
        if stype == 'collection':
            if not val:
                return None
            return self.collections.get(to_s(val))
        if stype == 'page':
            return self.pages.get(to_s(val)) if val else None
        if stype == 'blog':
            return self.blog if val == self.blog['handle'] else None
        if stype == 'article':
            return None
        if stype == 'link_list':
            if not val:
                return None
            return self.linklists.get(to_s(val)) or Obj('linklist', {'handle': val, 'title': val, 'links': [], 'levels': 0}, text=val)
        if stype == 'product_list':
            return [self.products[h] for h in (val or []) if h in self.products]
        if stype == 'collection_list':
            return [self.collections[h] for h in (val or []) if h in self.collections]
        if stype == 'color':
            return ColorDrop(val) if val else None
        if stype == 'font_picker':
            fam = to_s(val).rsplit('_', 1)[0].replace('_', ' ').title()
            return Obj('font', {'family': fam, 'weight': int(to_s(val).rsplit('_n', 1)[-1] or 4) * 100 if '_n' in to_s(val) else 400, 'style': 'normal',
                                'fallback_families': 'serif' if fam in ('Cormorant',) else 'sans-serif',
                                'system?': False, 'baseline_ratio': 0.1, 'variants': []}, text=fam)
        return val

    def build_settings(self, schema_settings, values, kind, where):
        known = []
        out = {}
        for s in schema_settings or []:
            sid = s.get('id')
            if not sid:
                continue
            known.append(sid)
            v = values.get(sid, s.get('default')) if values is not None else s.get('default')
            if sid in (values or {}) and values[sid] is None:
                v = None
            out[sid] = self.convert_setting(s.get('type'), v, where)
        for k, v in (values or {}).items():
            if k not in known:
                self.env.record('warning', where, 0, "%s value '%s' is set in JSON but not defined in the schema" % (kind, k))
        return SettingsDrop(kind, out, known, where)

    def _theme_settings(self):
        sd = self._json('config/settings_data.json') or {}
        cur = sd.get('current', {})
        if isinstance(cur, str):
            cur = (sd.get('presets') or {}).get(cur, {})
        values = dict(cur)
        values.update(self.data.SETTINGS_OVERRIDES)
        settings = []
        for grp in self.settings_schema:
            settings.extend(grp.get('settings', []))
        drop = self.build_settings(settings, {k: v for k, v in values.items() if k != 'sections'}, 'settings', 'config/settings_schema.json')
        self.static_section_data = cur.get('sections', {}) if isinstance(cur, dict) else {}
        return drop

    # ---------------------------------------------------------------- translations
    def plural_key(self, n):
        n = to_value(n)
        if not is_number(n):
            return 'other'
        if self.locale == 'ro':
            if n == 1 and float(n).is_integer():
                return 'one'
            if not float(n).is_integer() or n == 0 or (n != 1 and 1 <= int(n) % 100 <= 19):
                return 'few'
            return 'other'
        return 'one' if n == 1 else 'other'

    def translate(self, ctx, key, kw):
        def find(lang):
            cur = self.locales.get(lang, {})
            for part in key.split('.'):
                if not isinstance(cur, dict) or part not in cur:
                    return None
                cur = cur[part]
            return cur
        val = find(self.locale)
        if val is None and self.locale != 'en':
            val = find('en')
        file = ctx.template_name if ctx else '?'
        line = ctx.line if ctx else 0
        if val is None:
            self.env.record('error', file, line, "Translation missing: %s.%s" % (self.locale, key))
            return 'Translation missing: %s.%s' % (self.locale, key)
        if isinstance(val, dict):
            if 'count' in kw and set(val) & {'one', 'few', 'other', 'zero', 'many', 'two'}:
                cat = self.plural_key(kw['count'])
                if cat not in val:
                    self.env.record('warning', file, line, "Translation %s.%s has no '%s' plural form (used 'other')" % (self.locale, key, cat))
                    cat = 'other'
                val = val.get(cat, '')
            else:
                self.env.record('error', file, line, "Translation %s.%s is a group, not a string" % (self.locale, key))
                return ''
        s = to_s(val)
        html_key = key.endswith('_html') or key.split('.')[-1] == 'html'

        def rep(m):
            name = m.group(1)
            if name not in kw:
                self.env.record('warning', file, line, "Translation %s.%s expects '{{ %s }}' but it was not passed" % (self.locale, key, name))
                return ''
            v = to_s(kw[name])
            return v if html_key else esc(v)
        if not html_key:
            parts = re.split(r'({{\s*\w+\s*}})', s)
            return ''.join(rep(re.match(r'{{\s*(\w+)\s*}}', p)) if p.startswith('{{') else esc(p) for p in parts)
        return re.sub(r'{{\s*(\w+)\s*}}', rep, s)

    # ---------------------------------------------------------------- hooks
    def output(self, ctx, v):
        if isinstance(v, Sentinel):
            return str(v)
        return to_s(v)

    GLOBALS_OK = {'product', 'collection', 'page', 'blog', 'article', 'search', 'customer', 'current_tags', 'gift_card',
                  'recipient', 'current_page', 'page_image', 'predictive_search', 'recommendations', 'checkout', 'order'}

    def undefined(self, ctx, name):
        key = (ctx.template_name, name)
        if key in self.undefined_seen:
            return
        self.undefined_seen.add(key)
        if name in self.GLOBALS_OK:
            return
        src = self._load(ctx.template_name) or ''
        # snippet parameters documented in the snippet's header comment are optional by design
        head = ''.join(re.findall(r'{%-?\s*(?:comment|doc)\s*-?%}(.*?){%-?\s*end(?:comment|doc)\s*-?%}', src, re.S)[:1])
        if ctx.template_name.startswith('snippets/') and re.search(r'\b%s\b' % re.escape(name), head):
            return
        assigned = re.search(r'(assign|capture)\s+%s\b' % re.escape(name), src)
        level = 'notice' if assigned else 'warning'
        msg = ("variable '%s' is read before it is assigned on this path" % name) if assigned else ("undefined variable '%s' (not a Shopify global, never assigned or passed)" % name)
        self.env.record(level, ctx.template_name, ctx.line, msg)

    def lookup(self, ctx, obj, key, path, is_dot):
        L = self.liquid
        if obj is None or obj is MISSING:
            return None
        if isinstance(obj, Sentinel):
            obj = obj.num
        ks = key if isinstance(key, str) else None
        if isinstance(obj, Drop):
            if ks is not None or not is_number(key):
                v = obj.liquid_get(to_s(key))
                if v is not MISSING:
                    return v
            items = obj.liquid_items()
            if items is None and obj.kind in ('linklist', 'collections', 'array'):
                items = []
            if items is not None:
                if ks == 'size':
                    return len(items)
                if ks == 'first':
                    return items[0] if items else None
                if ks == 'last':
                    return items[-1] if items else None
                if is_number(key):
                    i = int(key)
                    return items[i] if -len(items) <= i < len(items) else None
            if isinstance(obj, (MetafieldsDrop, NamespaceDrop)):
                return None
            self.report_property(ctx, obj, to_s(key), path)
            return None
        if isinstance(obj, dict):
            if key in obj:
                return obj[key]
            if ks == 'size':
                return len(obj)
            if ks == 'first':
                return list(obj.items())[0] if obj else None
            return None
        if isinstance(obj, (list, tuple, range)):
            obj = list(obj)
            if is_number(key):
                i = int(key)
                return obj[i] if -len(obj) <= i < len(obj) else None
            if ks == 'size':
                return len(obj)
            if ks == 'first':
                return obj[0] if obj else None
            if ks == 'last':
                return obj[-1] if obj else None
            if ks is not None and obj and isinstance(obj[0], Drop):
                self.env.record('warning', ctx.template_name, ctx.line, "'%s' is an array; '.%s' on it returns nil" % (path, ks))
            return None
        if isinstance(obj, str):
            if ks == 'size':
                return len(obj)
            if ks == 'first':
                return obj[:1]
            if ks == 'last':
                return obj[-1:]
            if isinstance(obj, ImageUrl):
                return None
            return None
        return None

    def report_property(self, ctx, obj, key, path):
        kind = obj.kind
        if isinstance(obj, SettingsDrop):
            self.env.record('warning', ctx.template_name, ctx.line, "%s.%s is not defined in the schema (%s) — always nil" % (path, key, obj.owner))
            return
        known = KNOWN.get(kind)
        if known is not None and key in known:
            self.env.record('mock', ctx.template_name, ctx.line, '%s.%s (Shopify property) is not provided by the preview data' % (kind, key))
            return
        if known is None and kind in ('forloop', 'tablerowloop'):
            self.env.record('error', ctx.template_name, ctx.line, 'forloop.%s does not exist' % key)
            return
        self.env.record('warning', ctx.template_name, ctx.line, "'%s.%s': '%s' is not a property of the %s object (always nil on Shopify)" % (path, key, key, kind))

    # ---- sections
    def section_schema(self, stype):
        tpl = self.env.get_template('sections/%s.liquid' % stype)
        if tpl is None:
            return None, None
        return tpl, (tpl.schema or {})

    def render_section(self, ctx_globals, sid, stype, sdata, group=None, file='?'):
        tpl, schema = self.section_schema(stype)
        if tpl is None:
            self.env.record('error', file, 0, "Section type '%s' does not exist (sections/%s.liquid)" % (stype, stype))
            return ''
        where = 'sections/%s.liquid' % stype
        settings = self.build_settings(schema.get('settings'), sdata.get('settings') or {}, 'section.settings', where)
        blocks = []
        bschemas = {b.get('type'): b for b in schema.get('blocks', [])}
        bdata = sdata.get('blocks') or {}
        order = sdata.get('block_order') or list(bdata.keys())
        for bid in order:
            b = bdata.get(bid)
            if b is None:
                self.env.record('error', file, 0, "block_order lists unknown block '%s' in section '%s'" % (bid, sid))
                continue
            if b.get('disabled'):
                continue
            bs = bschemas.get(b.get('type')) or bschemas.get('@app')
            if bs is None:
                self.env.record('error', file, 0, "block type '%s' is not defined in %s" % (b.get('type'), where))
                bs = {}
            bset = self.build_settings(bs.get('settings'), b.get('settings') or {}, 'block.settings', '%s block %s' % (where, b.get('type')))
            blocks.append(Obj('block', {'id': bid, 'type': b.get('type'), 'settings': bset, 'shopify_attributes': ''}, text=bid))
        section = Obj('section', {'id': sid, 'settings': settings, 'blocks': blocks, 'index': None, 'index0': None,
                                  'location': group or 'template'}, text=sid)
        self.page_section_ids[sid] = stype
        html, _ = self.env.render(tpl, ctx_globals, {'section': section})
        tag = schema.get('tag') or 'div'
        cls = 'shopify-section'
        if group:
            cls += ' shopify-section-group-%s' % group
        if schema.get('class'):
            cls += ' ' + schema['class']
        return '<%s id="shopify-section-%s" class="%s">%s</%s>' % (tag, sid, cls, html, tag)

    def hook_static_section(self, ctx, stype):
        data = self.static_section_data.get(stype) or {}
        if not data:
            tpl, schema = self.section_schema(stype)
            if schema and schema.get('default'):
                d = schema['default']
                blocks = {('block_%d' % i): b for i, b in enumerate(d.get('blocks', []))}
                data = {'settings': d.get('settings', {}), 'blocks': blocks, 'block_order': list(blocks)}
        return self.render_section(ctx.globals, stype, stype, data, file=ctx.template_name)

    def hook_section_group(self, ctx, name):
        fn = 'sections/%s.json' % name
        g = self._json(fn)
        if g is None:
            self.env.record('error', ctx.template_name, ctx.line, "Section group '%s' not found (%s)" % (name, fn))
            return ''
        gid = {'header-group': 24000000000001, 'footer-group': 24000000000002}.get(name, 24000000000099)
        out = []
        for key in g.get('order', []):
            s = (g.get('sections') or {}).get(key)
            if not s or s.get('disabled'):
                continue
            out.append(self.render_section(ctx.globals, 'sections--%d__%s' % (gid, key), s['type'], s, group=name, file=fn))
        return ''.join(out)

    def hook_content_for(self, ctx, markup):
        self.env.record('warning', ctx.template_name, ctx.line, 'content_for (theme blocks) is not supported by the preview renderer')
        return ''

    # ---- forms
    FORM_DEFS = {
        'contact': ('/contact', 'contact_form', 'contact-form', False),
        'customer': ('/contact', 'contact_form', 'contact-form', False),
        'product': ('/cart/add', None, 'shopify-product-form', True),
        'cart': ('/cart', 'cart_form', 'shopify-cart-form', True),
        'localization': ('/localization', 'localization_form', 'shopify-localization-form', True),
        'storefront_password': ('/password', 'login_form', 'storefront-password-form', False),
        'create_customer': ('/account', 'create_customer', None, False),
        'customer_login': ('/account/login', 'customer_login', None, False),
        'recover_customer_password': ('/account/recover', 'recover_customer_password', None, False),
        'reset_customer_password': ('/account/reset', 'reset_customer_password', None, False),
        'activate_customer_password': ('/account/activate', 'activate_customer_password', None, False),
        'guest_login': ('/account/login', 'customer_login_guest', None, False),
        'customer_address': ('/account/addresses', 'address_form_new', None, False),
        'new_comment': ('/comments', 'comment_form', 'comment-form', False),
        'currency': ('/cart/update', 'currency_form', 'shopify-currency-form', True),
    }

    def hook_form(self, ctx, ftype, obj, attrs):
        d = self.FORM_DEFS.get(ftype)
        if d is None:
            self.env.record('error', ctx.template_name, ctx.line, "Unknown form type '%s'" % ftype)
            d = ('/' + ftype, ftype + '_form', None, False)
        action, fid, fcls, multipart = d
        a = dict(attrs)
        if ftype == 'product' and isinstance(obj, Drop):
            fid = 'product_form_%s' % obj.liquid_get('id')
        if ftype == 'new_comment' and isinstance(obj, Drop):
            action = to_s(obj.liquid_get('url')) + '/comments'
        fid = a.pop('id', None) or fid
        cls = a.pop('class', None) or fcls
        if ftype in ('contact', 'customer'):
            action = action + '#' + fid
        if ftype == 'localization':
            pass
        url = self.url(action) if action.startswith('/') else action
        if ftype in ('contact', 'customer') and '#' in action:
            url = self.url(action.split('#')[0]) + '#' + fid
        pairs = [('method', 'post'), ('action', url), ('id', fid), ('accept-charset', 'UTF-8'), ('class', cls)]
        if multipart:
            pairs.append(('enctype', 'multipart/form-data'))
        for k, v in a.items():
            pairs.append((k, v if v is not None else ''))
        head = '<form' + ''.join(' %s="%s"' % (k, esc(v)) for k, v in pairs if v is not None) + '>'
        head += '<input type="hidden" name="form_type" value="%s" /><input type="hidden" name="utf8" value="✓" />' % esc(ftype)
        if ftype == 'localization':
            head += '<input type="hidden" name="_method" value="put" /><input type="hidden" name="return_to" value="%s" />' % esc(self.request_path)
        tail = '</form>'
        if ftype == 'product' and isinstance(obj, Drop):
            tail = '<input type="hidden" name="product-id" value="%s" /><input type="hidden" name="section-id" value="%s" /></form>' % (
                obj.liquid_get('id'), esc(to_s(ctx.resolve_quiet('section') and ctx.resolve_quiet('section').liquid_get('id'))))
        form = Obj('form', {'posted_successfully?': ftype in getattr(self, 'form_posted', ()), 'errors': None, 'email': None, 'name': None, 'body': None,
                            'phone': None, 'author': None, 'id': fid, 'password_needed': True}, text='')
        return head, tail, form

    # ---- paginate
    def hook_paginate(self, ctx, items, per, window):
        total = len(items)
        page = 1
        pages = max(1, math.ceil(total / per)) if total else 0
        sliced = items[(page - 1) * per: page * per]
        path = self.request_path

        def purl(n):
            return '%s?page=%d' % (path, n)
        parts = []
        if pages > 1:
            for n in range(1, pages + 1):
                if n == page:
                    parts.append(Obj('part', {'title': n, 'url': None, 'is_link': False}, text=str(n)))
                elif abs(n - page) <= window or n in (1, pages):
                    parts.append(Obj('part', {'title': n, 'url': purl(n), 'is_link': True}, text=str(n)))
                elif not parts or to_s(parts[-1]['title']) != '…':
                    parts.append(Obj('part', {'title': '…', 'url': None, 'is_link': False}, text='…'))
        pg = Obj('paginate', {
            'current_page': page, 'current_offset': (page - 1) * per, 'items': total, 'page_size': per, 'pages': pages,
            'parts': parts, 'page_param': 'page',
            'previous': None,
            'next': Obj('part', {'title': 'Next', 'url': purl(page + 1), 'is_link': True}) if page < pages else None,
        })
        return pg, sliced

    # ---------------------------------------------------------------- global objects
    def shop_globals(self):
        if getattr(self, '_shop_globals', None):
            return self._shop_globals
        D = self.data
        b = self.url
        pol = {p['key']: p for p in self.policies}
        self.shop_drop = Obj('shop', {
            'name': D.SHOP['name'], 'email': D.SHOP['email'], 'description': D.SHOP['description'],
            'currency': D.SHOP['currency'], 'money_format': self.money_format,
            'money_with_currency_format': self.money_with_currency_format, 'locale': D.SHOP['locale'],
            'enabled_payment_types': list(D.SHOP['enabled_payment_types']), 'url': self.origin, 'secure_url': self.origin,
            'domain': D.SHOP['domain'], 'permanent_domain': 'donpiton.myshopify.com', 'id': 60000000001,
            'policies': self.policies, 'privacy_policy': pol.get('privacy_policy'), 'refund_policy': pol.get('refund_policy'),
            'terms_of_service': pol.get('terms_of_service'), 'shipping_policy': pol.get('shipping_policy'),
            'subscription_policy': None, 'contact_information': None, 'legal_notice': None,
            'password_message': D.SHOP['password_message'], 'customer_accounts_enabled': False, 'customer_accounts_optional': True,
            'products_count': len(self.products), 'collections_count': len(self.collections),
            'types': sorted({p['type'] for p in self.products.values()}), 'vendors': ['don piton'],
            'enabled_currencies': [Obj('currency', {'iso_code': 'RON', 'name': 'Leu românesc', 'symbol': 'lei'}, text='RON')],
            'taxes_included': True, 'phone': '', 'address': None, 'brand': None, 'metafields': MetafieldsDrop({}),
            'accepts_gift_cards?': False, 'metaobjects': None,
        }, text=D.SHOP['name'])
        # English is the primary language; Romanian is the second one (Translate & Adapt)
        lang_en = Obj('language', {'iso_code': 'en', 'name': 'English', 'endonym_name': 'English', 'primary?': True, 'root_url': self.root_url}, text='en')
        lang_ro = Obj('language', {'iso_code': 'ro', 'name': 'Romanian', 'endonym_name': 'română', 'primary?': False, 'root_url': self.base + 'ro'}, text='ro')
        cur_lang = lang_ro if self.locale == 'ro' else lang_en
        currency = Obj('currency', {'iso_code': 'RON', 'name': 'Leu românesc', 'symbol': 'lei'}, text='RON')
        self.currency = currency
        country = Obj('country', {'iso_code': 'RO', 'name': 'România', 'currency': currency, 'available_languages': [lang_en, lang_ro],
                                  'unit_system': 'metric', 'continent': 'Europe', 'popular?': True, 'market': None}, text='România')
        self.localization = Obj('localization', {'available_languages': [lang_en, lang_ro], 'language': cur_lang,
                                                 'available_countries': [country], 'country': country,
                                                 'market': Obj('market', {'id': 1, 'handle': 'ro', 'metafields': MetafieldsDrop({})})})
        self.locale_drop = Obj('locale', {'iso_code': self.locale, 'name': 'Romanian' if self.locale == 'ro' else 'English',
                                          'endonym_name': 'română' if self.locale == 'ro' else 'English', 'primary': self.locale != 'ro', 'root_url': self.root_url}, text=self.locale)
        self.routes = Obj('routes', {
            'root_url': self.root_url, 'account_url': b('/account'), 'account_login_url': b('/account/login'),
            'account_logout_url': b('/account/logout'), 'account_register_url': b('/account/register'),
            'account_addresses_url': b('/account/addresses'), 'account_recover_url': b('/account/recover'),
            'collections_url': b('/collections'), 'all_products_collection_url': b('/collections/all'),
            'search_url': b('/search'), 'predictive_search_url': b('/search/suggest'), 'cart_url': b('/cart'),
            'cart_add_url': b('/cart/add'), 'cart_change_url': b('/cart/change'), 'cart_clear_url': b('/cart/clear'),
            'cart_update_url': b('/cart/update'), 'product_recommendations_url': b('/recommendations/products'),
            'storefront_login_url': b('/storefront/login'),
        })
        listed = [self.collections[h] for h in D.LISTED_COLLECTIONS]
        self._shop_globals = {
            'shop': self.shop_drop, 'settings': self.settings, 'routes': self.routes, 'localization': self.localization,
            'linklists': Handles('linklists', self.linklists, list(self.linklists.values()), self.env),
            'collections': Handles('collections', self.collections, listed, self.env),
            'all_products': Handles('all_products', self.products, list(self.products.values()), self.env),
            'pages': Handles('pages', self.pages, list(self.pages.values()), self.env),
            'blogs': Handles('blogs', {self.blog['handle']: self.blog}, [self.blog], self.env),
            'articles': Handles('articles', {'%s/%s' % (self.blog['handle'], a['handle']): a for a in self.blog['articles']}, self.blog['articles'], self.env),
            'customer': None, 'powered_by_link': '<a target="_blank" rel="nofollow" href="https://www.shopify.com">Powered by Shopify</a>',
            'additional_checkout_buttons': False, 'content_for_additional_checkout_buttons': '',
            'current_page': 1, 'current_tags': None, 'images': self._files_handles(),
            'predictive_search': None, 'scripts': [], 'checkout': None, 'gift_card': None,
            'metaobjects': Handles('metaobjects', {}, [], self.env),
        }
        return self._shop_globals

    def cart_drop(self, sentinel=False):
        cur = self.currency
        base = {'note': '', 'attributes': {}, 'cart_level_discount_applications': [], 'discount_applications': [],
                'currency': cur, 'taxes_included': True, 'duties_included': False, 'total_discount': 0, 'total_weight': 0,
                'checkout_charge_amount': 0, 'requires_shipping': False}
        if not sentinel:
            base.update({'items': [], 'item_count': 0, 'total_price': 0, 'items_subtotal_price': 0, 'original_total_price': 0, 'empty?': True})
            c = Obj('cart', base, text='')
            c.to_json = lambda: {'items': [], 'item_count': 0, 'total_price': 0, 'currency': 'RON', 'note': ''}
            return c
        img = self.image({'src': '@@img@@', 'w': 1200, 'h': 1500, 'alt': ''})
        S = Sentinel
        prod = Obj('product', {'title': '@@title@@', 'handle': '@@handle@@', 'url': '@@url@@', 'has_only_default_variant': False,
                               'available': True, 'featured_image': img, 'featured_media': img, 'type': '@@type@@', 'vendor': 'don piton',
                               'metafields': MetafieldsDrop({'donpiton': {'leather_type': metafield('@@leather@@', 'single_line_text_field')}})}, text='@@title@@')
        var = Obj('variant', {'id': '@@variant_id@@', 'title': '@@variant_title@@', 'inventory_management': None, 'inventory_policy': 'deny',
                              'inventory_quantity': 0, 'available': True, 'sku': '@@sku@@', 'price': S('price', 79000), 'product': prod}, text='@@variant_title@@')
        item = Obj('line_item', {
            'key': '@@key@@', 'id': '@@variant_id@@', 'variant_id': '@@variant_id@@', 'product_id': '@@product_id@@', 'title': '@@title@@',
            'quantity': S('qty', 2), 'url': '@@url@@', 'url_to_remove': '@@url_remove@@', 'image': img, 'product': prod, 'variant': var,
            'options_with_values': [Obj('option', {'name': '@@optname@@', 'value': '@@optvalue@@'}, text='@@optname@@')],
            'properties': {}, 'line_level_discount_allocations': [], 'discount_allocations': [], 'line_level_total_discount': 0,
            'final_line_price': S('line_price', 158000), 'original_line_price': S('line_price', 158000),
            'final_price': S('price', 79000), 'original_price': S('price', 79000), 'sku': '@@sku@@', 'vendor': 'don piton',
            'requires_shipping': True, 'taxable': True, 'gift_card': False, 'selling_plan_allocation': None, 'unit_price': None,
            'message': '', 'error_message': None, 'item_components': [], 'fulfillment': None,
        }, text='@@title@@')
        base.update({'items': [item], 'item_count': S('count', 2), 'total_price': S('total', 158000), 'items_subtotal_price': S('total', 158000),
                     'original_total_price': S('total', 158000), 'empty?': False})
        return Obj('cart', base, text='')

    def search_drop(self, terms):
        t = fold(terms).strip()
        prods = [p for p in self.products.values() if t and t in p.search_text]
        arts = [a for a in self.blog['articles'] if t and t in a.search_text]
        pages = [pg for pg in self.pages.values() if t and (t in fold(pg['title']) or t in fold(self.filters.f_strip_html(None, pg['content'])))]
        results = prods + arts + pages
        url = self.url('/search') + '?q=' + urllib.parse.quote_plus(terms) + '&options%5Bprefix%5D=last'
        so = [Obj('sort_option', {'value': v, 'name': n}, text=n) for v, n in (('relevance', 'Relevanță'), ('price-ascending', 'Preț, crescător'), ('price-descending', 'Preț, descrescător'))]
        return Obj('search', {'performed': bool(t), 'terms': terms, 'results': results, 'results_count': len(results),
                              'filters': self._filters(url, prods) if prods else [], 'sort_options': so, 'sort_by': 'relevance',
                              'default_sort_by': 'relevance', 'types': ['product', 'article', 'page'], 'url': self.url('/search')})

    def recommendations_drop(self, product):
        if product is None:
            return Obj('recommendations', {'performed': False, 'performed?': False, 'products': [], 'products_count': 0, 'intent': 'related'})
        seen, recs = {product['handle']}, []
        for c in product['collections']:
            for p in c['products']:
                if p['handle'] not in seen:
                    seen.add(p['handle'])
                    recs.append(p)
        for p in self.products.values():
            if p['handle'] not in seen:
                seen.add(p['handle'])
                recs.append(p)
        recs = recs[:10]
        return Obj('recommendations', {'performed': True, 'performed?': True, 'products': recs, 'products_count': len(recs), 'intent': 'related'})

    # ---------------------------------------------------------------- page render
    def template_id(self, name):
        return 24000000001000 + int(hashlib.md5(name.encode()).hexdigest()[:6], 16) % 100000

    def globals_for(self, spec):
        g = dict(self.shop_globals())
        path = self.url(spec['path'])
        self.request_path = path
        for ll in self.linklists.values():
            for link in ll['links']:
                link.data['current'] = (link.target.rstrip('/') == path.rstrip('/'))
                link.data['active'] = path.rstrip('/').startswith(link.target.rstrip('/')) and link.target.rstrip('/') != self.root_url.rstrip('/')
        name, suffix = spec['template'], spec.get('suffix')
        g['request'] = Obj('request', {'page_type': spec['page_type'], 'path': path, 'host': urllib.parse.urlsplit(self.origin).netloc,
                                       'origin': self.origin, 'locale': self.locale_drop, 'design_mode': False, 'visual_preview_mode': False})
        g['template'] = Obj('template', {'name': name, 'suffix': suffix, 'directory': None}, text=name + ('.' + suffix if suffix else ''))
        g['cart'] = spec.get('cart') or self.cart_drop()
        g['canonical_url'] = self.origin + (self.base if path == self.root_url else path)
        g['handle'] = spec.get('handle')
        g['content_for_header'] = spec.get('content_for_header', '')
        objs = spec.get('objects') or {}
        g.update(objs)
        g.setdefault('recommendations', self.recommendations_drop(None))
        g['page_title'] = spec.get('title') or self.shop_drop['name']
        g['page_description'] = spec.get('description')
        g['page_image'] = spec.get('image')
        return g

    def render_json_template(self, g, fname, data):
        tid = self.template_id(fname)
        out = []
        sections = data.get('sections') or {}
        order = data.get('order') or list(sections)
        if len(order) > 25:
            self.env.record('error', fname, 0, 'more than 25 sections in a template')
        for key in order:
            s = sections.get(key)
            if s is None:
                self.env.record('error', fname, 0, "order lists unknown section '%s'" % key)
                continue
            if s.get('disabled'):
                continue
            out.append(self.render_section(g, 'template--%d__%s' % (tid, key), s.get('type'), s, file=fname))
        return ''.join(out)

    def render_page(self, spec):
        L = self.liquid
        self.env.current_page = spec['out']
        self.env.page_assets = set()
        self.env.layout_override = MISSING
        self.page_section_ids = {}
        g = self.globals_for(spec)
        name, suffix = spec['template'], spec.get('suffix')
        layout = 'theme'
        content = None
        candidates = []
        if suffix:
            candidates += ['templates/%s.%s.json' % (name, suffix), 'templates/%s.%s.liquid' % (name, suffix)]
        candidates += ['templates/%s.json' % name, 'templates/%s.liquid' % name]
        if spec.get('content') is not None:
            content = spec['content']
        else:
            for fname in candidates:
                if not os.path.exists(os.path.join(self.theme, fname)):
                    continue
                self._cur_file = fname
                if fname.endswith('.json'):
                    data = self._json(fname) or {}
                    data = deep_merge(data, self.data.TEMPLATE_OVERRIDES.get(fname, {}))
                    layout = data.get('layout', 'theme')
                    content = self.render_json_template(g, fname, data)
                else:
                    tpl = self.env.get_template(fname)
                    content, _ = self.env.render(tpl, g)
                    if self.env.layout_override is not MISSING:
                        layout = self.env.layout_override
                break
            if content is None:
                self.env.record('error', spec['out'], 0, 'no template found for %s' % name)
                content = ''
        g['content_for_layout'] = content
        if layout is False or layout is None:
            return content
        self._cur_file = 'layout/%s.liquid' % layout
        ltpl = self.env.get_template('layout/%s.liquid' % to_s(layout))
        if ltpl is None:
            self.env.record('error', spec['out'], 0, 'layout/%s.liquid not found' % layout)
            return content
        html, _ = self.env.render(ltpl, g)
        return html

    def render_section_fragment(self, spec, template_file, section_key, objects=None):
        """Render one section of a JSON template on its own (Section Rendering API response)."""
        self.env.current_page = spec['out']
        g = self.globals_for(spec)
        if objects:
            g.update(objects)
        data = deep_merge(self._json(template_file) or {}, self.data.TEMPLATE_OVERRIDES.get(template_file, {}))
        s = data['sections'][section_key]
        return self.render_section(g, 'template--%d__%s' % (self.template_id(template_file), section_key), s['type'], s, file=template_file)

    def render_static_fragment(self, spec, stype):
        self.env.current_page = spec['out']
        g = self.globals_for(spec)
        ctx = self.liquid.Context(self.env, g, 'layout/theme.liquid')
        return self.hook_static_section(ctx, stype)


def poster_data_uri(w, h):
    """Neutral dark stand-in for the frame Shopify extracts from every uploaded video."""
    svg = "<svg xmlns='http://www.w3.org/2000/svg' width='%d' height='%d' viewBox='0 0 %d %d'><rect width='%d' height='%d' fill='#0d0d0d'/></svg>" % (w, h, w, h, w, h)
    return 'data:image/svg+xml,' + urllib.parse.quote(svg, safe='')


class Handles(Drop):
    """collections / pages / linklists / all_products ...: iterable and addressable by handle."""

    def __init__(self, kind, by_handle, items, env):
        self.kind = kind
        self.by = by_handle
        self.items = items
        self.env = env

    def liquid_get(self, key):
        k = to_s(key)
        if k in self.by:
            return self.by[k]
        if k in ('size', 'first', 'last'):
            return MISSING
        return None

    def liquid_items(self):
        return self.items


def deep_merge(a, b):
    if not isinstance(a, dict) or not isinstance(b, dict):
        return b
    out = dict(a)
    for k, v in b.items():
        out[k] = deep_merge(out[k], v) if k in out else v
    return out
