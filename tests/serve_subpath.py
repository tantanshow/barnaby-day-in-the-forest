#!/usr/bin/env python3
"""Serve the static site under a subpath, like GitHub Pages project sites.
Usage: python3 serve_subpath.py [port] [subpath] [directory]
Default: http://127.0.0.1:4188/barnaby-time/
"""
import http.server
import os
import sys
from urllib.parse import unquote, urlsplit

port = int(sys.argv[1]) if len(sys.argv) > 1 else 4188
prefix = "/" + (sys.argv[2] if len(sys.argv) > 2 else "barnaby-time").strip("/") + "/"
root = os.path.abspath(sys.argv[3] if len(sys.argv) > 3 else os.path.join(os.path.dirname(__file__), "..", "docs"))


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".webp": "image/webp", ".js": "text/javascript", ".woff": "font/woff"}

    def translate_path(self, path):
        path = unquote(urlsplit(path).path)
        if path == prefix[:-1]:
            path = prefix
        if not path.startswith(prefix):
            return os.path.join(root, "__not_found__")
        rel = path[len(prefix):]
        if rel.endswith("/") or rel == "":
            rel += "index.html"
        full = os.path.normpath(os.path.join(root, rel))
        if not full.startswith(root):
            return os.path.join(root, "__not_found__")
        return full

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
