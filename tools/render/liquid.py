"""A Shopify-compatible Liquid engine (Python 3 stdlib only).

Lexer -> parser -> node tree -> render(context). Lax like Shopify's storefront renderer:
unknown tags/filters/objects never stop a render; every problem is recorded in
`Environment.report` with file:line so the build can list it.

Shopify-specific tags (section, sections, form, paginate, style, schema, render ...) are
implemented here; the objects and Shopify filters live in shopify.py and are plugged in
through Environment.filters / Environment.hooks.
"""
import bisect
import json
import re

# --------------------------------------------------------------------------- values


class LiquidError(Exception):
    pass


class BreakInterrupt(Exception):
    pass


class ContinueInterrupt(Exception):
    pass


class MethodLiteral:
    """`empty` / `blank` literals."""

    def __init__(self, name):
        self.name = name

    def test(self, v):
        v = to_value(v)
        if self.name == 'blank':
            return is_blank(v)
        # empty
        if isinstance(v, (str, list, tuple, dict)):
            return len(v) == 0
        if isinstance(v, Drop):
            items = v.liquid_items()
            if items is not None:
                return len(items) == 0
        return False

    def __str__(self):
        return ''


EMPTY = MethodLiteral('empty')
BLANK = MethodLiteral('blank')


class Drop:
    """Base class of every Shopify object mock.

    Subclasses override `liquid_get(key)` (return MISSING for unknown keys),
    `liquid_items()` (list for iteration / size / first / last, or None) and `__str__`.
    """
    kind = 'object'

    def liquid_get(self, key):
        return MISSING

    def liquid_items(self):
        return None

    def liquid_blank(self):
        return False

    def liquid_value(self):
        """Value used for comparisons (None = compare the drop itself)."""
        return None

    def __str__(self):
        return ''


class _Missing:
    def __bool__(self):
        return False

    def __repr__(self):
        return 'MISSING'


MISSING = _Missing()


class Sentinel:
    """A number that renders as a token (used to pre-render client-side cart templates)."""

    def __init__(self, name, num):
        self.name = name
        self.num = num

    def __str__(self):
        return '@@%s@@' % self.name


def to_value(v):
    if isinstance(v, Drop):
        lv = v.liquid_value()
        if lv is not None:
            return lv
    if isinstance(v, Sentinel):
        return v.num
    return v


def is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def is_blank(v):
    if v is None or v is False or v is MISSING:
        return True
    if isinstance(v, str):
        return v.strip() == ''
    if isinstance(v, (list, tuple, dict)):
        return len(v) == 0
    if isinstance(v, Drop):
        return v.liquid_blank()
    return False


def truthy(v):
    return not (v is None or v is False or v is MISSING)


def fmt_float(f):
    if f != f:
        return 'NaN'
    if f in (float('inf'), float('-inf')):
        return 'Infinity' if f > 0 else '-Infinity'
    if f == int(f) and abs(f) < 1e16:
        return '%d.0' % int(f)
    r = repr(f)
    if 'e' in r:
        mant, exp = r.split('e')
        if '.' not in mant:
            mant += '.0'
        exp = int(exp)
        r = '%se%s%02d' % (mant, '+' if exp >= 0 else '-', abs(exp))
    return r


def to_s(v):
    if v is None or v is MISSING:
        return ''
    if v is True:
        return 'true'
    if v is False:
        return 'false'
    if isinstance(v, str):
        return v
    if isinstance(v, int):
        return str(v)
    if isinstance(v, float):
        return fmt_float(v)
    if isinstance(v, (list, tuple)):
        return ''.join(to_s(x) for x in v)
    if isinstance(v, dict):
        return json.dumps(v, ensure_ascii=False)
    if isinstance(v, MethodLiteral):
        return ''
    if isinstance(v, range):
        return '%d..%d' % (v.start, v.stop - 1)
    return str(v)


def liquid_eq(a, b):
    if isinstance(a, MethodLiteral):
        return a.test(b)
    if isinstance(b, MethodLiteral):
        return b.test(a)
    if a is MISSING:
        a = None
    if b is MISSING:
        b = None
    if isinstance(a, Drop) and isinstance(b, Drop):
        if a is b:
            return True
        va, vb = a.liquid_value(), b.liquid_value()
        if va is not None and vb is not None:
            return va == vb
        return a == b
    a, b = to_value(a), to_value(b)
    if isinstance(a, bool) or isinstance(b, bool):
        return a is b
    if is_number(a) and is_number(b):
        return a == b
    if isinstance(a, Drop) or isinstance(b, Drop):
        return a == b if isinstance(a, Drop) else b == a
    if isinstance(a, range) and isinstance(b, range):
        return a == b
    return type(a) == type(b) and a == b if not (isinstance(a, (list, tuple)) and isinstance(b, (list, tuple))) else list(a) == list(b)


# --------------------------------------------------------------------------- lexer

TAG_RE = re.compile(r'{%-?.*?-?%}|{{-?.*?-?}}', re.S)
RAW_BLOCKS = ('raw', 'schema', 'javascript', 'stylesheet', 'comment', 'doc')


class Token:
    __slots__ = ('kind', 'name', 'markup', 'line', 'lstrip', 'rstrip', 'body')

    def __init__(self, kind, name, markup, line, lstrip=False, rstrip=False, body=None):
        self.kind, self.name, self.markup, self.line = kind, name, markup, line
        self.lstrip, self.rstrip, self.body = lstrip, rstrip, body

    def __repr__(self):
        return '<%s %s %r @%s>' % (self.kind, self.name, self.markup[:30], self.line)


def tokenize(src, filename, env):
    line_starts = [0] + [m.end() for m in re.finditer('\n', src)]

    def line_at(pos):
        return bisect.bisect_right(line_starts, pos)

    tokens = []
    pos = 0
    n = len(src)
    while pos < n:
        m = TAG_RE.search(src, pos)
        if not m:
            tokens.append(Token('text', None, src[pos:], line_at(pos)))
            break
        if m.start() > pos:
            tokens.append(Token('text', None, src[pos:m.start()], line_at(pos)))
        raw = m.group(0)
        line = line_at(m.start())
        if raw.startswith('{{'):
            ls = raw.startswith('{{-')
            rs = raw.endswith('-}}')
            inner = raw[3 if ls else 2: -3 if rs else -2]
            tokens.append(Token('output', None, inner.strip(), line, ls, rs))
            pos = m.end()
            continue
        ls = raw.startswith('{%-')
        rs = raw.endswith('-%}')
        inner = raw[3 if ls else 2: -3 if rs else -2].strip()
        if inner.startswith('#'):
            tokens.append(Token('tag', '#', inner, line, ls, rs))
            pos = m.end()
            continue
        mm = re.match(r'(\w+)\s*(.*)', inner, re.S)
        if not mm:
            env.record('error', filename, line, 'Malformed tag: %s' % raw[:60])
            pos = m.end()
            continue
        name, markup = mm.group(1), mm.group(2)
        if name in RAW_BLOCKS:
            # scan the source for the matching end tag (nested for comment/doc)
            depth = 1
            scan = m.end()
            if name in ('comment', 'doc'):
                end_re = re.compile(r'{%-?\s*(end)?(' + name + r')\b.*?-?%}', re.S)
            else:
                end_re = re.compile(r'{%-?\s*(end)?(' + name + r')\b\s*-?%}', re.S)
            body_end = None
            while True:
                e = end_re.search(src, scan)
                if not e:
                    env.record('error', filename, line, "'%s' tag was never closed" % name)
                    body_end = n
                    close_end = n
                    close_rs = False
                    break
                if e.group(1):
                    depth -= 1
                    if depth == 0:
                        body_end = e.start()
                        close_end = e.end()
                        close_rs = e.group(0).endswith('-%}')
                        break
                elif name in ('comment', 'doc'):
                    depth += 1
                scan = e.end()
            body = src[m.end():body_end]
            tok = Token('raw', name, markup, line, ls, close_rs, body)
            tokens.append(tok)
            pos = close_end
            continue
        tokens.append(Token('tag', name, markup, line, ls, rs))
        pos = m.end()

    # whitespace control
    for i, t in enumerate(tokens):
        if t.kind == 'text':
            continue
        if t.lstrip and i > 0 and tokens[i - 1].kind == 'text':
            tokens[i - 1].markup = tokens[i - 1].markup.rstrip()
        if t.rstrip and i + 1 < len(tokens) and tokens[i + 1].kind == 'text':
            tokens[i + 1].markup = tokens[i + 1].markup.lstrip()

    # expand {% liquid %} tags into tag tokens
    out = []
    for t in tokens:
        if t.kind == 'tag' and t.name == 'liquid':
            out.extend(expand_liquid_tag(t, filename, env))
        else:
            out.append(t)
    return out


def expand_liquid_tag(tok, filename, env):
    res = []
    lines = tok.markup.split('\n')
    # markup starts after 'liquid'; the first line may hold content
    comment_depth = 0
    for off, ln in enumerate(lines):
        s = ln.strip()
        lineno = tok.line + off
        if not s:
            continue
        mm = re.match(r'(\w+|#)\s*(.*)', s, re.S)
        if not mm:
            env.record('error', filename, lineno, 'Malformed line in {%% liquid %%}: %s' % s[:60])
            continue
        name, markup = mm.group(1), mm.group(2)
        if comment_depth:
            if name == 'endcomment':
                comment_depth -= 1
            elif name == 'comment':
                comment_depth += 1
            continue
        if name == 'comment':
            comment_depth = 1
            continue
        if name == '#' or s.startswith('#'):
            continue
        if name == 'echo':
            res.append(Token('output', None, markup, lineno))
        else:
            res.append(Token('tag', name, markup, lineno))
    if comment_depth:
        env.record('error', filename, tok.line, "'comment' inside {% liquid %} was never closed")
    return res


# --------------------------------------------------------------------------- expressions

EXPR_TOKEN = re.compile(r"""\s*(?:
    (?P<str>'[^']*'|"[^"]*")
  | (?P<num>-?\d+(?:\.\d+)?)
  | (?P<range>\.\.)
  | (?P<cmp>==|!=|<>|<=|>=|<|>)
  | (?P<id>[A-Za-z_][\w-]*\??)
  | (?P<punct>[\[\]().,:|])
  | (?P<bad>\S)
)""", re.X | re.S)


def lex_expr(s):
    toks = []
    pos = 0
    s = s.rstrip()
    while pos < len(s):
        m = EXPR_TOKEN.match(s, pos)
        if not m or m.end() == pos:
            break
        pos = m.end()
        kind = m.lastgroup
        toks.append((kind, m.group(kind)))
    toks.append(('end', None))
    return toks


class Expr:
    def evaluate(self, ctx):
        raise NotImplementedError


class Literal(Expr):
    def __init__(self, v):
        self.v = v

    def evaluate(self, ctx):
        return self.v


class RangeExpr(Expr):
    def __init__(self, a, b):
        self.a, self.b = a, b

    def evaluate(self, ctx):
        a = to_int(self.a.evaluate(ctx))
        b = to_int(self.b.evaluate(ctx))
        return range(a, b + 1)


def to_int(v):
    v = to_value(v)
    if v is None or v is MISSING:
        return 0
    if isinstance(v, bool):
        return 0
    if isinstance(v, (int, float)):
        return int(v)
    try:
        return int(float(str(v).strip()))
    except ValueError:
        return 0


class Lookup(Expr):
    def __init__(self, name, path, source):
        self.name = name      # first segment (str) or Expr for [expr] roots
        self.path = path      # list of ('dot', name) | ('idx', Expr)
        self.source = source

    def evaluate(self, ctx):
        pag = ctx.paginated
        if pag and self.source in pag:
            return pag[self.source]
        obj = ctx.resolve(self.name) if isinstance(self.name, str) else self.name.evaluate(ctx)
        cur_path = self.name if isinstance(self.name, str) else '[...]'
        src = cur_path
        for kind, key in self.path:
            if kind == 'idx':
                key = key.evaluate(ctx)
                src = None
            obj = ctx.lookup(obj, key, cur_path, kind == 'dot')
            cur_path = '%s.%s' % (cur_path, to_s(key))
            if src is not None:
                src = src + '.' + to_s(key)
                if pag and src in pag:
                    # inside {% paginate x %}, x.size / x.first ... see the current page only
                    obj = pag[src]
        return obj


class FilterCall:
    def __init__(self, name, args, kwargs):
        self.name, self.args, self.kwargs = name, args, kwargs


class FilteredExpr(Expr):
    def __init__(self, base, filters):
        self.base, self.filters = base, filters

    def evaluate(self, ctx):
        v = self.base.evaluate(ctx) if self.base else None
        for f in self.filters:
            args = [a.evaluate(ctx) for a in f.args]
            kwargs = {k: e.evaluate(ctx) for k, e in f.kwargs}
            v = ctx.apply_filter(f.name, v, args, kwargs)
        return v


class Parser:
    """Recursive descent over expression tokens."""

    LITERALS = {'true': True, 'false': False, 'nil': None, 'null': None}

    def __init__(self, src):
        self.src = src
        self.toks = lex_expr(src)
        self.i = 0

    def peek(self, k=0):
        return self.toks[min(self.i + k, len(self.toks) - 1)]

    def next(self):
        t = self.toks[self.i]
        self.i = min(self.i + 1, len(self.toks) - 1)
        return t

    def accept(self, kind, val=None):
        t = self.peek()
        if t[0] == kind and (val is None or t[1] == val):
            self.next()
            return t
        return None

    def expect(self, kind, val=None):
        t = self.accept(kind, val)
        if not t:
            raise LiquidError('Expected %s%s but found %r in "%s"' % (kind, ' ' + val if val else '', self.peek()[1], self.src.strip()[:80]))
        return t

    def at_end(self):
        return self.peek()[0] == 'end'

    def primary(self):
        start = self.i
        t = self.peek()
        if t[0] == 'str':
            self.next()
            return Literal(t[1][1:-1])
        if t[0] == 'num':
            self.next()
            return Literal(float(t[1]) if '.' in t[1] else int(t[1]))
        if t[0] == 'punct' and t[1] == '(':
            self.next()
            a = self.primary()
            self.expect('range')
            b = self.primary()
            self.expect('punct', ')')
            return RangeExpr(a, b)
        if t[0] == 'id':
            self.next()
            name = t[1]
            if name in self.LITERALS and not self._has_path():
                return Literal(self.LITERALS[name])
            if name == 'empty' and not self._has_path():
                return Literal(EMPTY)
            if name == 'blank' and not self._has_path():
                return Literal(BLANK)
            path = self._path()
            return Lookup(name, path, self._source(start))
        if t[0] == 'punct' and t[1] == '[':
            self.next()
            e = self.primary()
            self.expect('punct', ']')
            path = self._path()
            return Lookup(e, path, self._source(start))
        raise LiquidError('Unexpected %r in "%s"' % (t[1], self.src.strip()[:80]))

    def _has_path(self):
        t = self.peek()
        return t[0] == 'punct' and t[1] in '.['

    def _path(self):
        path = []
        while True:
            t = self.peek()
            if t[0] == 'punct' and t[1] == '.':
                self.next()
                n = self.next()
                if n[0] not in ('id', 'num'):
                    raise LiquidError('Bad property after "." in "%s"' % self.src.strip()[:80])
                path.append(('dot', n[1]))
            elif t[0] == 'punct' and t[1] == '[':
                self.next()
                e = self.primary() if not (self.peek()[0] == 'punct' and self.peek()[1] == ']') else Literal(None)
                self.expect('punct', ']')
                path.append(('idx', e))
            else:
                return path

    def _source(self, start):
        parts = []
        for k, v in self.toks[start:self.i]:
            parts.append(v)
        return ''.join(parts)

    def filters(self):
        out = []
        while self.accept('punct', '|'):
            name = self.expect('id')[1]
            args, kwargs = [], []
            if self.accept('punct', ':'):
                while True:
                    t0, t1 = self.peek(), self.peek(1)
                    if t0[0] == 'id' and t1[0] == 'punct' and t1[1] == ':':
                        self.next()
                        self.next()
                        kwargs.append((t0[1], self.primary()))
                    else:
                        args.append(self.primary())
                    if not self.accept('punct', ','):
                        break
            out.append(FilterCall(name, args, kwargs))
        return out

    def filtered(self):
        if self.at_end():
            return FilteredExpr(None, [])
        if self.peek()[0] == 'punct' and self.peek()[1] == '|':
            base = None
        else:
            base = self.primary()
        fl = self.filters()
        return FilteredExpr(base, fl) if fl else base


def parse_output(markup):
    p = Parser(markup)
    e = p.filtered()
    if not p.at_end():
        raise LiquidError('Unexpected %r in output "%s"' % (p.peek()[1], markup.strip()[:80]))
    return e


# ---------------------------------------------------------------- conditions

class Condition:
    def __init__(self, left, op, right):
        self.left, self.op, self.right = left, op, right

    def evaluate(self, ctx):
        l = self.left.evaluate(ctx)
        if self.op is None:
            return truthy(l)
        r = self.right.evaluate(ctx)
        return compare(ctx, l, self.op, r)


def compare(ctx, l, op, r):
    if op == '==':
        return liquid_eq(l, r)
    if op in ('!=', '<>'):
        return not liquid_eq(l, r)
    if op == 'contains':
        lv, rv = to_value(l), to_value(r)
        if lv is None or lv is MISSING or rv is None:
            return False
        if isinstance(lv, str):
            return to_s(rv) in lv
        if isinstance(lv, (list, tuple)):
            return any(liquid_eq(x, rv) for x in lv)
        if isinstance(lv, dict):
            return to_s(rv) in lv
        if isinstance(lv, Drop):
            items = lv.liquid_items()
            if items is not None:
                return any(liquid_eq(x, rv) for x in items)
            return False
        return False
    lv, rv = to_value(l), to_value(r)
    if lv is None or rv is None or lv is MISSING or rv is MISSING:
        return False
    if is_number(lv) and is_number(rv) or (isinstance(lv, str) and isinstance(rv, str)):
        return {'<': lv < rv, '>': lv > rv, '<=': lv <= rv, '>=': lv >= rv}[op]
    ctx.error('comparison of %s with %s failed' % (ruby_class(lv), ruby_class(rv) if not is_number(rv) else rv))
    return False


def ruby_class(v):
    if isinstance(v, bool):
        return 'TrueClass' if v else 'FalseClass'
    if isinstance(v, int):
        return 'Integer'
    if isinstance(v, float):
        return 'Float'
    if isinstance(v, str):
        return 'String'
    if isinstance(v, (list, tuple)):
        return 'Array'
    if isinstance(v, dict):
        return 'Hash'
    if isinstance(v, Drop):
        return type(v).__name__
    return type(v).__name__


class ConditionChain:
    def __init__(self, conds, joins):
        self.conds, self.joins = conds, joins

    def evaluate(self, ctx):
        # Liquid (Condition#evaluate): left to right with short-circuit; grouping is right-assoc,
        # so `a and b or c` == `a and (b or c)`.
        res = None
        for i, c in enumerate(self.conds):
            res = c.evaluate(ctx)
            if i >= len(self.joins):
                break
            j = self.joins[i]
            if j == 'or' and truthy(res):
                break
            if j == 'and' and not truthy(res):
                break
        return res


def parse_condition(markup):
    p = Parser(markup)
    conds, joins = [], []
    while True:
        left = p.primary()
        if p.peek()[0] == 'punct' and p.peek()[1] == '|':
            # lax: Shopify ignores filters in conditions? no — it errors in strict mode. Evaluate them.
            left = FilteredExpr(left, p.filters())
        op = None
        right = None
        t = p.peek()
        if t[0] == 'cmp':
            op = p.next()[1]
            right = p.primary()
        elif t[0] == 'id' and t[1] == 'contains':
            p.next()
            op = 'contains'
            right = p.primary()
        conds.append(Condition(left, op, right))
        t = p.peek()
        if t[0] == 'id' and t[1] in ('and', 'or'):
            joins.append(p.next()[1])
            continue
        break
    if not p.at_end():
        raise LiquidError('Unexpected %r in condition "%s"' % (p.peek()[1], markup.strip()[:80]))
    return ConditionChain(conds, joins)


# --------------------------------------------------------------------------- nodes

class Node:
    line = 0

    def render(self, ctx, out):
        raise NotImplementedError


class Text(Node):
    def __init__(self, s):
        self.s = s

    def render(self, ctx, out):
        out.append(self.s)


class Output(Node):
    def __init__(self, expr, line, markup):
        self.expr, self.line, self.markup = expr, line, markup

    def render(self, ctx, out):
        ctx.line = self.line
        try:
            v = self.expr.evaluate(ctx) if self.expr else None
        except (BreakInterrupt, ContinueInterrupt):
            raise
        except LiquidError as e:
            ctx.error(str(e))
            return
        out.append(ctx.env.output_hook(ctx, v))


class Block:
    """A list of nodes."""

    def __init__(self, nodes):
        self.nodes = nodes

    def render(self, ctx, out):
        for n in self.nodes:
            n.render(ctx, out)


def render_block(block, ctx):
    out = []
    block.render(ctx, out)
    return ''.join(out)


class Unknown(Node):
    def __init__(self, name, line, body=None):
        self.name, self.line, self.body = name, line, body

    def render(self, ctx, out):
        if self.body:
            self.body.render(ctx, out)


# ---------------------------------------------------------------- template parser

class TemplateParser:
    def __init__(self, tokens, filename, env):
        self.toks = tokens
        self.i = 0
        self.filename = filename
        self.env = env
        self.schema = None
        self.layout = MISSING

    def err(self, line, msg):
        self.env.record('error', self.filename, line, msg)

    def parse_body(self, ends=()):
        nodes = []
        while self.i < len(self.toks):
            t = self.toks[self.i]
            self.i += 1
            if t.kind == 'text':
                if t.markup:
                    nodes.append(Text(t.markup))
            elif t.kind == 'output':
                try:
                    nodes.append(Output(parse_output(t.markup), t.line, t.markup))
                except LiquidError as e:
                    self.err(t.line, 'Syntax error in output: %s' % e)
            elif t.kind == 'raw':
                n = self.raw_block(t)
                if n:
                    nodes.append(n)
            elif t.kind == 'tag':
                if t.name in ends:
                    return Block(nodes), t
                if t.name == '#':
                    continue
                handler = TAGS.get(t.name)
                if handler is None:
                    if t.name.startswith('end') or t.name in ('else', 'elsif', 'when'):
                        self.err(t.line, "Unexpected '%s' tag (no open block)" % t.name)
                        continue
                    self.err(t.line, "Unknown tag '%s'" % t.name)
                    self.env.unknown('tag', t.name, self.filename, t.line)
                    continue
                try:
                    node = handler(self, t)
                except LiquidError as e:
                    self.err(t.line, "Syntax error in '%s': %s" % (t.name, e))
                    continue
                if node is not None:
                    node.line = t.line
                    nodes.append(node)
        if ends:
            return Block(nodes), None
        return Block(nodes), None

    def block_until(self, opener, ends):
        body, end = self.parse_body(ends)
        if end is None:
            self.err(opener.line, "'%s' tag was never closed" % opener.name)
        return body, end

    def raw_block(self, t):
        if t.name == 'raw':
            return Text(t.body)
        if t.name in ('comment', 'doc'):
            return None
        if t.name == 'schema':
            try:
                self.schema = json.loads(t.body)
            except ValueError as e:
                self.err(t.line, 'Invalid JSON in schema: %s' % e)
                self.schema = {}
            return None
        if t.name in ('javascript', 'stylesheet'):
            return StaticAsset(t.name, t.body)
        return None


TAGS = {}


def tag(name):
    def deco(fn):
        TAGS[name] = fn
        return fn
    return deco


class StaticAsset(Node):
    def __init__(self, kind, body):
        self.kind, self.body = kind, body

    def render(self, ctx, out):
        key = (self.kind, ctx.template_name)
        if key in ctx.env.page_assets:
            return
        ctx.env.page_assets.add(key)
        if self.kind == 'javascript':
            out.append('<script>%s</script>' % self.body)
        else:
            out.append('<style>%s</style>' % self.body)


# ---- assign / capture / echo / increment / decrement / cycle

class Assign(Node):
    def __init__(self, var, expr):
        self.var, self.expr = var, expr

    def render(self, ctx, out):
        ctx.line = self.line
        try:
            ctx.assign(self.var, self.expr.evaluate(ctx))
        except LiquidError as e:
            ctx.error(str(e))


@tag('assign')
def t_assign(p, t):
    m = re.match(r'([\w\-.\[\]\'"]+)\s*=\s*(.*)$', t.markup, re.S)
    if not m:
        raise LiquidError('Syntax: assign var = value')
    return Assign(m.group(1), parse_output(m.group(2)))


class Capture(Node):
    def __init__(self, var, body):
        self.var, self.body = var, body

    def render(self, ctx, out):
        ctx.assign(self.var, render_block(self.body, ctx))


@tag('capture')
def t_capture(p, t):
    var = t.markup.strip().strip('\'"')
    body, _ = p.block_until(t, ('endcapture',))
    return Capture(var, body)


@tag('echo')
def t_echo(p, t):
    return Output(parse_output(t.markup), t.line, t.markup)


class Counter(Node):
    def __init__(self, var, delta):
        self.var, self.delta = var, delta

    def render(self, ctx, out):
        c = ctx.env_counters
        if self.delta > 0:
            v = c.get(self.var, 0)
            out.append(str(v))
            c[self.var] = v + 1
        else:
            v = c.get(self.var, 0) - 1
            c[self.var] = v
            out.append(str(v))


@tag('increment')
def t_inc(p, t):
    return Counter(t.markup.strip(), 1)


@tag('decrement')
def t_dec(p, t):
    return Counter(t.markup.strip(), -1)


class Cycle(Node):
    def __init__(self, group, values):
        self.group, self.values = group, values

    def render(self, ctx, out):
        key = self.group.evaluate(ctx) if self.group else tuple(id(v) for v in self.values)
        key = ('cycle', to_s(key) if self.group else key)
        idx = ctx.cycles.get(key, 0)
        out.append(to_s(self.values[idx % len(self.values)].evaluate(ctx)))
        ctx.cycles[key] = idx + 1


@tag('cycle')
def t_cycle(p, t):
    markup = t.markup
    group = None
    m = re.match(r"^\s*('[^']*'|\"[^\"]*\"|[\w.]+)\s*:(?!:)(.*)$", markup, re.S)
    if m:
        group = Parser(m.group(1)).primary()
        markup = m.group(2)
    pr = Parser(markup)
    vals = [pr.primary()]
    while pr.accept('punct', ','):
        vals.append(pr.primary())
    return Cycle(group, vals)


# ---- if / unless / case

class If(Node):
    def __init__(self, branches, else_block, negate=False):
        self.branches, self.else_block, self.negate = branches, else_block, negate

    def render(self, ctx, out):
        ctx.line = self.line
        for i, (cond, block) in enumerate(self.branches):
            try:
                r = cond.evaluate(ctx)
            except LiquidError as e:
                ctx.error(str(e))
                r = False
            if i == 0 and self.negate:
                r = not r
            if r:
                block.render(ctx, out)
                return
        if self.else_block:
            self.else_block.render(ctx, out)


def _if_like(p, t, endname, negate):
    branches = []
    else_block = None
    cond = parse_condition(t.markup)
    while True:
        body, end = p.block_until(t, ('elsif', 'else', endname))
        if else_block is None and cond is not None:
            branches.append((cond, body))
        if end is None:
            break
        if end.name == 'elsif':
            cond = parse_condition(end.markup)
            continue
        if end.name == 'else':
            body2, end2 = p.block_until(t, (endname,))
            else_block = body2
            break
        break
    return If(branches, else_block, negate)


@tag('if')
def t_if(p, t):
    return _if_like(p, t, 'endif', False)


@tag('unless')
def t_unless(p, t):
    return _if_like(p, t, 'endunless', True)


class Case(Node):
    def __init__(self, expr, whens, else_block):
        self.expr, self.whens, self.else_block = expr, whens, else_block

    def render(self, ctx, out):
        ctx.line = self.line
        v = self.expr.evaluate(ctx)
        matched = False
        for vals, block in self.whens:
            for e in vals:
                if liquid_eq(e.evaluate(ctx), v):
                    block.render(ctx, out)
                    matched = True
                    break
        if not matched and self.else_block:
            self.else_block.render(ctx, out)


@tag('case')
def t_case(p, t):
    expr = parse_output(t.markup)
    whens = []
    else_block = None
    # skip until first when/else
    body, end = p.block_until(t, ('when', 'else', 'endcase'))
    while end is not None and end.name != 'endcase':
        if end.name == 'when':
            pr = Parser(end.markup)
            vals = [pr.primary()]
            while True:
                if pr.accept('punct', ','):
                    vals.append(pr.primary())
                elif pr.peek()[0] == 'id' and pr.peek()[1] == 'or':
                    pr.next()
                    vals.append(pr.primary())
                else:
                    break
            body, end = p.block_until(t, ('when', 'else', 'endcase'))
            whens.append((vals, body))
        elif end.name == 'else':
            body, end = p.block_until(t, ('when', 'else', 'endcase'))
            else_block = body
    return Case(expr, whens, else_block)


# ---- for / tablerow / break / continue

class ForloopDrop(Drop):
    kind = 'forloop'

    def __init__(self, name, length, parent):
        self.name, self.length, self.parentloop, self.i = name, length, parent, 0

    def liquid_get(self, key):
        i, n = self.i, self.length
        return {
            'index': i + 1, 'index0': i, 'rindex': n - i, 'rindex0': n - i - 1,
            'first': i == 0, 'last': i == n - 1, 'length': n, 'parentloop': self.parentloop,
            'name': self.name,
        }.get(key, MISSING)


def iter_items(ctx, coll):
    coll = coll if not isinstance(coll, Sentinel) else coll.num
    if coll is None or coll is MISSING or coll is False:
        return []
    if isinstance(coll, range):
        return list(coll)
    if isinstance(coll, (list, tuple)):
        return list(coll)
    if isinstance(coll, dict):
        return [[k, v] for k, v in coll.items()]
    if isinstance(coll, str):
        return [coll] if coll else []
    if isinstance(coll, Drop):
        items = coll.liquid_items()
        if items is not None:
            return list(items)
        return [coll]
    if is_number(coll):
        return [coll]
    return []


class For(Node):
    def __init__(self, var, coll, attrs, reversed_, body, else_block, markup):
        self.var, self.coll, self.attrs, self.reversed = var, coll, attrs, reversed_
        self.body, self.else_block, self.markup = body, else_block, markup

    def render(self, ctx, out):
        ctx.line = self.line
        try:
            coll = self.coll.evaluate(ctx)
        except LiquidError as e:
            ctx.error(str(e))
            coll = None
        items = iter_items(ctx, coll)
        offset = 0
        if 'offset' in self.attrs:
            o = self.attrs['offset']
            if o == 'continue':
                offset = ctx.for_offsets.get(self.markup, 0)
            else:
                offset = to_int(o.evaluate(ctx))
        limit = None
        if 'limit' in self.attrs:
            lv = self.attrs['limit'].evaluate(ctx)
            limit = None if lv is None else to_int(lv)
        if offset:
            items = items[offset:]
        if limit is not None:
            items = items[:max(limit, 0)]
        ctx.for_offsets[self.markup] = offset + len(items)
        if self.reversed:
            items = items[::-1]
        if not items:
            if self.else_block:
                self.else_block.render(ctx, out)
            return
        parent = ctx.resolve_quiet('forloop')
        loop = ForloopDrop('%s-%s' % (self.var, self.markup), len(items), parent)
        ctx.push({'forloop': loop})
        try:
            for i, it in enumerate(items):
                loop.i = i
                ctx.scopes[-1][self.var] = it
                try:
                    self.body.render(ctx, out)
                except ContinueInterrupt:
                    continue
                except BreakInterrupt:
                    break
        finally:
            ctx.pop()


@tag('for')
def t_for(p, t):
    m = re.match(r'(\w+)\s+in\s+(\([^)]*\)|[^\s]+)\s*(.*)$', t.markup.strip(), re.S)
    if not m:
        raise LiquidError('Syntax: for item in collection')
    var, coll_src, rest = m.group(1), m.group(2), m.group(3)
    coll = Parser(coll_src).primary()
    attrs = {}
    reversed_ = False
    pr = Parser(rest)
    while not pr.at_end():
        tk = pr.next()
        if tk[0] == 'id' and tk[1] == 'reversed':
            reversed_ = True
        elif tk[0] == 'id' and tk[1] in ('limit', 'offset'):
            pr.expect('punct', ':')
            if pr.peek()[0] == 'id' and pr.peek()[1] == 'continue':
                pr.next()
                attrs[tk[1]] = 'continue'
            else:
                attrs[tk[1]] = pr.primary()
        elif tk[0] == 'punct' and tk[1] == ',':
            continue
        else:
            raise LiquidError('Unexpected %r in for tag' % (tk[1],))
    body, end = p.block_until(t, ('else', 'endfor'))
    else_block = None
    if end is not None and end.name == 'else':
        else_block, _ = p.block_until(t, ('endfor',))
    return For(var, coll, attrs, reversed_, body, else_block, t.markup.strip())


class Interrupt(Node):
    def __init__(self, kind):
        self.kind = kind

    def render(self, ctx, out):
        if self.kind == 'break':
            raise BreakInterrupt()
        raise ContinueInterrupt()


@tag('break')
def t_break(p, t):
    return Interrupt('break')


@tag('continue')
def t_continue(p, t):
    return Interrupt('continue')


class TableRow(Node):
    def __init__(self, var, coll, attrs, body):
        self.var, self.coll, self.attrs, self.body = var, coll, attrs, body

    def render(self, ctx, out):
        items = iter_items(ctx, self.coll.evaluate(ctx))
        cols = to_int(self.attrs['cols'].evaluate(ctx)) if 'cols' in self.attrs else len(items) or 1
        if 'offset' in self.attrs:
            items = items[to_int(self.attrs['offset'].evaluate(ctx)):]
        if 'limit' in self.attrs:
            items = items[:to_int(self.attrs['limit'].evaluate(ctx))]
        out.append('<tr class="row1">\n')
        loop = ForloopDrop('tablerow', len(items), None)
        ctx.push({'tablerowloop': loop, 'forloop': loop})
        try:
            for i, it in enumerate(items):
                loop.i = i
                ctx.scopes[-1][self.var] = it
                col = i % cols
                if col == 0 and i > 0:
                    out.append('</tr>\n<tr class="row%d">' % (i // cols + 1))
                out.append('<td class="col%d">' % (col + 1))
                try:
                    self.body.render(ctx, out)
                except BreakInterrupt:
                    out.append('</td>')
                    break
                except ContinueInterrupt:
                    pass
                out.append('</td>')
        finally:
            ctx.pop()
        out.append('</tr>\n')


@tag('tablerow')
def t_tablerow(p, t):
    m = re.match(r'(\w+)\s+in\s+(\([^)]*\)|[^\s]+)\s*(.*)$', t.markup.strip(), re.S)
    if not m:
        raise LiquidError('Syntax: tablerow item in collection')
    attrs = {}
    pr = Parser(m.group(3))
    while not pr.at_end():
        tk = pr.next()
        if tk[0] == 'id':
            pr.expect('punct', ':')
            attrs[tk[1]] = pr.primary()
    body, _ = p.block_until(t, ('endtablerow',))
    return TableRow(m.group(1), Parser(m.group(2)).primary(), attrs, body)


# ---- render / include

class Render(Node):
    def __init__(self, name, kwargs, with_expr, for_expr, alias, isolated, markup):
        self.name, self.kwargs, self.with_expr, self.for_expr = name, kwargs, with_expr, for_expr
        self.alias, self.isolated, self.markup = alias, isolated, markup

    def render(self, ctx, out):
        ctx.line = self.line
        name = self.name.evaluate(ctx) if isinstance(self.name, Expr) else self.name
        if not self.isolated:
            ctx.env.record('warning', ctx.template_name, self.line, "Deprecated tag 'include' used for '%s' (use render)" % name)
        tpl = ctx.env.load_snippet(to_s(name), ctx.template_name, self.line)
        if tpl is None:
            out.append('')
            return
        args = {k: e.evaluate(ctx) for k, e in self.kwargs}
        alias = self.alias or to_s(name).split('/')[-1]
        if self.for_expr is not None:
            items = iter_items(ctx, self.for_expr.evaluate(ctx))
            loop = ForloopDrop('render', len(items), None)
            for i, it in enumerate(items):
                loop.i = i
                a = dict(args)
                a[alias] = it
                a['forloop'] = loop
                self._run(ctx, tpl, a, out)
            return
        if self.with_expr is not None:
            args[alias] = self.with_expr.evaluate(ctx)
        self._run(ctx, tpl, args, out)

    def _run(self, ctx, tpl, args, out):
        if self.isolated:
            sub = ctx.isolated(tpl.name, args)
        else:
            sub = ctx
            sub.push(args)
        prev_name = sub.template_name
        sub.template_name = tpl.name
        sub.depth += 1
        if sub.depth > 40:
            ctx.error('Nesting too deep')
            return
        try:
            tpl.root.render(sub, out)
        except (BreakInterrupt, ContinueInterrupt):
            pass
        finally:
            sub.depth -= 1
            sub.template_name = prev_name
            if not self.isolated:
                sub.pop()


def _render_like(p, t, isolated):
    markup = t.markup.strip()
    pr = Parser(markup)
    first = pr.primary()
    if isinstance(first, Literal):
        name = first.v
    else:
        if isolated:
            raise LiquidError('render tag needs a quoted snippet name')
        name = first
    with_expr = for_expr = alias = None
    kwargs = []
    while not pr.at_end():
        tk = pr.peek()
        if tk[0] == 'id' and tk[1] in ('with', 'for') and not (pr.peek(1)[0] == 'punct' and pr.peek(1)[1] == ':'):
            pr.next()
            e = pr.primary()
            if tk[1] == 'with':
                with_expr = e
            else:
                for_expr = e
            if pr.peek()[0] == 'id' and pr.peek()[1] == 'as':
                pr.next()
                alias = pr.expect('id')[1]
            continue
        if tk[0] == 'punct' and tk[1] == ',':
            pr.next()
            continue
        if tk[0] == 'id' and pr.peek(1)[0] == 'punct' and pr.peek(1)[1] == ':':
            key = pr.next()[1]
            pr.next()
            val = pr.primary()
            if pr.peek()[0] == 'punct' and pr.peek()[1] == '|':
                val = FilteredExpr(val, pr.filters())
            kwargs.append((key, val))
            continue
        raise LiquidError('Unexpected %r in render tag' % (tk[1],))
    return Render(name, kwargs, with_expr, for_expr, alias, isolated, markup)


@tag('render')
def t_render(p, t):
    return _render_like(p, t, True)


@tag('include')
def t_include(p, t):
    return _render_like(p, t, False)


# ---- layout

class LayoutNode(Node):
    def __init__(self, expr):
        self.expr = expr

    def render(self, ctx, out):
        v = self.expr.evaluate(ctx) if self.expr else None
        ctx.env.layout_override = v if v is not None else False


@tag('layout')
def t_layout(p, t):
    m = t.markup.strip()
    if m == 'none':
        return LayoutNode(None)
    return LayoutNode(Parser(m).primary())


# ---- Shopify: section / sections / style / form / paginate / content_for

class SectionTag(Node):
    def __init__(self, expr):
        self.expr = expr

    def render(self, ctx, out):
        ctx.line = self.line
        out.append(ctx.env.hooks['section'](ctx, to_s(self.expr.evaluate(ctx))))


@tag('section')
def t_section(p, t):
    return SectionTag(Parser(t.markup).primary())


class SectionsTag(Node):
    def __init__(self, expr):
        self.expr = expr

    def render(self, ctx, out):
        ctx.line = self.line
        out.append(ctx.env.hooks['sections'](ctx, to_s(self.expr.evaluate(ctx))))


@tag('sections')
def t_sections(p, t):
    return SectionsTag(Parser(t.markup).primary())


class StyleTag(Node):
    def __init__(self, body):
        self.body = body

    def render(self, ctx, out):
        out.append('<style data-shopify>')
        self.body.render(ctx, out)
        out.append('</style>')


@tag('style')
def t_style(p, t):
    body, _ = p.block_until(t, ('endstyle',))
    return StyleTag(body)


class FormTag(Node):
    def __init__(self, ftype, obj, attrs, body):
        self.ftype, self.obj, self.attrs, self.body = ftype, obj, attrs, body

    def render(self, ctx, out):
        ctx.line = self.line
        ftype = to_s(self.ftype.evaluate(ctx))
        obj = self.obj.evaluate(ctx) if self.obj is not None else None
        attrs = [(k, e.evaluate(ctx)) for k, e in self.attrs]
        open_html, close_html, form_obj = ctx.env.hooks['form'](ctx, ftype, obj, attrs)
        out.append(open_html)
        ctx.push({'form': form_obj})
        try:
            self.body.render(ctx, out)
        finally:
            ctx.pop()
        out.append(close_html)


@tag('form')
def t_form(p, t):
    pr = Parser(t.markup)
    ftype = pr.primary()
    obj = None
    attrs = []
    while pr.accept('punct', ','):
        tk0, tk1 = pr.peek(), pr.peek(1)
        if tk0[0] == 'id' and tk1[0] == 'punct' and tk1[1] == ':':
            pr.next()
            pr.next()
            attrs.append((tk0[1], pr.primary()))
        else:
            obj = pr.primary()
    body, _ = p.block_until(t, ('endform',))
    return FormTag(ftype, obj, attrs, body)


class Paginate(Node):
    def __init__(self, coll, by, attrs, body, source):
        self.coll, self.by, self.attrs, self.body, self.source = coll, by, attrs, body, source

    def render(self, ctx, out):
        ctx.line = self.line
        full = self.coll.evaluate(ctx)
        items = iter_items(ctx, full)
        per = to_int(self.by.evaluate(ctx)) if self.by else 20
        if per < 1 or per > 250:
            ctx.error('paginate: page size must be between 1 and 250 (got %s)' % per)
            per = max(1, min(per, 250))
        window = to_int(self.attrs['window_size'].evaluate(ctx)) if 'window_size' in self.attrs else 3
        page_obj, sliced = ctx.env.hooks['paginate'](ctx, items, per, window)
        ctx.paginated[self.source] = sliced
        ctx.push({'paginate': page_obj})
        try:
            self.body.render(ctx, out)
        finally:
            ctx.pop()
            ctx.paginated.pop(self.source, None)


@tag('paginate')
def t_paginate(p, t):
    m = re.match(r'(.+?)\s+by\s+([^\s,]+)\s*,?\s*(.*)$', t.markup.strip(), re.S)
    if not m:
        raise LiquidError('Syntax: paginate collection.products by 12')
    src = m.group(1).strip()
    pr = Parser(src)
    coll = pr.primary()
    by = Parser(m.group(2)).primary()
    attrs = {}
    pr2 = Parser(m.group(3))
    while not pr2.at_end():
        tk = pr2.next()
        if tk[0] == 'id':
            pr2.expect('punct', ':')
            attrs[tk[1]] = pr2.primary()
    body, _ = p.block_until(t, ('endpaginate',))
    return Paginate(coll, by, attrs, body, coll.source if isinstance(coll, Lookup) else src)


class ContentFor(Node):
    def __init__(self, markup):
        self.markup = markup

    def render(self, ctx, out):
        out.append(ctx.env.hooks['content_for'](ctx, self.markup))


@tag('content_for')
def t_content_for(p, t):
    return ContentFor(t.markup)


# --------------------------------------------------------------------------- template / context

class Template:
    def __init__(self, name, source, env):
        self.name = name
        toks = tokenize(source, name, env)
        tp = TemplateParser(toks, name, env)
        self.root, _ = tp.parse_body()
        self.schema = tp.schema


class Context:
    def __init__(self, env, globals_, template_name):
        self.env = env
        self.globals = globals_
        self.scopes = [{}]
        self.template_name = template_name
        self.line = 0
        self.paginated = {}
        self.cycles = {}
        self.for_offsets = {}
        self.env_counters = {}
        self.depth = 0

    def isolated(self, name, args):
        c = Context(self.env, self.globals, name)
        c.scopes = [dict(args)]
        c.env_counters = self.env_counters
        c.depth = self.depth
        return c

    def push(self, d):
        self.scopes.append(d)

    def pop(self):
        self.scopes.pop()

    def assign(self, var, value):
        # assign is global to the template (not block scoped); for loops push scopes,
        # Liquid writes to the outermost (environment) scope
        self.scopes[0][var] = value

    def resolve_quiet(self, name):
        for s in reversed(self.scopes):
            if name in s:
                return s[name]
        return self.globals.get(name)

    def resolve(self, name):
        for s in reversed(self.scopes):
            if name in s:
                return s[name]
        if name in self.globals:
            v = self.globals[name]
            return v() if callable(v) and not isinstance(v, Drop) else v
        self.env.undefined_variable(self, name)
        return None

    def lookup(self, obj, key, path, is_dot):
        return self.env.lookup(self, obj, key, path, is_dot)

    def apply_filter(self, name, v, args, kwargs):
        f = self.env.filters.get(name)
        if f is None:
            self.env.unknown('filter', name, self.template_name, self.line)
            self.env.record('error', self.template_name, self.line, "Unknown filter '%s'" % name)
            return v
        try:
            return f(self, v, *args, **kwargs)
        except LiquidError as e:
            self.error('%s: %s' % (name, e))
            return None
        except TypeError as e:
            self.error("filter '%s' got bad arguments: %s" % (name, e))
            return v
        except (ValueError, ZeroDivisionError, AttributeError, IndexError, KeyError) as e:
            self.error("filter '%s' failed: %s: %s" % (name, type(e).__name__, e))
            return None

    def error(self, msg):
        self.env.record('error', self.template_name, self.line, 'Liquid error: %s' % msg)


class Environment:
    def __init__(self):
        self.filters = {}
        self.hooks = {}
        self.report = []      # (level, file, line, message)
        self._seen = set()
        self.unknowns = {}
        self.page_assets = set()
        self.layout_override = MISSING
        self.loader = None
        self.templates = {}
        self.current_page = ''

    # recorded once per (level, file, line, message), with the pages it occurred on
    def record(self, level, file, line, msg):
        key = (level, file, line, msg)
        if key not in self._seen:
            self._seen.add(key)
            self.report.append({'level': level, 'file': file, 'line': line, 'msg': msg, 'pages': {self.current_page}})
        else:
            for r in self.report:
                if (r['level'], r['file'], r['line'], r['msg']) == key:
                    r['pages'].add(self.current_page)
                    break

    def unknown(self, kind, name, file, line):
        self.unknowns.setdefault((kind, name), set()).add('%s:%s' % (file, line))

    def undefined_variable(self, ctx, name):
        if self.hooks.get('undefined'):
            self.hooks['undefined'](ctx, name)

    def output_hook(self, ctx, v):
        h = self.hooks.get('output')
        return h(ctx, v) if h else to_s(v)

    def lookup(self, ctx, obj, key, path, is_dot):
        h = self.hooks.get('lookup')
        return h(ctx, obj, key, path, is_dot)

    def parse(self, name, source):
        return Template(name, source, self)

    def get_template(self, name):
        if name not in self.templates:
            src = self.loader(name)
            if src is None:
                return None
            self.templates[name] = Template(name, src, self)
        return self.templates[name]

    def load_snippet(self, name, file, line):
        tpl = self.get_template('snippets/%s.liquid' % name)
        if tpl is None:
            self.record('error', file, line, "Liquid error: Could not find asset snippets/%s.liquid" % name)
        return tpl

    def render(self, tpl, globals_, scope=None):
        ctx = Context(self, globals_, tpl.name)
        if scope:
            ctx.scopes = [dict(scope)]
        out = []
        try:
            tpl.root.render(ctx, out)
        except (BreakInterrupt, ContinueInterrupt):
            pass
        return ''.join(out), ctx
