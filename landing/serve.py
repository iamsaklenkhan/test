"""Minimal production static server for the Najma Agent API landing page.

Usage:
    python landing/serve.py --port 8080 --host 0.0.0.0
    python landing/serve.py --port 8080 --dir landing

Features:
    - Threaded HTTP server (handles concurrent asset requests)
    - Correct Content-Type for html/css/js/svg/json/ico
    - ETag + Last-Modified conditional GET (304 Not Modified)
    - Cache-Control: no-cache for index.html, long max-age for hashed assets
    - Directory traversal is blocked
    - Optional gzip for text assets when the client accepts it
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import mimetypes
import os
import sys
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))


def default_dir() -> str:
    """Prefer the built React bundle; fall back to the legacy zero-build page."""
    built = os.path.join(ROOT, "dist")
    if os.path.isfile(os.path.join(built, "index.html")):
        return built
    legacy = os.path.join(ROOT, "legacy")
    if os.path.isfile(os.path.join(legacy, "index.html")):
        return legacy
    return ROOT

EXTRA_TYPES = {
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".txt": "text/plain; charset=utf-8",
}

COMPRESSIBLE = {".html", ".css", ".js", ".mjs", ".json", ".svg", ".txt", ".webmanifest", ".xml"}
GZIP_MIN_BYTES = 1024


class LandingHandler(BaseHTTPRequestHandler):
    server_version = "NajmaLanding/1.0"
    protocol_version = "HTTP/1.1"

    # injected by serve()
    root: str = ROOT

    def _resolve(self) -> str | None:
        path = unquote(urlparse(self.path).path)
        if path in ("", "/"):
            path = "/index.html"
        target = os.path.normpath(os.path.join(self.root, path.lstrip("/")))
        root = os.path.normpath(self.root)
        if not (target == root or target.startswith(root + os.sep)):
            return None
        if os.path.isdir(target):
            target = os.path.join(target, "index.html")
        return target if os.path.isfile(target) else None

    def _headers_for(self, path: str) -> tuple[str, str]:
        ext = os.path.splitext(path)[1].lower()
        ctype = EXTRA_TYPES.get(ext) or mimetypes.guess_type(path)[0] or "application/octet-stream"
        if ctype.startswith("text/") or "javascript" in ctype or "json" in ctype or "svg" in ctype:
            ctype += "; charset=utf-8" if "charset" not in ctype else ""
        if os.path.basename(path) == "index.html":
            cache = "no-cache"
        else:
            cache = "public, max-age=3600"
        return ctype, cache

    def _etag(self, path: str) -> str:
        stat = os.stat(path)
        raw = f"{path}:{stat.st_mtime_ns}:{stat.st_size}".encode("utf-8")
        return '"' + hashlib.sha256(raw).hexdigest()[:24] + '"'

    def do_GET(self) -> None:
        self._serve(body=True)

    def do_HEAD(self) -> None:
        self._serve(body=False)

    def _serve(self, body: bool) -> None:
        target = self._resolve()
        if target is None:
            self.send_error(404, "Not found")
            return

        ctype, cache = self._headers_for(target)
        etag = self._etag(target)
        last_mod = datetime.fromtimestamp(os.stat(target).st_mtime, tz=timezone.utc).strftime(
            "%a, %d %b %Y %H:%M:%S GMT"
        )

        if self.headers.get("If-None-Match") == etag:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.send_header("Cache-Control", cache)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return

        with open(target, "rb") as fh:
            payload = fh.read()

        encoded = None
        accept = (self.headers.get("Accept-Encoding") or "").lower()
        ext = os.path.splitext(target)[1].lower()
        if "gzip" in accept and ext in COMPRESSIBLE and len(payload) >= GZIP_MIN_BYTES:
            encoded = gzip.compress(payload, compresslevel=6)
            payload = encoded

        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", cache)
        self.send_header("ETag", etag)
        self.send_header("Last-Modified", last_mod)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        if encoded is not None:
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Vary", "Accept-Encoding")
        self.end_headers()
        if body:
            self.wfile.write(payload)

    def log_message(self, fmt: str, *args) -> None:
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


def serve(host: str, port: int, directory: str) -> None:
    root = os.path.abspath(directory)
    if not os.path.isfile(os.path.join(root, "index.html")):
        raise SystemExit(f"index.html not found in {root}")
    LandingHandler.root = root
    httpd = ThreadingHTTPServer((host, port), LandingHandler)
    print(f"Landing page serving {root} at http://{host}:{port}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down.")
    finally:
        httpd.server_close()


def main() -> None:
    ap = argparse.ArgumentParser(description="Serve the Najma Agent API landing page")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=8080)
    ap.add_argument("--dir", default=default_dir())
    args = ap.parse_args()
    serve(args.host, args.port, args.dir)


if __name__ == "__main__":
    main()
