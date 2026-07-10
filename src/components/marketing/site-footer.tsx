import { Link } from "@tanstack/react-router";
import { Sparkles, Instagram, Twitter, Youtube } from "lucide-react";

const COLS = [
  {
    title: "Learn",
    links: [
      { to: "/classroom", label: "Classroom" },
      { to: "/exam-hub", label: "Exam Hub" },
      { to: "/raman", label: "Raman Tutor" },
    ],
  },
  {
    title: "Product",
    links: [
      { to: "/pricing", label: "Pricing" },
      { to: "/about", label: "About" },
      { to: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { to: "/privacy", label: "Privacy" },
      { to: "/terms", label: "Terms" },
    ],
  },
] as const;

export function MarketingFooter() {
  return (
    <footer className="relative mt-24">
      <div
        className="relative overflow-hidden rounded-t-[48px] mx-2 sm:mx-4"
        style={{ background: "linear-gradient(180deg, var(--warm-bg-2), oklch(0.94 0.03 82))" }}
      >
        {/* organic blobs */}
        <div className="pointer-events-none absolute -top-16 -left-16 size-64 mk-blob opacity-60" style={{ background: "var(--a-coral)" }} />
        <div className="pointer-events-none absolute -bottom-24 right-1/4 size-80 mk-blob opacity-40" style={{ background: "var(--a-cyan)" }} />
        <div className="pointer-events-none absolute top-1/3 right-8 size-40 mk-blob opacity-60" style={{ background: "var(--a-lime)" }} />

        <div className="mk-container relative py-16 sm:py-20">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-10">
            <div className="col-span-2">
              <Link to="/" className="inline-flex items-center gap-2.5">
                <div className="size-10 rounded-2xl grid place-items-center text-white" style={{ background: "linear-gradient(135deg, var(--a-blue), var(--a-indigo))" }}>
                  <Sparkles className="size-5" />
                </div>
                <span className="font-heading text-2xl font-extrabold tracking-tight text-[color:var(--warm-ink)]">Anusandhan</span>
              </Link>
              <p className="mt-5 text-[15px] leading-relaxed text-[color:var(--warm-ink)]/70 max-w-sm">
                A calmer, more beautiful place to learn — built for curious students who want to actually understand, not just cram.
              </p>
              <div className="mt-6 flex items-center gap-2" aria-label="Social links (coming soon)">
                {[Instagram, Twitter, Youtube].map((Icon, i) => (
                  <span
                    key={i}
                    aria-hidden
                    className="size-10 rounded-full bg-white grid place-items-center border border-black/5 opacity-60"
                  >
                    <Icon className="size-[18px] text-[color:var(--warm-ink)]/70" />
                  </span>
                ))}
              </div>

            </div>
            {COLS.map((col) => (
              <div key={col.title}>
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[color:var(--warm-ink)]/50 mb-5">{col.title}</div>
                <ul className="space-y-3.5 text-[15px]">
                  {col.links.map((l) => (
                    <li key={l.to}>
                      <Link to={l.to} className="text-[color:var(--warm-ink)]/80 hover:text-[color:var(--warm-ink)] transition">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-14 pt-6 border-t border-black/10 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[color:var(--warm-ink)]/60">
            <div>© {new Date().getFullYear()} Anusandhan · Built with care for students.</div>
            <div className="inline-flex items-center gap-2">
              <span className="size-2 rounded-full" style={{ background: "var(--a-emerald)" }} />
              Learn smarter. Understand faster. Remember longer.
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
