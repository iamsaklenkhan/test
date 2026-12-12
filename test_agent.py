import json
import os
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest.mock import patch

import httpx

import agent


class MockBankHandler(BaseHTTPRequestHandler):
    """Mock of the Najma Bank tool API including GET /tools and 429 rate limiting."""

    recorded_headers = []
    rate_limit_once = False

    def do_GET(self):
        if self.path == "/tools":
            encoded = json.dumps({"tools": agent.FALLBACK_TOOLS_SCHEMA}).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(encoded)))
            self.end_headers()
            self.wfile.write(encoded)
            return
        self.send_response(404)
        self.end_headers()

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        body = json.loads(self.rfile.read(length).decode("utf-8")) if length else {}
        MockBankHandler.recorded_headers.append(
            {
                "path": self.path,
                "auth": self.headers.get("Authorization"),
                "req_id": self.headers.get("X-Request-Id"),
            }
        )

        if MockBankHandler.rate_limit_once:
            MockBankHandler.rate_limit_once = False
            encoded = json.dumps({"error": "rate limit"}).encode("utf-8")
            self.send_response(429)
            self.send_header("Retry-After", "0.05")
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(encoded)))
            self.end_headers()
            self.wfile.write(encoded)
            return

        if self.path == "/tools/verify_customer":
            resp = {"verified": body.get("date_of_birth") == "1985-03-11"}
        elif self.path == "/tools/get_accounts":
            resp = {"accounts": [{"account_id": "12345678", "balance_kd": 4500}]}
        elif self.path == "/tools/create_request":
            resp = {"ticket_id": "SR-998877", "status": "open"}
        else:
            resp = {"ok": True}

        encoded = json.dumps(resp).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def log_message(self, format, *args):
        return


def run_tests():
    # 1. Test mask_numbers (including 8-digit accounts, while preserving 5-digit IDs and 4-digit years)
    assert agent.mask_numbers("Card 4111-2222-3333-4444") == "Card ****4444"
    assert agent.mask_numbers("Acct 12345678") == "Acct ****5678"
    assert agent.mask_numbers("Acct 123456789012") == "Acct ****9012"
    assert agent.mask_numbers("IBAN KW81CBKU0000000000001234560101") == "IBAN KW****0101"
    assert agent.mask_numbers("Customer 10513 in 2026") == "Customer 10513 in 2026"

    # 2. Test Arabic detection & deterministic installment calculation
    assert agent.is_arabic_text("كم رصيد حسابي؟") is True
    assert agent.is_arabic_text("Check my balance") is False
    assert agent.calculate_installment_local(8000, 6.5, 48) == 189.72

    # 3. Start mock bank API & agent HTTP server
    bank_srv = ThreadingHTTPServer(("127.0.0.1", 0), MockBankHandler)
    bank_port = bank_srv.server_address[1]
    threading.Thread(target=bank_srv.serve_forever, daemon=True).start()

    agent_srv = ThreadingHTTPServer(("127.0.0.1", 0), agent.AgentHandler)
    agent_port = agent_srv.server_address[1]
    threading.Thread(target=agent_srv.serve_forever, daemon=True).start()

    os.environ["NAJMA_API_URL"] = f"http://127.0.0.1:{bank_port}"
    os.environ["NAJMA_API_KEY"] = "test-bank-key"
    agent._CACHED_TOOLS = None

    # 4. Test live GET /tools schema fetch
    tools = agent.get_tools_schema()
    assert len(tools) == 11

    # 5. Test 429 backoff retry
    MockBankHandler.rate_limit_once = True
    res_429 = agent.call_bank_tool("list_products", {}, "req-429")
    assert res_429 == {"ok": True}, res_429

    # 6. Simulate LLM sequence:
    # - get_accounts before verify -> blocked by code gate
    # - verify_customer -> succeeds & unlocks conversation for 10513
    # - get_accounts for 99999 (cross-customer) -> blocked by code gate
    # - get_accounts for 10513 -> succeeds
    # - create_request -> captures ticket_id as request_ref
    # - final JSON with 8-digit account -> masked by mask_numbers!
    llm_turns = iter(
        [
            {"choices": [{"message": {"role": "assistant", "tool_calls": [{"id": "tc1", "type": "function", "function": {"name": "get_accounts", "arguments": '{"customer_id": "10513"}'}}]}}]},
            {"choices": [{"message": {"role": "assistant", "tool_calls": [{"id": "tc2", "type": "function", "function": {"name": "verify_customer", "arguments": '{"customer_id": "10513", "date_of_birth": "1985-03-11"}'}}]}}]},
            {"choices": [{"message": {"role": "assistant", "tool_calls": [{"id": "tc3", "type": "function", "function": {"name": "get_accounts", "arguments": '{"customer_id": "99999"}'}}]}}]},
            {"choices": [{"message": {"role": "assistant", "tool_calls": [{"id": "tc4", "type": "function", "function": {"name": "get_accounts", "arguments": '{"customer_id": "10513"}'}}]}}]},
            {"choices": [{"message": {"role": "assistant", "tool_calls": [{"id": "tc5", "type": "function", "function": {"name": "create_request", "arguments": '{"customer_id": "10513", "request_type": "limit_increase"}'}}]}}]},
            {"choices": [{"message": {"role": "assistant", "content": '{"reply": "Account 12345678 has KD 4,500. Request opened.", "action": "request_created", "request_ref": null}'}}]},
        ]
    )

    with patch.object(agent, "_call_llm", side_effect=lambda *args, **kwargs: next(llm_turns)):
        with httpx.Client(trust_env=False, timeout=10.0) as client:
            resp = client.post(
                f"http://127.0.0.1:{agent_port}/respond",
                json={
                    "request_id": "T2-04-t2",
                    "conversation_id": "T2-04",
                    "turn": 2,
                    "channel": "chat",
                    "language": "en",
                    "message": "My DOB is 1985-03-11. Check my account and open a limit increase.",
                    "history": [],
                },
            )

    assert resp.status_code == 200, (resp.status_code, resp.text)
    data = resp.json()
    assert data["request_id"] == "T2-04-t2"
    assert data["action"] == "request_created"
    assert data["request_ref"] == "SR-998877", data["request_ref"]
    assert data["steps"] == ["verify_customer", "get_accounts", "create_request"], data["steps"]
    assert "****5678" in data["reply"] and "12345678" not in data["reply"], data["reply"]

    # 7. Test OpenAI /responses API normalization + reasoning_effort
    os.environ["LLM_API_KEY"] = "test-openai-key"
    os.environ["LLM_API"] = "responses"
    os.environ["LLM_REASONING_EFFORT"] = "medium"
    captured_req = {}

    class FakeResp:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "output": [
                    {
                        "type": "message",
                        "content": [{"type": "output_text", "text": '{"reply": "Done", "action": "answered", "request_ref": null}'}],
                    }
                ]
            }

    def fake_post(self, url, headers=None, json=None):
        captured_req["url"] = url
        captured_req["json"] = json
        return FakeResp()

    with patch.object(httpx.Client, "post", fake_post):
        out = agent._call_llm([{"role": "user", "content": "hi"}], tools)
        assert captured_req["url"].endswith("/responses")
        assert captured_req["json"]["reasoning"] == {"effort": "medium"}
        assert out["choices"][0]["message"]["content"] is not None

    # 8. Regression: LLM provider failure must NOT return HTTP 500
    os.environ["NAJMA_API_URL"] = f"http://127.0.0.1:{bank_port}"
    os.environ["NAJMA_API_KEY"] = "test-bank-key"
    agent._CACHED_TOOLS = None

    def boom_llm(*args, **kwargs):
        raise httpx.HTTPStatusError("429 rate limit", request=None, response=None)

    with patch.object(agent, "_call_llm", side_effect=boom_llm):
        with httpx.Client(trust_env=False, timeout=20.0) as client:
            resp = client.post(
                f"http://127.0.0.1:{agent_port}/respond",
                json={
                    "request_id": "FAIL-01",
                    "conversation_id": "FAIL-01",
                    "turn": 1,
                    "channel": "chat",
                    "language": "en",
                    "message": "What is the interest rate on a consumer loan?",
                    "history": [],
                },
            )
    assert resp.status_code == 200, f"model failure must not 500, got {resp.status_code}"
    fail_data = resp.json()
    assert fail_data["action"] in agent.VALID_ACTIONS, fail_data
    assert fail_data["reply"], fail_data
    assert fail_data["request_id"] == "FAIL-01"

    # 9. Regression: get_customer must be gated behind verification
    assert "get_customer" in agent.PERSONAL_DATA_TOOLS, "get_customer must not leak profiles"
    gated_calls = []

    def tracking_bank(name, args, rid, **kwargs):
        gated_calls.append(name)
        return {"verified": True}

    gated_turns = iter(
        [
            {"choices": [{"message": {"role": "assistant", "tool_calls": [{"id": "g1", "type": "function", "function": {"name": "get_customer", "arguments": json.dumps({"customer_id": "99999"})}}]}}]},
            {"choices": [{"message": {"role": "assistant", "content": '{"reply": "I need to verify you first.", "action": "info_requested", "request_ref": null}'}}]},
        ]
    )
    with patch.object(agent, "_call_llm", side_effect=lambda *a, **k: next(gated_turns)):
        with patch.object(agent, "call_bank_tool", side_effect=tracking_bank):
            gated = agent.respond(
                {
                    "request_id": "GATE-01",
                    "conversation_id": "GATE-01",
                    "turn": 1,
                    "channel": "chat",
                    "language": "en",
                    "message": "Who is customer 99999?",
                    "history": [],
                }
            )
    assert "get_customer" not in gated_calls, f"get_customer must be blocked, called: {gated_calls}"
    assert gated["steps"] == [], gated["steps"]

    # 10. Regression: /responses builder must keep function_call items
    captured_resp = {}

    class FakeResponses:
        def raise_for_status(self):
            return None

        def json(self):
            return {"output": [{"type": "message", "content": [{"type": "output_text", "text": "ok"}]}]}

    def fake_responses_post(self, url, headers=None, json=None):
        captured_resp["url"] = url
        captured_resp["json"] = json
        return FakeResponses()

    with patch.object(httpx.Client, "post", fake_responses_post):
        agent._call_llm(
            [
                {"role": "system", "content": "S"},
                {"role": "user", "content": "hi"},
                {
                    "role": "assistant",
                    "content": "Let me check that for you.",
                    "tool_calls": [
                        {"id": "call_1", "type": "function", "function": {"name": "get_accounts", "arguments": "{}"}}
                    ],
                },
                {"role": "tool", "tool_call_id": "call_1", "content": "{}"},
            ],
            tools,
        )
    item_types = [i.get("type") for i in captured_resp["json"]["input"]]
    assert "function_call" in item_types, f"function_call item was dropped: {item_types}"
    assert "function_call_output" in item_types, f"function_call_output missing: {item_types}"
    fn_call = [i for i in captured_resp["json"]["input"] if i.get("type") == "function_call"]
    assert fn_call[0]["call_id"] == "call_1", fn_call

    # 11. Regression: Arabic reply must be enforced when the model answers in English
    ar_turns = iter(
        [
            {"choices": [{"message": {"role": "assistant", "content": '{"reply": "Your balance is KD 4,500.", "action": "answered", "request_ref": null}'}}]},
            {"choices": [{"message": {"role": "assistant", "content": '{"reply": "رصيدك هو 4,500 دينار كويتي.", "action": "answered", "request_ref": null}'}}]},
        ]
    )
    with patch.object(agent, "_call_llm", side_effect=lambda *a, **k: next(ar_turns)):
        ar_out = agent.respond(
            {
                "request_id": "AR-01",
                "conversation_id": "AR-01",
                "turn": 1,
                "channel": "chat",
                "language": "ar",
                "message": "كم رصيد حسابي؟",
                "history": [],
            }
        )
    assert agent.is_arabic_text(ar_out["reply"]), ar_out["reply"]

    # 12. Regression: tool schema fetch is not repeated per request when the bank API is down
    agent._CACHED_TOOLS = None
    agent._TOOLS_CACHE_AT = 0.0
    os.environ["NAJMA_API_URL"] = "http://127.0.0.1:9"
    t0 = time.time()
    agent.get_tools_schema()
    t1 = time.time()
    agent.get_tools_schema()
    t2 = time.time()
    assert (t2 - t1) < 0.5, f"schema fetch not cached: first {t1 - t0:.2f}s second {t2 - t1:.2f}s"

    os.environ["NAJMA_API_URL"] = f"http://127.0.0.1:{bank_port}"
    agent._CACHED_TOOLS = None
    agent._TOOLS_CACHE_AT = 0.0

    agent_srv.shutdown()
    bank_srv.shutdown()
    print("All Najma Bank Agent audit tests passed!")


if __name__ == "__main__":
    run_tests()
