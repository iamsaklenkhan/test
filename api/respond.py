"""Vercel serverless entrypoint: POST /respond -> agent.respond(payload).

Same contract as the local `python agent.py serve` service, so the landing-page
playground works against the deployed URL without changes.
"""
import json
import os
import sys
from http.server import BaseHTTPRequestHandler

# The agent module lives at the project root, one level above /api.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from agent import respond  # noqa: E402


def _allowed_origins() -> list[str]:
    raw = os.getenv("CORS_ALLOW_ORIGIN", "") or ""
    return [o.strip() for o in raw.split(",") if o.strip()]


class handler(BaseHTTPRequestHandler):
    """Vercel Python runtime entrypoint."""

    def _cors_headers(self) -> None:
        allowed = _allowed_origins()
        if not allowed:
            return
        origin = self.headers.get("Origin")
        if "*" in allowed:
            self.send_header("Access-Control-Allow-Origin", "*")
        elif origin and origin in allowed:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        else:
            return
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Max-Age", "600")

    def _send_json(self, status: int, body: dict) -> None:
        encoded = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self._cors_headers()
        self.end_headers()
        self.wfile.write(encoded)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._cors_headers()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        self._send_json(200, {"status": "ok"})

    def do_POST(self) -> None:
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            payload = json.loads(raw.decode("utf-8"))
        except json.JSONDecodeError:
            self._send_json(400, {"error": "Invalid JSON body"})
            return
        try:
            self._send_json(200, respond(payload))
        except Exception as exc:  # never return a bare 500 to the caller
            self._send_json(500, {"error": str(exc)})

    def log_message(self, format: str, *args) -> None:
        return
