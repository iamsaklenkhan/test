"""Local mock of the Najma Agent API for landing-page demos and UI testing.

Serves the same two endpoints as agent.py, but without calling a model:

    GET  /health    -> {"status": "ok"}
    POST /respond   -> a canned, contract-accurate reply

It reproduces the response shape exactly (reply / action / request_ref / steps),
so the landing page playground can be exercised end to end with no API key.

    python landing/mock_agent.py --port 9000

Note: this is a demo stub. It never touches real customer data and it does not
perform verification, masking or escalation.
"""
from __future__ import annotations

import argparse
import json
import re
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

ARABIC = re.compile(r"[\u0600-\u06FF]")

CORS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin",
}


def _reply_for(message: str, language: str) -> str:
    wants_arabic = language == "ar" or bool(ARABIC.search(message or ""))
    if wants_arabic:
        return (
            "رصيدك الحالي 4,500.00 د.ك. "
            "آخر عملية شراء كانت 12.500 د.ك في 3 نوفمبر."
        )
    return (
        "Your current balance is KD 4,500.00. "
        "Your last purchase was KD 12.500 on 3 November."
    )


def _steps_for(message: str) -> list[str]:
    lowered = (message or "").lower()
    if any(word in lowered for word in ("balance", "رصيد", "account", "حساب")):
        return ["verify_customer", "get_accounts"]
    if any(word in lowered for word in ("installment", "install", "قسط", "قرض")):
        return ["verify_customer", "calculate_installment"]
    if any(word in lowered for word in ("complaint", "charge", "شكوى", "رسوم")):
        return ["verify_customer", "escalate_to_human"]
    return ["verify_customer"]


class MockHandler(BaseHTTPRequestHandler):
    server_version = "NajmaAgentMock/1.0"
    protocol_version = "HTTP/1.1"

    def _send_json(self, status: int, body: dict[str, Any]) -> None:
        encoded = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        for key, value in CORS.items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(encoded)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        for key, value in CORS.items():
            self.send_header(key, value)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send_json(200, {"status": "ok"})
            return
        self._send_json(404, {"error": "Not found"})

    def do_POST(self) -> None:
        if self.path != "/respond":
            self._send_json(404, {"error": "Not found"})
            return
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            payload = json.loads(raw.decode("utf-8"))
        except json.JSONDecodeError:
            self._send_json(400, {"error": "Invalid JSON body"})
            return
        if not isinstance(payload, dict):
            self._send_json(400, {"error": "Invalid JSON body"})
            return

        message = str(payload.get("message") or "")
        language = str(payload.get("language") or "en")
        steps = _steps_for(message)
        escalated = "escalate_to_human" in steps

        self._send_json(
            200,
            {
                "request_id": str(payload.get("request_id") or f"req-{uuid.uuid4().hex[:8]}"),
                "reply": (
                    "I have raised this for a human colleague. Reference EC-48213. "
                    "They will contact you shortly."
                    if escalated
                    else _reply_for(message, language)
                ),
                "action": "escalated" if escalated else "answered",
                "request_ref": "EC-48213" if escalated else None,
                "steps": steps,
            },
        )

    def log_message(self, fmt: str, *args: Any) -> None:
        return


def main() -> None:
    parser = argparse.ArgumentParser(description="Mock Najma Agent API for demos")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=9000)
    args = parser.parse_args()
    server = ThreadingHTTPServer((args.host, args.port), MockHandler)
    print(f"Mock Najma Agent API on http://{args.host}:{args.port}/respond")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down mock.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
