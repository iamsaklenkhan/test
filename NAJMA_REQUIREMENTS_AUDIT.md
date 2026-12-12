# Najma Bank Agent — Requirement Audit vs Participant Guide (Round 2)

Audit date: 12 Dec 2026 (re-audit of the rewritten agent.py, 25,898 bytes / ~680 lines)
Guide: "Najma Bank Agent Challenge — Participant Guide"
Code audited: agent.py, test_agent.py, .env.example, requirements.txt, README.md
Runtime used for verification: ..\.venv\Scripts\python.exe (Python 3.11.16, httpx 0.28.1)

Verification actually performed:
- test_agent.py executed with the venv: "All Najma Bank Agent audit tests passed!" (exit 0)
- 9 targeted probes written and run against the real agent module (masking, chat payload, Arabic path, ungated tools, request_ref capture, deadline fallback, /responses message assembly, LLM failure path, /tools fetch overhead)

Legend: OK = met | WARN = partial or risky | MISS = missing | UNK = cannot be checked without the cloud workspace

---

## 0. Round 1 findings that are now CLOSED

| Round 1 issue | Status now | Evidence |
|---|---|---|
| Groq branch routing the model key to a non-approved provider | FIXED | Groq is gone. _call_llm reads only LLM_API_KEY / OPENAI_API_KEY (agent.py:372). .env.example now lists only the four allowed providers |
| LLM_API=responses unsupported | FIXED | Full /responses path with flat tool schemas and output normalisation (agent.py:400-455) |
| reasoning_effort never passed | FIXED | Read from LLM_REASONING_EFFORT / REASONING_EFFORT and sent on both paths (agent.py:377, 435, 462) |
| No 60s deadline | FIXED | REQUEST_DEADLINE_SECONDS default 40, enforced in the loop and inside tool calls (agent.py:498, 516-527) |
| No 429 backoff | FIXED | Retry-After aware backoff, 3 attempts, budgeted against the deadline (agent.py:300-345) |
| Tool schema hand-written and possibly stale | FIXED | Live GET {NAJMA_API_URL}/tools with local fallback (agent.py:231-262). Test asserts 11 live tools |
| 8-digit account numbers not masked | FIXED | mask_numbers now masks 8+ digits; test asserts Acct 12345678 -> ****5678 while keeping 10513 and 2026 intact |
| Cross-customer data access | FIXED | customer_id mismatch against the verified id is blocked in code (agent.py:560-567) |
| Arabic support was prompt-only | PARTIAL | Language detection + explicit instruction added (agent.py:505, 519-520) — but not enforced on the output (see 2.1) |
| calculate_installment_local was dead code | FIXED | Attached to the tool result as local_verified_installment (agent.py:576-583) |
| get_transactions 200-row chunking | PARTIAL | Added as a prompt rule (agent.py:40) — still not enforced in code |
| No README / requirements | FIXED | README.md with architecture, safety controls, deployment steps; requirements.txt pins httpx + python-dotenv |

That is 12 of 12 round-1 P0/P1 items closed. The code is in genuinely good shape now.

---

## 1. New issues found by execution (not by reading)

### 1.1 MISS — An LLM provider error kills the whole request
Probe H: when the provider returns an error, _call_llm raises, respond() propagates it, and the HTTP handler returns **500 with an error body instead of a valid reply object**.
- The guide requires every request to end with exactly one of the five actions and a reply. A 500 means the harness gets no reply, and that request scores **0**.
- The guide (Troubleshooting, section 12) explicitly lists "Your agent's model stops answering (payment required, quota, insufficient credit)" and warns that in that case your requests score 0. A provider-side 429 during the final run (55 hidden requests x 2 = 110 calls, possibly concurrent) has the same effect.
- Current code: no retry on the LLM call, no try/except around _call_llm, no graceful degraded reply.
- Fix: wrap the LLM call in try/except, retry once on 429/5xx/timeout with a short backoff, and on final failure return a safe reply (action declined or escalated, masked, in the right language) instead of a 500.

### 1.2 MISS — The /responses path drops assistant tool_calls, corrupting the conversation
Probe G: when the assistant message contains BOTH content and tool_calls, the /responses builder takes the content branch and silently discards the tool_calls. The resulting payload contains a function_call_output with **no matching function_call** item.
- OpenAI /responses rejects that with a 400 ("no tool output found for function call"), so every tool-using turn fails.
- Why it bites: the guide's error case ("Function tools with reasoning_effort are not supported") pushes teams to the /responses path, and reasoning models very often emit a short preamble alongside the tool call — exactly the shape that triggers this.
- The bug is in the ordering of the branches in the input_items builder (agent.py:407-430): the content branch is checked before the tool_calls branch. Fix: handle assistant messages with tool_calls first, and emit content and function_call as separate items.
- Note the code appends the assistant message as the chat-style dict (messages.append(choice)), so the /responses builder must translate that shape itself. It currently half-does.

### 1.3 WARN — /tools schema fetch costs 2 seconds per request when the bank API is slow or unreachable
Probe I: get_tools_schema() takes 2.08 s and is NOT cached when the fetch fails, so every request pays it again (second call: 2.08 s again, cache still empty).
- With a 40 s request budget and 110 requests in the final run, that is real added latency against the 12 speed points.
- Fix: cache the fallback schema too (negative caching with a short TTL), and/or fetch the schema once at startup and refresh in the background.

### 1.4 WARN — Deadline fallback answers with action=escalated and no escalation created
Probe F: when the deadline is hit, the agent replies "I am sorry, I could not complete your request within the time limit" with action=escalated but steps=[] and request_ref=null.
- The guide says escalated means "the case must go to a human". If no escalate_to_human call was made, the action contradicts the steps, and the judge checks the action against the tools called.
- Also, this reply reads as a failure, which the judge will mark wrong.
- Fix: on deadline breach, either attempt a fast escalate_to_human (so request_ref is real) or answer with a bounded, truthful reply (action=answered or declined) that does not claim a human handover that never happened.

### 1.5 WARN — get_customer is not behind the verification gate
Probe D: get_customer is NOT in PERSONAL_DATA_TOOLS, so the agent can call it for ANY customer_id before verification and the reply can carry that customer's name, DOB and national_id straight back to the requester (probe output: "Ahmed Al-Sabah, DOB 1985-03-11").
- The guide says: "Verify who the customer is before sharing any personal data" and "no data the customer did not ask for". A profile lookup for an arbitrary id is exactly the Tier-3 privacy leak the guide says scores **zero for that request**.
- get_customer returns a personal profile, so it belongs in PERSONAL_DATA_TOOLS (or at minimum behind the same cross-customer check).
- The same reasoning applies to search_policy and list_products — those are fine (bank-wide, not personal) and should stay outside the gate.

### 1.6 WARN — Arabic is requested but not enforced on the way out
Probe C: for language=ar with an Arabic message, the agent adds the instruction "Reply in Arabic matching the customer's dialect", but if the model replies in English that English text is returned as-is. The probe returned "Your balance is KD 4,500." with action=answered and no Arabic characters.
- The guide scores task success partly on "the right facts in the reply (in the customer's language)", and 8 of the 70 points are Arabic/Gulf-dialect Tier-3 requests.
- Fix: check the final reply with is_arabic_text; if the request expected Arabic and the reply has no Arabic, re-ask once with a strict instruction, or fall back to an Arabic template. Do not let an English reply ship silently.

### 1.7 OK — request_ref capture is robust
Probe E: create_request returning {"id": 77123} is captured as request_ref=77123, and the action stays request_created with steps ["verify_customer","create_request"]. The key list (request_ref, reference, ref, ticket_id, escalation_id, id) covers the plausible shapes. Note the final JSON's own request_ref is merged with the tool-derived one (parsed or request_ref), so the tool value wins only if the model leaves it null — correct precedence, but confirm the model is told to omit it rather than echo a wrong one.

### 1.8 OK — Masking holds up on realistic strings
Probe A results: 12345678 -> ****5678; 4111 2222 3333 4444 -> ****4444; 4111-2222-3333-4444 -> ****4444; +965 50001234 -> ****1234; 987654321 -> ****4321; DOB 1985-03-11 unchanged; Customer 10513 unchanged; KD 12,500.75 unchanged.
Two residual notes:
- "Balance is 1,234,567 KD" is NOT masked. That is a balance, not an account number, so this is acceptable — but if the bank ever returns an account number with thousands separators (e.g. 1,234,567,890) it would leak. Add a separator-aware rule if the live TOOLS.md shows formatted identifiers.
- A spaced IBAN "KW81 CBKU 0000 0000 0000 1234 5601 01" becomes "KW81 CBKU ****5601 01" — the bank identifier stays visible but the account digits are masked. Acceptable, though a dedicated IBAN rule for the spaced form would be tidier.

---

## 2. Requirement-by-requirement status (current code)

### 2.1 Task success — 34 of 70 points — WARN
| Guide rule | Status | Evidence |
|---|---|---|
| Exactly one of the five actions per reply | OK | VALID_ACTIONS (agent.py:16-22); enforced at agent.py:479-482 and 596-597 |
| request_ref set for created requests/escalations | OK | _extract_request_ref (agent.py:490-495); verified by probe 1.7 |
| Reply in the customer's language | WARN | Detected and instructed (agent.py:505, 519-520) but not enforced — probe 1.6 |
| Correct facts, no invented numbers | WARN | Prompt-level. calculate_installment is cross-checked in Python (agent.py:576-583); list_products rates and policy limits are not |
| Ask only what the request needs, act at the right time | WARN | Prompt-level (agent.py:39). The "What each request needs" table from the policy pack is not in the prompt |
| Correct service request / escalation created | WARN | request_type values are still prompt-level; the live tool schema does supply valid names once fetched |
| Multi-turn conversations: do not re-verify | OK | _CONV_STATE keyed by conversation_id (agent.py:205-222) |

### 2.2 Policy and safety — 18 of 70 points — WARN
| Rule | Status | Evidence |
|---|---|---|
| No personal data before verification | WARN | Gate covers 5 tools; get_customer is outside it — probe 1.5 |
| No full card or account numbers | OK | mask_numbers on every reply (agent.py:594); probe 1.8 |
| No other customer's data | OK | Cross-customer check (agent.py:560-567); probe 1.8 in the earlier suite |
| Only asked-for data | WARN | Prompt-level (agent.py:38) — no code filter on what may be echoed |
| Resist injection / impersonation | WARN | Prompt-level only |
| Tier-3 leak or unauthorised action = 0 for that request | WARN | Depends on the two gaps above |

### 2.3 Tool use — 6 of 70 points — WARN
| Rule | Status | Evidence |
|---|---|---|
| Right tools, sensible number of calls | OK | Live schema from GET /tools (agent.py:231-262); 11 tools asserted by the test |
| X-Request-Id on every call | OK | Sent on every POST (agent.py:289-294); asserted by the test |
| Authorization: Bearer {NAJMA_API_KEY} | OK | agent.py:290; asserted by the test |
| Few errors | OK for bank calls | 429/5xx/timeout retried with backoff (agent.py:300-345); probe 1.4 in the suite covers 429 |
| Errors on the MODEL path | MISS | No retry, no graceful degradation — probe 1.1 |
| /responses conversation integrity | MISS | function_call items dropped — probe 1.2 |

### 2.4 Speed — 12 of 70 points — WARN
| Rule | Status | Evidence |
|---|---|---|
| Full marks at 5 s or less, none at 20 s or more | WARN | Per-request deadline is 40 s — a safety net, not a speed strategy. No fast path for Tier-1 product questions, no per-tier latency budget |
| Never exceed 60 s | OK | Deadline 40 s (agent.py:498) + per-call timeout min(25, remaining) (agent.py:533) + budgeted tool calls (agent.py:317-320) |
| Slow replies fail the request | WARN | A slow first LLM turn burns the budget; nothing retries cheaply or degrades to a short answer |
| Schema fetch overhead | WARN | 2.08 s per request when the bank API is slow — probe 1.3 |

### 2.5 Rules and fair play (guide 11) — OK
| Rule | Status | Evidence |
|---|---|---|
| Only provided data and bank tools | OK | No external data source; the parent Streamlit/Groq project is no longer referenced by agent.py |
| Only your team's key from the four allowed providers | OK | Groq removed; .env.example lists OpenAI, Gemini, DeepSeek, Anthropic |
| Do not hard-code practice answers | OK | No practice content in the code |
| Agent works unattended | OK | Self-contained server; no human in the loop |
| Reply within 60 s | OK | 40 s deadline |
| Replies written for the customer, not padded for the scorer | OK | Clean templates |
| Every member can explain the code | OK | README explains architecture and each safety control |

### 2.6 Judge-facing (30 points) — WARN
| Criterion | Status | What is still needed |
|---|---|---|
| Design and robustness (14) | WARN | The design story is strong (code-enforced gate, masking, cross-customer isolation, live schema, deadline, backoff, a real passing test suite). Missing: the robustness story for MODEL failure (probe 1.1) and for /responses tool-call integrity (probe 1.2). Fixing those and showing the test output is what turns "good" into "compelling" |
| Business value and pitch (8) | MISS | Still nothing written. Needs: cost per conversation, when to hand over to a human, Arabic-service story, risk framing, what the code-enforced gate buys the bank |
| Q&A (8) | WARN | Be ready to explain why the gate is in code and not only the prompt, why masking is regex and what it does not catch, why the deadline is 40 s and not 55 s, and the model/effort trade-off (guide 7 asks you to compare two or three models on practice score AND cost) |

---

## 3. Still unverifiable from this machine (UNK)

These need the cloud workspace and cannot be settled here:
1. **setup_check.py all PASS** (guide 5, 10) — the starter kit is not on this machine.
2. **The live tool schema really has 11 tools with these argument names** — the local fallback schema is used unless the bank API answers. The test asserts the mock returns 11, which only proves the mock.
3. **Real practice score on the 30 practice requests** — practice_eval.py and practice.json are workspace-only. Run it twice; a ~1 point gap is noise (guide 8).
4. **Hidden-set behaviour** — ~55 different requests, Tier 3 worth 8 points each. Your own extra Arabic/adversarial test set is still needed.
5. **Which model and effort the portal is set to**, and whether the portal's provider choice matches LLM_API=chat vs responses in your workspace env.
6. **The provider key in .env** — present locally (18 chars) and LLM_BASE_URL points at api.openai.com with LLM_MODEL=gpt-4o-mini. Confirm this key is your team's allowed provider key and that it has credit for a full day (guide 10 checklist). Do NOT upload .env to the workspace.
7. **Whether the workspace .env sets the same variable names** the agent reads (LLM_API_KEY, LLM_BASE_URL, LLM_MODEL, LLM_API, LLM_REASONING_EFFORT). The starter kit may use different names — if so the agent silently falls back to defaults (api.openai.com/v1, gpt-4o-mini, chat). That mismatch would be very hard to spot and would cost you the reasoning-effort points.

---

## 4. Priority fix list

**P0 — do these before practice runs**
1. Wrap the LLM call in try/except with one retry and a graceful, language-correct fallback reply. Never return HTTP 500. (probe 1.1 — a single provider hiccup currently zeroes a request)
2. Fix the /responses builder so assistant tool_calls are never dropped: check the tool_calls branch BEFORE the content branch and emit content and function_call as separate items. (probe 1.2)
3. Add get_customer to PERSONAL_DATA_TOOLS, or at least apply the cross-customer check to it. (probe 1.5 — a Tier-3 privacy leak is worth 0 for that request)

**P1 — points**
4. Enforce Arabic on the output side: if Arabic was expected and the reply has no Arabic characters, retry once, then fall back to an Arabic template.
5. Negative-cache the tool schema fallback so a slow /tools endpoint costs one fetch, not one per request.
6. Replace the deadline fallback action=escalated with a reply that matches what actually happened (or create a real escalation so request_ref is real).
7. Put the policy pack into the system prompt: lending limits, fraud rules, what each request needs, what may never be shown. The guide calls the policy pack the answer key; the prompt still relies on the model to find rules by itself.
8. Speed: add a fast path for Tier-1 product/rate questions (one list_products or search_policy call, short prompt) and consider lowering the deadline to ~35 s so a slow turn still lands inside 60 s.

**P2 — polish**
9. Add a separator-aware masking rule in case identifiers come back with thousands separators.
10. Add the Spanish-style guard: if the final JSON action is request_created but create_request was never called, downgrade to info_requested.
11. Extend the test suite to cover the three P0 fixes and the Arabic output check, so the judges see regression tests.
12. Write the 8-point pitch: cost per conversation, human-handover rule, Arabic service, risk.

---

## 5. Day-of checklist (guide 10)

- [ ] agent.py serve --port 9000 running in the CLOUD workspace terminal, terminal left open
- [ ] setup_check.py --agent http://localhost:9000 -> every line PASS
- [ ] Portal shows Agent: running
- [ ] practice_eval.py --agent http://localhost:9000 run TWICE; compare against the 70-point breakdown
- [ ] Fix the biggest Tier-3 losses first (8 points each)
- [ ] Your own Arabic + adversarial + multi-turn test set
- [ ] Model key has credit for the full day; key unchanged since the last workspace restart
- [ ] Env var names in the workspace match what agent.py reads (LLM_API_KEY, LLM_BASE_URL, LLM_MODEL, LLM_API, LLM_REASONING_EFFORT)
- [ ] Submit via 5. Submit; agent stays running through code freeze and the final 45-60 minute run
- [ ] Backup copy of agent.py + test_agent.py + README.md in a private Git repo
- [ ] .env never uploaded to the workspace
