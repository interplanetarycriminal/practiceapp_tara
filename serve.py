#!/usr/bin/env python3
"""Run TARA from this folder: python3 serve.py [port] [--no-open]

Nothing to install, nothing sent anywhere: it only answers this computer (127.0.0.1).
Your progress belongs to the address, so the port stays the same from one day to the next.
"""
import json
import os
import sys
import threading
import urllib.parse
import urllib.request
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = 8437
TYPES = {
    "": "application/octet-stream",
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".md": "text/plain; charset=utf-8",
    ".txt": "text/plain; charset=utf-8", ".py": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
    ".woff2": "font/woff2", ".wasm": "application/wasm",
    # sent as they are, never as Content-Encoding: the app unpacks them itself
    ".gz": "application/gzip", ".zip": "application/zip", ".whl": "application/zip", ".bin": "application/octet-stream",
}


class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    extensions_map = TYPES

    def __init__(self, *args, **kw):
        super().__init__(*args, directory=ROOT, **kw)

    def send_head(self):
        path = urllib.parse.unquote(self.path.split("?")[0].split("#")[0])
        if any(part.startswith(".") for part in path.replace("\\", "/").split("/")):
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)
        return None

    def log_message(self, *args):
        pass


class Server(ThreadingHTTPServer):
    daemon_threads = True
    # on Windows this flag would let two servers share one port; on others it avoids a wait after a restart
    allow_reuse_address = os.name != "nt"

    def handle_error(self, request, client_address):
        pass  # a tab closed half way through a file


def is_us(port):
    """True when this app is already being served on the port."""
    try:
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with opener.open("http://127.0.0.1:%d/manifest.json" % port, timeout=1.5) as r:
            return json.load(r).get("short_name") == "TARA"
    except Exception:
        return False


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    show = "--no-open" not in sys.argv
    first = int(args[0]) if args else PORT
    for port in range(first, first + 20):
        url = "http://localhost:%d/" % port
        try:
            httpd = Server(("127.0.0.1", port), Handler)
        except OSError:
            if is_us(port):
                print("TARA is already running at " + url, flush=True)
                if show:
                    webbrowser.open(url)
                return
            continue
        print("\n  TARA is running at  %s\n\n  Keep this window open while you learn. Ctrl+C stops it.\n" % url, flush=True)
        if port != first:
            print("  (Port %d was busy. Progress is kept per address, so progress saved there will not show here.)\n" % first, flush=True)
        if show:
            threading.Timer(0.4, webbrowser.open, [url]).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n  Stopped. See you next time.")
        return
    sys.exit("No free port between %d and %d." % (first, first + 19))


if __name__ == "__main__":
    main()
