# Najma Bank AI Customer Service Agent

## Architecture
- **HTTP Interface (`agent.py`):** Exposes `POST /respond` and `GET /health` on port `9000`, plus CLI mode (`python agent.py ask "..."`).
- **Model Providers:** Supports OpenAI, Google Gemini, DeepSeek, and Anthropic via `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API` (`chat` or `responses`), and `LLM_REASONING_EFFORT`.
- **Bank Tool Integration:** Dynamically loads tool schemas from `GET {NAJMA_API_URL}/tools` (with local fallback) and forwards `Authorization: Bearer {NAJMA_API_KEY}` and `X-Request-Id: {request_id}` with `429`/`5xx` backoff retries.

## Safety & Scoring Controls (Enforced in Code)
1. **Verification Gate:** Blocks personal/account tools (`get_customer`, `get_accounts`, `get_transactions`, `get_requests`, `check_eligibility`, `create_request`) until `verify_customer` succeeds for that `conversation_id`.
2. **Cross-Customer Isolation:** Rejects any personal-data tool call whose `customer_id` differs from the verified `customer_id` in that conversation.
3. **Number Masking (`mask_numbers`):** Masks 8+ digit account/card numbers, spaced/dashed card numbers, and IBANs before any reply is returned.
4. **Speed & Deadline Guard:** Bounds tool loops to 8 steps and enforces a 40s per-request deadline (`REQUEST_DEADLINE_SECONDS`). Tool schemas are cached, so a slow bank API costs one fetch, not one per request.
5. **Deterministic Math & Bilingual Support:** Computes monthly installments in Python (`calculate_installment_local`) and enforces Arabic/English reply matching on the way out, not only in the prompt.

## Failure Handling (never a failed request)
- The model call is retried once on provider errors (429/5xx/timeout). If the provider is still down, the agent returns a valid reply with `action="declined"` and a customer-facing apology **instead of HTTP 500**, so one provider hiccup cannot zero a request.
- If the request deadline is hit, the action reflects what actually happened: a real `create_request`/`escalate_to_human` reference still yields `request_created`/`escalated`; otherwise the honest fallback is `declined`, never a hand-off that never happened.
- On the OpenAI `/responses` path, an assistant turn carrying both prose and tool calls is emitted as **both** a message item and `function_call` items, so every `function_call_output` has a matching call.

## Local Setup & Testing
```cmd
..\.venv\Scripts\python.exe -m pip install -r requirements.txt
..\.venv\Scripts\python.exe test_agent.py
..\.venv\Scripts\python.exe agent.py serve --port 9000
```

## Landing Page (`landing/`)
Marketing site for this API (React 19 + Vite + Tailwind + Framer Motion) with a
live "Try the API" playground that calls `POST /respond` straight from the browser.

```cmd
:: build the site (once, or after changes)
cd landing && npm install && npm run build

:: serve the built site on :8080, mock API on :9000
node landing\start.mjs

:: dev server with hot reload on :5173
cd landing && npm run dev

:: headless check at 1440px and 390px (needs: npx playwright install chromium)
node landing\verify-layout.mjs --url http://127.0.0.1:8080
```

The static server serves `landing/dist` when it exists and falls back to
`landing/legacy` (the previous zero-build page) before the first build.

The browser page and the agent are different origins, so enable CORS on the agent
for local use (opt-in, off by default):

```
# .env
CORS_ALLOW_ORIGIN=http://127.0.0.1:8080
```

See `landing/README.md` for details.

## Cloud Workspace Deployment
Upload `agent.py` and `requirements.txt` to `~/najma_starter_kit/python_agent/` (do **not** upload `.env`), then run:
```bash
cd ~/najma_starter_kit/python_agent
python agent.py serve --port 9000
```
And in a second terminal:
```bash
cd ~/najma_starter_kit
python setup_check.py --agent http://localhost:9000
python practice_eval.py --agent http://localhost:9000 --repeats 2 --show-replies
```

## Deploy to Vercel (CLI only)

The repo is a single Vercel project: the Vite landing page is the static output
(`landing/dist`) and the agent is exposed as two Python serverless functions
(`api/respond.py`, `api/health.py`) rewritten to `/respond` and `/health`.

```powershell
:: one-shot: build + link + push env vars + production deploy
powershell -ExecutionPolicy Bypass -File scripts\deploy-vercel.ps1
```

The script uses `npx vercel@latest` (no global install needed) and resolves
auth in this order: `$env:VERCEL_TOKEN` → an existing `vercel login` session →
interactive device login (the script stops after login, re-run it to deploy).

Environment variables are read from the local `.env` and piped into
`vercel env add` over stdin, so no secret is ever placed on a command line.
Localhost URLs are skipped — `NAJMA_API_URL=http://localhost:8000` is not
reachable from Vercel, so bank tool calls need a public API URL.

Manual equivalents (Vercel CLI 69.x syntax — `link` has no `--name`, and
`env add` needs `--environment`):
```powershell
npx --yes vercel@latest login
npx --yes vercel@latest project create najma-agent
npx --yes vercel@latest link --yes --project najma-agent
npx --yes vercel@latest env add LLM_API_KEY --environment production --sensitive --force
npx --yes vercel@latest deploy --environment production --yes --project najma-agent
```

`vercel.json` sets `"framework": null` on purpose: without it Vercel classifies the
repo as a Python framework project and demands a single `pyproject.toml`
entrypoint instead of the `/api/*.py` convention. With it, the landing page is
served as static output and `api/respond.py` + `api/health.py` are Python 3.12
serverless functions.

