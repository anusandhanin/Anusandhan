import { Link } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";

const COLS: { title: string; links: { to: string; label: string }[] }[] = [
  {
    title: "Learn",
    links: [
      { to: "/classroom", label: "Classroom" },
      { to: "/exam-hub", label: "Exam Hub" },
      { to: "/raman", label: "Raman" },
    ],
  },
  {
    title: "Company",
    links: [
      { to: "/about", label: "About" },
      { to: "/pricing", label: "Pricing" },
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
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-gradient-to-b from-transparent to-[oklch(0.98_0.01_270)] mt-24">
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-16 grid grid-cols-2 md:grid-cols-5 gap-10">
        <div className="col-span-2">
          <Link to="/" className="inline-flex items-center gap-2.5 group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[oklch(0.48_0.20_268)] rounded-lg">
            <div className="size-9 rounded-2xl bg-gradient-to-br from-[oklch(0.65_0.14_240)] via-[oklch(0.48_0.20_268)] to-[oklch(0.55_0.22_300)] grid place-items-center text-white shadow-brand">
              <Sparkles className="size-5" />
            </div>
            <span className="font-heading text-xl font-bold tracking-tight">Anusandhan</span>
          </Link>
          <p className="text-sm text-muted-foreground mt-4 max-w-sm leading-relaxed">
            A calmer, more beautiful place to study — every chapter, every stage, every exam.
          </p>
        </div>
        {COLS.map((col) => (
          <div key={col.title}>
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground mb-4">{col.title}</div>
            <ul className="space-y-3 text-sm">
              {col.links.map((l) => (
                <li key={l.to}>
                  <Link
                    to={l.to}
                    className="text-foreground/80 hover:text-foreground transition rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.48_0.20_268)]"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <div>© {new Date().getFullYear()} Anusandhan. Learn better. Score higher.</div>
          <div>Made with care for students.</div>
        </div>
      </div>
    </footer>
  );
}
