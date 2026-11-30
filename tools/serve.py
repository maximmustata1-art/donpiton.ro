#!/usr/bin/env python3
"""Serve a built preview site under its base path, the way GitHub Pages does.

usage: python3 -I tools/serve.py <site_dir> [base=/donpiton.ro/] [port=8800]
Unknown paths answer with the site's 404.html (status 404), like GitHub Pages.
"""
import http.server
import sys
from pathlib import Path
from urllib.parse import urlparse, unquote

site = Path(sys.argv[1]).resolve()
base = sys.argv[2] if len(sys.argv) > 2 else '/donpiton.ro/'
port = int(sys.argv[3]) if len(sys.argv) > 3 else 8800
if not base.endswith('/'):
    base += '/'


class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        p = unquote(urlparse(path).path)
        if not p.startswith(base):
            return str(site / '__missing__')
        full = site / p[len(base):]
        if full.is_dir():
            full = full / 'index.html'
        return str(full)

    def send_error(self, code, message=None, explain=None):
        nf = site / '404.html'
        if code == 404 and nf.is_file():
            body = nf.read_bytes()
            self.send_response(404)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().send_error(code, message, explain)

    def log_message(self, *a):
        pass


print('serving %s at http://127.0.0.1:%d%s' % (site, port, base), flush=True)
http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
