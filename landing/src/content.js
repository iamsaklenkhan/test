export const NAV_LINKS = [
  { href: '#features', label: 'Features' },
  { href: '#showcase', label: 'Showcase' },
  { href: '#faq', label: 'FAQ' },
];

export const HERO_STATS = [
  { value: '0', label: 'failed requests on provider outage' },
  { value: '≤ 8', label: 'tool-call steps per turn' },
  { value: '40s', label: 'hard deadline, never a 500' },
  { value: '11', label: 'bank tools, schema auto-discovered' },
];

export const WALKTHROUGH = [
  {
    id: 'identity',
    kicker: '01 — Identity',
    title: 'Identity before data',
    body: 'Six personal-data tools — accounts, transactions, requests, eligibility — stay refused until verify_customer returns verified:true for the same conversation_id. State is cached per conversation, so a customer is never asked to verify twice.',
    points: [
      'Blocked until verification succeeds',
      'Per-conversation verification state',
      'A failed check never falls through',
    ],
  },
  {
    id: 'isolation',
    kicker: '02 — Isolation',
    title: 'No cross-customer leaks',
    body: 'Every gated call is checked against the verified customer id before it reaches your core banking system. A mismatch is rejected inside the agent, so a prompt injection asking for “another customer’s balance” ends in a refusal, not a leak.',
    points: [
      'customer_id must match the verified id',
      'Enforced in code, not in the prompt',
      'Injection attempts become refusals',
    ],
  },
  {
    id: 'resilience',
    kicker: '03 — Resilience',
    title: 'Failure is still a reply',
    body: 'Model calls retry once on 429, 5xx and timeouts. If the provider is still down, the agent returns a complete, language-correct apology with action:"declined" instead of an HTTP 500. Your client always receives a usable reply object.',
    points: [
      'One retry on provider errors',
      'action:"declined" instead of a 500',
      'Honest escalation — only if it happened',
    ],
  },
];

export const TOOLS = [
  { name: 'verify_customer', gate: true },
  { name: 'get_customer', gate: true },
  { name: 'get_accounts', gate: true },
  { name: 'get_transactions', gate: true },
  { name: 'get_requests', gate: true },
  { name: 'check_eligibility', gate: true },
  { name: 'create_request', gate: true },
  { name: 'search_policy', gate: false },
  { name: 'list_products', gate: false },
  { name: 'calculate_installment', gate: false },
  { name: 'escalate_to_human', gate: false },
];

export const ACTIONS = [
  { key: 'answered', tone: 'text-emerald-300' },
  { key: 'request_created', tone: 'text-sky-300' },
  { key: 'escalated', tone: 'text-amber-300' },
  { key: 'declined', tone: 'text-rose-300' },
  { key: 'info_requested', tone: 'text-red-300' },
];

export const QUICKSTART = [
  {
    n: '1',
    title: 'Install',
    code: 'python -m pip install -r requirements.txt',
    note: 'Only httpx and python-dotenv.',
  },
  {
    n: '2',
    title: 'Configure',
    code: 'NAJMA_API_URL=http://localhost:8000\nNAJMA_API_KEY=your_team_key\nLLM_API_KEY=your_model_key\nLLM_MODEL=gpt-4o-mini\nLLM_API=chat',
    note: 'OpenAI, Gemini, DeepSeek and Anthropic through the same variables.',
  },
  {
    n: '3',
    title: 'Serve',
    code: 'python agent.py serve --port 9000',
    note: 'GET /health for liveness, POST /respond for traffic.',
  },
];


export const FAQ = [
  {
    q: 'Which model providers are supported?',
    a: 'OpenAI, Google Gemini, DeepSeek and Anthropic, all configured through the same LLM_API_KEY, LLM_BASE_URL, LLM_MODEL and LLM_API variables. LLM_API selects the chat or responses dialect; LLM_REASONING_EFFORT tunes reasoning models.',
  },
  {
    q: 'How are the bank tools defined?',
    a: 'You expose GET {NAJMA_API_URL}/tools returning an OpenAI-style function schema array, plus the tool endpoints themselves. A local fallback schema ships with the agent so it boots before your core is wired up. Schemas are fetched once and cached.',
  },
  {
    q: 'What happens during a provider outage?',
    a: 'The model call is retried once. If it still fails, the agent returns a complete, language-correct apology with action:"declined". Your client always receives a usable reply object — never an HTTP 500.',
  },
  {
    q: 'Is the API authenticated?',
    a: 'The agent HTTP surface is intentionally unauthenticated and meant to sit inside your network. Terminate TLS, enforce API keys and rate limits in a gateway in front of it.',
  },
];

export const FOOTER_LINKS = [
  { href: '#features', label: 'Features' },
  { href: '#showcase', label: 'Showcase' },
  { href: '#faq', label: 'FAQ' },
];
