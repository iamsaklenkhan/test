import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef, useState } from 'react';

import { WALKTHROUGH } from '../content.js';
import { EASE_HERO, Reveal } from './ui.jsx';

function FeatureBlock({ item, index, onActive }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.92', 'end 0.45'],
  });

  const opacity = useTransform(scrollYProgress, [0, 0.55, 1], [0.22, 1, 0.45]);
  const y = useTransform(scrollYProgress, [0, 0.55, 1], [36, 0, -18]);
  const scale = useTransform(scrollYProgress, [0, 0.55, 1], [0.97, 1, 0.98]);

  return (
    <motion.article
      ref={ref}
      onViewportEnter={() => onActive(index)}
      style={{ opacity, y, scale }}
      className="flex min-h-[62vh] items-center py-8"
    >
      <div className="w-full">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">{item.kicker}</p>
        <h3 className="mt-4 text-3xl font-semibold leading-tight text-fg sm:text-[2.6rem]">{item.title}</h3>
        <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted">{item.body}</p>
        <ul className="mt-7 flex flex-wrap gap-2">
          {item.points.map((point) => (
            <li key={point} className="chip">
              <span className="h-1 w-1 rounded-full bg-accent" />
              {point}
            </li>
          ))}
        </ul>
      </div>
    </motion.article>
  );
}

export default function Walkthrough() {
  const [active, setActive] = useState(0);

  return (
    <section id="features" className="section relative border-t border-line">
      <div className="container-x grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:h-fit">
          <Reveal>
            <span className="eyebrow">Features</span>
            <h2 className="mt-4 text-3xl font-semibold leading-[1.1] text-fg sm:text-4xl md:text-[2.75rem]">
              Guarantees enforced in code,
              <br className="hidden sm:block" /> not in the prompt.
            </h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">
              A customer — or a prompt injection — cannot talk their way past these three. They are
              branches in the agent, and they hold even when the model misbehaves.
            </p>
          </Reveal>

          <Reveal delay={0.1}>
            <ul className="mt-9 space-y-3">
              {WALKTHROUGH.map((item, index) => {
                const isActive = active === index;
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors duration-200 ${
                        isActive
                          ? 'border-accent/40 bg-accent/[0.07]'
                          : 'border-line bg-white/[0.01] hover:border-white/20'
                      }`}
                    >
                      <span
                        className={`font-mono text-[11px] ${isActive ? 'text-accent' : 'text-muted'}`}
                      >
                        0{index + 1}
                      </span>
                      <span
                        className={`text-[13.5px] ${isActive ? 'text-fg' : 'text-muted'}`}
                      >
                        {item.title}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        </div>

        <div>
          {WALKTHROUGH.map((item, index) => (
            <div key={item.id} id={item.id}>
              <FeatureBlock item={item} index={index} onActive={setActive} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
