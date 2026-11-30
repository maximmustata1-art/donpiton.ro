#!/usr/bin/env python3
"""Static checker for the Don Piton theme (no Shopify CLI offline).

Usage:  python3 -I /home/claude/donpiton-theme/_tools/check.py [path ...]
Default path: /home/claude/donpiton-theme/theme

Checks:
  * every .json file parses (Shopify /* */ header comments stripped)
  * every .liquid file: {% schema %} body is valid JSON with a "name"
  * balanced paired Liquid tags (if/unless/case/for/capture/form/paginate/
    comment/raw/style/javascript/stylesheet/schema/tablerow/doc)
  * balanced {{ }} and {% %} delimiters
  * section schema setting ids unique; block types unique
  * 't' filter keys used in theme exist in locales/en.default.json and ro.json
  * asset_url references point to files that exist in assets/
  * 'render' snippet names exist in snippets/
"""
import json, os, re, sys

ROOT_DEFAULT = __import__("os").path.dirname(__import__("os").path.dirname(__import__("os").path.abspath(__file__)))
PAIRED = ["if", "unless", "case", "for", "capture", "form", "paginate", "comment",
          "raw", "style", "javascript", "stylesheet", "schema", "tablerow", "doc"]

def strip_json_comment(txt):
    return re.sub(r"^\s*/\*.*?\*/", "", txt, flags=re.S)

def flatten(d, prefix=""):
    out = {}
    if isinstance(d, dict):
        for k, v in d.items():
            out.update(flatten(v, f"{prefix}.{k}" if prefix else k))
    else:
        out[prefix] = d
    return out

def check_liquid(path, txt, errors):
    # raw/comment bodies are skipped for tag balance
    body = re.sub(r"{%-?\s*raw\s*-?%}.*?{%-?\s*endraw\s*-?%}", "", txt, flags=re.S)
    body = re.sub(r"{%-?\s*comment\s*-?%}.*?{%-?\s*endcomment\s*-?%}", "", body, flags=re.S)
    body = re.sub(r"{%-?\s*doc\s*-?%}.*?{%-?\s*enddoc\s*-?%}", "", body, flags=re.S)
    if body.count("{{") != body.count("}}"):
        errors.append(f"{path}: unbalanced {{{{ }}}} ({body.count('{{')} vs {body.count('}}')})")
    if body.count("{%") != body.count("%}"):
        errors.append(f"{path}: unbalanced {{% %}} ({body.count('{%')} vs {body.count('%}')})")
    tags = re.findall(r"{%-?\s*(\w+)", body)
    # handle {% liquid %} blocks: tags inside are line-based
    for m in re.finditer(r"{%-?\s*liquid\b(.*?)-?%}", body, flags=re.S):
        for line in m.group(1).splitlines():
            w = line.strip().split(" ")[0] if line.strip() else ""
            if w:
                tags.append(w)
    stack_counts = {t: 0 for t in PAIRED}
    for t in tags:
        if t in stack_counts:
            stack_counts[t] += 1
        elif t.startswith("end") and t[3:] in stack_counts:
            stack_counts[t[3:]] -= 1
    for t, c in stack_counts.items():
        if c != 0:
            errors.append(f"{path}: '{t}' opened/closed mismatch ({c:+d})")
    m = re.search(r"{%-?\s*schema\s*-?%}(.*?){%-?\s*endschema\s*-?%}", txt, flags=re.S)
    if m:
        try:
            schema = json.loads(m.group(1))
        except Exception as e:
            errors.append(f"{path}: schema JSON invalid: {e}")
            return
        if "/sections/" in path and "name" not in schema:
            errors.append(f"{path}: schema missing 'name'")
        ids = [s.get("id") for s in schema.get("settings", []) if s.get("id")]
        if len(ids) != len(set(ids)):
            errors.append(f"{path}: duplicate section setting ids")
        types = [b.get("type") for b in schema.get("blocks", [])]
        if len(types) != len(set(types)):
            errors.append(f"{path}: duplicate block types")
        for b in schema.get("blocks", []):
            bids = [s.get("id") for s in b.get("settings", []) if s.get("id")]
            if len(bids) != len(set(bids)):
                errors.append(f"{path}: duplicate setting ids in block {b.get('type')}")
        name = schema.get("name", "")
        if isinstance(name, str) and len(name) > 25:
            errors.append(f"{path}: schema name longer than 25 chars ('{name}')")

def main():
    roots = sys.argv[1:] or [ROOT_DEFAULT]
    errors, warnings = [], []
    theme_root = ROOT_DEFAULT
    locale_keys = {}
    for lf in ("ro.default.json", "en.json"):
        p = os.path.join(theme_root, "locales", lf)
        if os.path.exists(p):
            try:
                locale_keys[lf] = set(flatten(json.loads(strip_json_comment(open(p).read()))).keys())
            except Exception as e:
                errors.append(f"{p}: invalid JSON: {e}")
    assets = set(os.listdir(os.path.join(theme_root, "assets"))) if os.path.isdir(os.path.join(theme_root, "assets")) else set()
    snippets = {f[:-7] for f in os.listdir(os.path.join(theme_root, "snippets"))} if os.path.isdir(os.path.join(theme_root, "snippets")) else set()
    files = []
    for r in roots:
        if os.path.isfile(r):
            files.append(r)
        else:
            for dp, dns, fs in os.walk(r):
                dns[:] = [d for d in dns if not d.startswith("_") and d != "theme"]
                for f in fs:
                    files.append(os.path.join(dp, f))
    used_keys = set()
    for path in sorted(files):
        if path.endswith(".json"):
            try:
                json.loads(strip_json_comment(open(path).read()))
            except Exception as e:
                errors.append(f"{path}: invalid JSON: {e}")
        elif path.endswith(".liquid"):
            txt = open(path).read()
            check_liquid(path, txt, errors)
            for k in re.findall(r"['\"]([a-z0-9_.-]+)['\"]\s*\|\s*t\b", txt):
                used_keys.add((k, path))
            for a in re.findall(r"['\"]([\w.-]+\.(?:js|css|svg|png|jpg|webp|woff2))['\"]\s*\|\s*asset_url", txt):
                if a not in assets:
                    warnings.append(f"{path}: asset '{a}' not found in assets/ (may belong to another agent)")
            for s in re.findall(r"{%-?\s*render\s+['\"]([\w-]+)['\"]", txt):
                if s not in snippets:
                    warnings.append(f"{path}: snippet '{s}' not found (may belong to another agent)")
    for lf, keys in locale_keys.items():
        for k, p in sorted(used_keys):
            if k not in keys:
                warnings.append(f"{p}: translation key '{k}' missing in {lf}")
    for e in errors:
        print("ERROR  ", e)
    for w in warnings:
        print("WARN   ", w)
    print(f"\n{len(errors)} error(s), {len(warnings)} warning(s) across {len(files)} file(s)")
    sys.exit(1 if errors else 0)

if __name__ == "__main__":
    main()
