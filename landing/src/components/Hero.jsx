import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

import { HERO_STATS } from '../content.js';
import { EASE_HERO, heroGroup, heroItem } from './ui.jsx';
import gulfLogo from '../assets/gulf-bank-logo.png';

function MockResponse() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface/90 shadow-[0_40px_120px_-40px_rgba(225,29,46,0.55)]">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-2 rounded-full bg-white/20" />
          <i className="h-2 w-2 rounded-full bg-white/20" />
          <i className="h-2 w-2 rounded-full bg-white/20" />
        </span>
        <span className="font-mono text-[11px] text-muted">POST /respond</span>
        <span className="rounded-md border border-emerald-400/25 bg-emerald-400/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
          200
        </span>
      </div>
      <pre className="overflow-x-auto px-4 py-4 font-mono text-[12px] leading-relaxed text-fg/85">
        <code>
          <span className="text-muted">{'{'}</span>{'\n'}
          {'  '}<span className="text-red-300">"reply"</span>
          <span className="text-muted">:</span>{' '}
          <span className="text-emerald-300">"رصيدك الحالي 4,500.00 د.ك ..."</span>
          <span className="text-muted">,</span>{'\n'}
          {'  '}<span className="text-red-300">"action"</span>
          <span className="text-muted">:</span> <span className="text-emerald-300">"answered"</span>
          <span className="text-muted">,</span>{'\n'}
          {'  '}<span className="text-red-300">"request_ref"</span>
          <span className="text-muted">:</span> <span className="text-muted">null</span>
          <span className="text-muted">,</span>{'\n'}
          {'  '}<span className="text-red-300">"steps"</span>
          <span className="text-muted">:</span>{' '}
          <span className="text-fg/70">["verify_customer", "get_accounts"]</span>{'\n'}
          <span className="text-muted">{'}'}</span>
        </code>
      </pre>
    </div>
  );
}

function FloatBadge({ className, children }) {
  return (
    <motion.div
      variants={heroItem}
      className={`absolute z-20 flex items-center gap-2 rounded-xl border border-line bg-[#141414]/90 px-3 py-2 text-[11.5px] text-fg/90 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.9)] backdrop-blur ${className}`}
    >
      {children}
    </motion.div>
  );
}

export default function Hero() {
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 120, damping: 20, mass: 0.6 });
  const smoothY = useSpring(pointerY, { stiffness: 120, damping: 20, mass: 0.6 });

  const cardX = useTransform(smoothX, (v) => v * 16);
  const cardY = useTransform(smoothY, (v) => v * 12);
  const rotateY = useTransform(smoothX, (v) => v * 6);
  const rotateX = useTransform(smoothY, (v) => -v * 5);

  const blob1X = useTransform(smoothX, (v) => v * -70);
  const blob1Y = useTransform(smoothY, (v) => v * -50);
  const blob2X = useTransform(smoothX, (v) => v * 95);
  const blob2Y = useTransform(smoothY, (v) => v * 60);

  const onPointerMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    pointerX.set(((event.clientX - rect.left) / rect.width - 0.5) * 2);
    pointerY.set(((event.clientY - rect.top) / rect.height - 0.5) * 2);
  };

  const resetPointer = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  return (
    <section
      id="top"
      className="relative isolate flex min-h-screen items-center overflow-hidden pt-28 pb-20"
      onPointerMove={onPointerMove}
      onPointerLeave={resetPointer}
    >
      {/* ambient mesh — transform only */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 grid-noise" />
        <motion.div
          style={{ x: blob1X, y: blob1Y }}
          className="absolute -top-40 left-[8%] h-[520px] w-[520px] rounded-full blur-[110px]"
        >
          <div className="h-full w-full" style={{ background: 'rgba(225,29,46,0.16)' }} />
        </motion.div>
        <motion.div
          style={{ x: blob2X, y: blob2Y }}
          className="absolute bottom-[-18%] right-[2%] h-[460px] w-[460px] rounded-full blur-[120px]"
        >
          <div className="h-full w-full" style={{ background: 'rgba(225,29,46,0.12)' }} />
        </motion.div>
      </div>

      <div className="container-x grid items-center gap-14 lg:grid-cols-[1.15fr_0.85fr]">
        <motion.div variants={heroGroup} initial="hidden" animate="show">
          <motion.div variants={heroItem}>
            <img
              src={gulfLogo}
              alt="Gulf Bank"
              width="1019"
              height="194"
              className="h-10 w-auto rounded-lg border border-line bg-white px-2 py-1.5 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.9)] sm:h-12"
            />
          </motion.div>

          <motion.div variants={heroItem} className="mt-7">
            <span className="eyebrow">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              Arabic + English · Kuwait / KD aware
            </span>
          </motion.div>

          <motion.h1
            variants={heroItem}
            className="mt-7 text-[2.6rem] font-bold leading-[1.02] tracking-[-0.03em] text-fg sm:text-6xl lg:text-[4.2rem]"
          >
            The customer-service API that{' '}
            <span className="bg-gradient-to-r from-[#FF5A5F] via-[#E11D2E] to-[#9E1119] bg-clip-text text-transparent">
              never fails a request
            </span>
            .
          </motion.h1>

          <motion.p variants={heroItem} className="mt-6 max-w-xl text-[15.5px] leading-relaxed text-muted">
            One HTTP call. Najma&rsquo;s agent verifies the customer, calls your banking tools, computes
            installments deterministically, and returns a masked, auditable reply in the customer&rsquo;s own
            language — with a valid <span className="font-mono text-fg/85">action</span> in every single response.
          </motion.p>

          <motion.div variants={heroItem} className="mt-9 flex flex-wrap items-center gap-3">
            <a href="#playground" className="btn btn-primary">
              Send a live request
            </a>
            <a href="#quickstart" className="btn btn-outline">
              Install &amp; run
            </a>
          </motion.div>

          <motion.dl variants={heroItem} className="mt-12 grid max-w-xl grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-4">
            {HERO_STATS.map((stat) => (
              <div key={stat.label}>
                <dt className="font-display text-2xl font-semibold tracking-[-0.03em] text-fg">{stat.value}</dt>
                <dd className="mt-1 text-[12px] leading-snug text-muted">{stat.label}</dd>
              </div>
            ))}
          </motion.dl>
        </motion.div>

        <motion.div
          className="relative mx-auto w-full max-w-[540px] [perspective:1400px]"
          style={{ rotateX, rotateY }}
        >
          <motion.div variants={heroGroup} initial="hidden" animate="show">
            <motion.div variants={heroItem}>
              <motion.div style={{ x: cardX, y: cardY }}>
                <MockResponse />
              </motion.div>
            </motion.div>

            <FloatBadge className="-left-4 top-16 hidden sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              verified:true
            </FloatBadge>
            <FloatBadge className="-right-3 bottom-16 hidden sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              8 steps · 40s deadline
            </FloatBadge>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
