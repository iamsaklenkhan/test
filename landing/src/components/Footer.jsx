import { FOOTER_LINKS } from '../content.js';
import gulfEmblem from '../assets/gulf-bank-emblem.png';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-line">
      <div className="container-x flex flex-col gap-8 py-12 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="grid h-9 w-9 place-items-center overflow-hidden rounded-lg bg-white p-1"
            >
              <img src={gulfEmblem} alt="" className="h-full w-full object-contain" />
            </span>
            <span className="font-display text-[15px] font-semibold tracking-[-0.02em] text-fg">
              Najma <span className="text-muted">Agent API</span>
            </span>
          </div>
          <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-muted">
            Bilingual customer service for regulated banks. Arabic and English, KD-aware, never a
            failed request.
          </p>
        </div>

        <nav aria-label="Footer" className="flex flex-col gap-2.5">
          {FOOTER_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[13.5px] text-muted transition-colors duration-200 hover:text-fg"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex flex-col gap-2.5">
          <a
            href="mailto:hello@najma-agent.example.com"
            className="text-[13.5px] text-muted transition-colors duration-200 hover:text-fg"
          >
            hello@najma-agent.example.com
          </a>
          <a
            href="#faq"
            className="text-[13.5px] text-muted transition-colors duration-200 hover:text-fg"
          >
            Security
          </a>
          <a
            href="#faq"
            className="text-[13.5px] text-muted transition-colors duration-200 hover:text-fg"
          >
            Privacy &amp; terms
          </a>
        </div>
      </div>

      <div className="container-x border-t border-line py-6">
        <p className="font-mono text-[11.5px] text-muted">
          © {year} Najma Bank Agent · KD · Arabic &amp; English
        </p>
      </div>
    </footer>
  );
}
