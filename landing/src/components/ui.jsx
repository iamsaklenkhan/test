import { motion } from 'framer-motion';
import { useRef, useState } from 'react';

/** Hero entrance easing — exact value from the design spec. */
export const EASE_HERO = [0.22, 1, 0.36, 1];

/** Staggered hero child: y 24 -> 0, opacity 0 -> 1, 0.65s. */
export const heroItem = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.65, ease: EASE_HERO } },
};

/** Hero container: children stagger by 0.08s. */
export const heroGroup = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

/** Scroll reveal: fires once, y 20 -> 0, 0.5s, easeOut. */
export function Reveal({ children, delay = 0, y = 20, duration = 0.5, className = '' }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration, ease: 'easeOut', delay }}
    >
      {children}
    </motion.div>
  );
}

export function Eyebrow({ children, className = '' }) {
  return <span className={`eyebrow ${className}`}>{children}</span>;
}

export function SectionHead({ eyebrow, title, sub, align = 'left', className = '' }) {
  return (
    <div
      className={`max-w-2xl ${align === 'center' ? 'mx-auto text-center' : ''} ${className}`}
    >
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      {title ? (
        <h2 className="mt-4 text-3xl font-semibold leading-[1.1] text-fg sm:text-4xl md:text-[2.75rem]">
          {title}
        </h2>
      ) : null}
      {sub ? <p className="mt-4 text-[15px] leading-relaxed text-muted">{sub}</p> : null}
    </div>
  );
}

/**
 * Card with a pointer-tracked border highlight.
 * Only transform / opacity / custom properties are touched — no layout thrash.
 */
export function GlowCard({ children, className = '', hoverY = -4, as: Tag = 'div', ...rest }) {
  const ref = useRef(null);

  const onPointerMove = (event) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${((event.clientX - rect.left) / rect.width) * 100}%`);
    el.style.setProperty('--my', `${((event.clientY - rect.top) / rect.height) * 100}%`);
  };

  return (
    <Tag ref={ref} onPointerMove={onPointerMove} className={`card card-lift group ${className}`} {...rest}>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        style={{
          background:
            'radial-gradient(300px circle at var(--mx, 50%) var(--my, 50%), rgba(225,29,46,0.16), transparent 70%)',
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        style={{
          background:
            'radial-gradient(240px circle at var(--mx, 50%) var(--my, 50%), rgba(225,29,46,0.42), transparent 65%)',
          WebkitMask:
            'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
          padding: 1,
        }}
      />
      {children}
    </Tag>
  );
}

export function Button({ variant = 'primary', className = '', children, ...rest }) {
  return (
    <button type="button" className={`btn btn-${variant} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function LinkButton({ href, variant = 'primary', className = '', children, ...rest }) {
  return (
    <a href={href} className={`btn btn-${variant} ${className}`} {...rest}>
      {children}
    </a>
  );
}

export function CodeBlock({ code, className = '', label }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable — the code is selectable by hand */
    }
  };

  return (
    <div className={`relative overflow-hidden rounded-xl border border-line bg-black/40 ${className}`}>
      {label ? (
        <div className="border-b border-line px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
          {label}
        </div>
      ) : null}
      <button
        type="button"
        onClick={copy}
        aria-label="Copy code to clipboard"
        className="absolute right-2 top-2 rounded-md border border-line bg-white/[0.04] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-muted transition-colors duration-200 hover:text-fg"
        style={label ? { top: '2.35rem' } : undefined}
      >
        {copied ? 'copied' : 'copy'}
      </button>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-fg/90">
        <code>{code}</code>
      </pre>
    </div>
  );
}
