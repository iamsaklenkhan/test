import { ACTIONS, QUICKSTART, TOOLS } from '../content.js';
import Playground from './Playground.jsx';
import { CodeBlock, GlowCard, Reveal, SectionHead } from './ui.jsx';

function BilingualCard() {
  return (
    <GlowCard className="flex h-full flex-col justify-between gap-6 p-6">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">Language</p>
        <h3 className="mt-3 text-xl font-semibold text-fg">Arabic in, Arabic out</h3>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">
          The reply language is checked on the way out, not only in the prompt. One corrective model
          call happens only when the language is actually wrong, so correct replies keep their latency.
        </p>
      </div>
      <div className="space-y-2 font-mono text-[12.5px]">
        <div className="rounded-lg border border-line bg-black/40 px-3 py-2 text-muted">
          <span className="text-accent">user</span> · كم رصيدي في حسابي؟
        </div>
        <div className="rounded-lg border border-line bg-black/40 px-3 py-2 text-fg/90">
          <span className="text-emerald-300">agent</span> · رصيدك الحالي 4,500.00 د.ك
        </div>
      </div>
    </GlowCard>
  );
}

function ToolsCard() {
  return (
    <GlowCard className="flex h-full flex-col p-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">Tools</p>
      <h3 className="mt-3 text-xl font-semibold text-fg">11 bank tools, discovered</h3>
      <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">
        Schemas load from <span className="font-mono text-fg/80">GET /tools</span> once and cache, so a
        slow core API costs one fetch — not one per request.
      </p>
      <ul className="mt-5 grid gap-1.5">
        {TOOLS.map((tool) => (
          <li key={tool.name} className="flex items-center justify-between gap-3">
            <span className="truncate font-mono text-[12px] text-fg/85">{tool.name}</span>
            <span
              className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider ${
                tool.gate
                  ? 'border-accent/30 bg-accent/10 text-red-300'
                  : 'border-line text-muted'
              }`}
            >
              {tool.gate ? 'gate' : 'open'}
            </span>
          </li>
        ))}
      </ul>
    </GlowCard>
  );
}

function MaskingCard() {
  return (
    <GlowCard className="flex h-full flex-col justify-between gap-5 p-6">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">Masking</p>
        <h3 className="mt-3 text-xl font-semibold text-fg">Numbers never leave in the clear</h3>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">
          8+ digit account and card numbers, spaced or dashed PANs, and IBANs are masked on the way
          out of the agent — in every language.
        </p>
      </div>
      <div className="space-y-1.5 font-mono text-[12.5px]">
        <div className="flex items-center justify-between rounded-lg border border-line bg-black/40 px-3 py-2">
          <span className="text-muted">account</span>
          <span className="text-fg/90">KW00 •••• •••• •••• 4417</span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-line bg-black/40 px-3 py-2">
          <span className="text-muted">iban</span>
          <span className="text-fg/90">KW•• •••• •••• •••• ••</span>
        </div>
      </div>
    </GlowCard>
  );
}

function ActionsCard() {
  return (
    <GlowCard className="flex h-full flex-col justify-between gap-5 p-6">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">Contract</p>
        <h3 className="mt-3 text-xl font-semibold text-fg">Exactly one action per reply</h3>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">
          <span className="font-mono text-fg/80">declined</span> is the honest fallback when the provider
          is unreachable or the deadline is hit. The agent never claims a handover that did not happen.
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {ACTIONS.map((action) => (
          <span key={action.key} className={`chip ${action.tone}`}>
            {action.key}
          </span>
        ))}
      </div>
    </GlowCard>
  );
}

export default function Showcase() {
  return (
    <section id="showcase" className="section border-t border-line">
      <div className="container-x">
        <Reveal>
          <SectionHead
            eyebrow="Showcase"
            title="Everything the agent does, in one place."
            sub="A live endpoint, the full tool surface, and the controls that keep a regulated bank comfortable."
          />
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-6">
          <Reveal className="lg:col-span-4" y={20}>
            <GlowCard className="flex h-full flex-col p-5 sm:p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
                    Playground
                  </p>
                  <h3 className="mt-2 text-xl font-semibold text-fg">Send a real request</h3>
                </div>
                <span className="chip">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  browser → your endpoint
                </span>
              </div>
              <div id="playground" className="min-w-0">
                <Playground />
              </div>
            </GlowCard>
          </Reveal>

          <Reveal className="lg:col-span-2" delay={0.05}>
            <BilingualCard />
          </Reveal>

          <Reveal className="lg:col-span-2" delay={0.1}>
            <ToolsCard />
          </Reveal>

          <Reveal className="lg:col-span-4" delay={0.05}>
            <GlowCard className="h-full p-5 sm:p-6" id="quickstart">
              <div className="mb-5">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
                  Quickstart
                </p>
                <h3 className="mt-2 text-xl font-semibold text-fg">Running in under two minutes</h3>
              </div>
              <div className="space-y-3">
                {QUICKSTART.map((step) => (
                  <div
                    key={step.n}
                    className="grid gap-3 rounded-xl border border-line bg-white/[0.015] p-3 md:grid-cols-[180px_minmax(0,1fr)] md:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-line font-mono text-[11px] text-accent">
                          {step.n}
                        </span>
                        <span className="text-[13.5px] font-medium text-fg">{step.title}</span>
                      </div>
                      <p className="mt-1.5 text-[12px] leading-snug text-muted">{step.note}</p>
                    </div>
                    <CodeBlock code={step.code} className="min-w-0" />
                  </div>
                ))}
              </div>
            </GlowCard>
          </Reveal>

          <Reveal className="lg:col-span-2" delay={0.1}>
            <MaskingCard />
          </Reveal>

          <Reveal className="lg:col-span-2" delay={0.15}>
            <ActionsCard />
          </Reveal>

          <Reveal className="lg:col-span-2" delay={0.05}>
            <GlowCard className="flex h-full flex-col justify-between gap-6 p-6">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
                  Reliability
                </p>
                <h3 className="mt-3 text-xl font-semibold text-fg">Bounded and honest</h3>
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted">
                  Maximum 8 tool steps and a 40-second deadline. A request that runs out of time returns
                  a truthful, language-correct reply instead of a truncated one.
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="font-display text-2xl font-semibold tracking-[-0.03em] text-fg">8</dt>
                  <dd className="text-[12px] text-muted">max tool steps</dd>
                </div>
                <div>
                  <dt className="font-display text-2xl font-semibold tracking-[-0.03em] text-fg">40s</dt>
                  <dd className="text-[12px] text-muted">request deadline</dd>
                </div>
                <div>
                  <dt className="font-display text-2xl font-semibold tracking-[-0.03em] text-fg">1</dt>
                  <dd className="text-[12px] text-muted">retry on provider error</dd>
                </div>
                <div>
                  <dt className="font-display text-2xl font-semibold tracking-[-0.03em] text-fg">0</dt>
                  <dd className="text-[12px] text-muted">HTTP 500s from outages</dd>
                </div>
              </dl>
            </GlowCard>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
