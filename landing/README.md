# Najma Agent API — landing page

Marketing site for the Najma Bank Agent API, plus a live "Try the API" playground
that calls `POST /respond` directly from the browser.

Built with **React 19 + Vite + Tailwind CSS + Framer Motion**. Fonts
(Plus Jakarta Sans, Inter, JetBrains Mono) are bundled from `@fontsource` — no
CDN, no external font requests, no tracking.

## Run it

### Development (hot reload)

```cmd
cd landing
npm install
npm run dev            -> http://127.0.0.1:5173
```

### Production build + serve

```cmd
cd landing
npm run build          -> landing/dist
npm run preview        -> http://127.0.0.1:8080
```

Or use the repo's static server, which serves `landing/dist` when it exists and
falls back to `landing/legacy` (the old zero-build page) before the first build:

```cmd
node landing\serve.mjs --port 8080
python landing\serve.py --port 8080
```

### Page + mock API in one command

```cmd
node landing\start.mjs          # page on :8080, mock agent on :9000
```

The playground endpoint is pre-filled with the mock API, so it works immediately.

### Layout check (needs Chromium)

```cmd
cd landing
npx playwright install chromium
node landing\verify-layout.mjs --url http://127.0.0.1:8080
```

Loads the built site at 1440px and 390px, fails on horizontal overflow or console
errors, and writes full-page screenshots to `landing/verify/`.

## Files

| File | Purpose |
| --- | --- |
| `src/components/Navbar.jsx` | Sticky glass navbar — transparent until 80px, then `bg-[#09090B]/80` + `backdrop-blur-md` |
| `src/components/Hero.jsx` | Full-viewport hero, staggered entrance, mouse-reactive ambient mesh + 3D floating card |
| `src/components/Walkthrough.jsx` | Pinned feature walkthrough — sticky left column, three scrubbed blocks |
| `src/components/Showcase.jsx` | Asymmetric bento grid (playground, tools, masking, actions, quickstart) |
| `src/components/Playground.jsx` | Live `POST /respond` + `GET /health` client with request log |
| `src/components/Faq.jsx` | FAQ accordion |
| `src/components/Footer.jsx` | Minimal footer with legal and contact links |
| `src/components/ui.jsx` | Reveal, GlowCard, CodeBlock, SectionHead — shared motion primitives |
| `src/content.js` | All copy and data (features, tools, FAQ) |
| `src/index.css` | Design tokens, base layer, component classes |
| `tailwind.config.js` | Palette, type scale, container width — the token source of truth |
| `verify-layout.mjs` | Headless Chromium overflow / console check |
| `legacy/` | The previous zero-build HTML/CSS/JS page, kept for reference |

## Design tokens

| Token | Value |
| --- | --- |
| Background | `#0A0A0A` |
| Elevated surface | `#141414` |
| Primary text | `#FFFFFF` |
| Muted text | `#A3A3A3` |
| Accent (primary) | `#E11D2E` with `rgba(225,29,46,0.14)` radial glow |
| Display font | Plus Jakarta Sans, tracking `-0.03em` |
| Body font | Inter |
| Secondary | White / neutral greys — the only other colour on the page |
| Mono | JetBrains Mono |
| Container | `max-w-6xl` (`72rem`) |
| Section padding | `py-16` mobile, `py-28` desktop |
| Card radius | `rounded-2xl` (1rem) |
| Border | `1px solid rgba(255,255,255,0.08)` |

## Motion rules

- Hero entrance: children stagger `0.08s`, `y: 24 → 0`, `opacity: 0 → 1`, `0.65s`, ease `[0.22, 1, 0.36, 1]`.
- Scroll reveals: `viewport={{ once: true, amount: 'some' }}`, `y: 20 → 0`, `0.5s`, `easeOut`.
- Hover: buttons `scale(1.02)` in `180ms`; cards lift `-4px` in `220ms`.
- Only `transform` and `opacity` are animated — no layout thrash.
- The app is wrapped in `<MotionConfig reducedMotion="user">`, so
  `prefers-reduced-motion` disables non-essential motion.

## Point the playground at the real agent

Start the agent, then use its port as the playground endpoint:

```cmd
python agent.py serve --port 9000
```

A browser page on a different origin needs CORS on the agent. It is opt-in:

```
# .env
CORS_ALLOW_ORIGIN=http://127.0.0.1:8080
```

## Deploy

```cmd
cd landing && npm run build
```

Upload `landing/dist` to any static host (S3 + CloudFront, Netlify, Vercel, nginx,
GitHub Pages). The build uses relative asset paths, so it works from a sub-path.
