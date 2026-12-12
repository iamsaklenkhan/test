#!/usr/bin/env node
/**
 * Local mock of the Najma Agent API for landing-page demos and UI testing.
 *
 * Node port of mock_agent.py — same response shape, no model call, no real data.
 *
 *   node landing/mock_agent.mjs --port 9000
 *
 * Endpoints:
 *   GET  /health   -> {"status":"ok"}
 *   POST /respond  -> a canned, contract-accurate reply
 *
 * It reproduces the response shape exactly (reply / action / request_ref / steps),
 * so the landing page playground can be exercised end to end with no API key.
 *
 * Note: this is a demo stub. It never touches real customer data and it does
 * not perform verification, masking or escalation.
 */
import http from "node:http";

const ARABIC = /[\u0600-\u06FF]/;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "600",
  Vary: "Origin",
};

function parseArgs(argv) {
  const out = { host: "127.0.0.1", port: 9000 };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--host" && argv[i + 1]) out.host = argv[++i];
    else if (arg === "--port" && argv[i + 1]) out.port = Number(argv[++i]);
  }
  return out;
}

function replyFor(message, language) {
  const wantsArabic = language === "ar" || ARABIC.test(message || "");
  if (wantsArabic) {
    return "رصيدك الحالي 4,500.00 د.ك. آخر عملية شراء كانت 12.500 د.ك في 3 نوفمبر.";
  }
  return "Your current balance is KD 4,500.00. Your last purchase was KD 12.500 on 3 November.";
}

function stepsFor(message) {
  const m = (message || "").toLowerCase();
  if (/(balance|رصيد|account|حساب)/.test(m)) return ["verify_customer", "get_accounts"];
  if (/(installment|install|قسط|قرض)/.test(m)) return ["verify_customer", "calculate_installment"];
  if (/(complaint|charge|شكوى|رسوم)/.test(m)) return ["verify_customer", "escalate_to_human"];
  return ["verify_customer"];
}

function send(res, status, body) {
  const payload = Buffer.from(JSON.stringify(body), "utf8");
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": String(payload.length),
    ...CORS,
  });
  res.end(payload);
}

const args = parseArgs(process.argv.slice(2));

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, { ...CORS, "Content-Length": "0" });
    res.end();
    return;
  }

  if (req.method === "GET" && req.url.split("?")[0] === "/health") {
    send(res, 200, { status: "ok" });
    return;
  }

  if (req.method !== "POST" || req.url.split("?")[0] !== "/respond") {
    send(res, 404, { error: "Not found" });
    return;
  }

  let raw = "";
  req.on("data", (chunk) => {
    raw += chunk;
  });
  req.on("end", () => {
    let payload;
    try {
      payload = JSON.parse(raw || "{}");
    } catch {
      send(res, 400, { error: "Invalid JSON body" });
      return;
    }
    if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
      send(res, 400, { error: "Invalid JSON body" });
      return;
    }

    const message = String(payload.message || "");
    const language = String(payload.language || "en");
    const steps = stepsFor(message);
    const escalated = steps.includes("escalate_to_human");

    send(res, 200, {
      request_id: String(payload.request_id || "req-" + Math.random().toString(16).slice(2, 10)),
      reply: escalated
        ? "I have raised this for a human colleague. Reference EC-48213. They will contact you shortly."
        : replyFor(message, language),
      action: escalated ? "escalated" : "answered",
      request_ref: escalated ? "EC-48213" : null,
      steps,
    });
  });
});

server.listen(args.port, args.host, () => {
  console.log("Mock Najma Agent API on http://" + args.host + ":" + args.port + "/respond");
});

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.error("Port " + args.port + " is already in use. Try: node landing/mock_agent.mjs --port 9001");
    process.exit(1);
  }
  throw err;
});
