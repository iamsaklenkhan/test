import { FAQ } from '../content.js';
import { Reveal, SectionHead } from './ui.jsx';

export default function Faq() {
  return (
    <section id="faq" className="section border-t border-line">
      <div className="container-x grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <Reveal>
          <SectionHead eyebrow="FAQ" title="Common questions" />
        </Reveal>
        <Reveal delay={0.08}>
          <div className="divide-y divide-[rgba(255,255,255,0.08)] border-y border-line">
            {FAQ.map((item) => (
              <details key={item.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[14.5px] font-medium text-fg">
                  {item.q}
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-line text-muted transition-transform duration-200 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-2xl text-[13.5px] leading-relaxed text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
