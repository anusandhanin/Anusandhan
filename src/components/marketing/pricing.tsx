import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { Reveal } from "@/lib/motion";


const TIERS = [
  {
    name: "Curious",
    price: "Free",
    tag: "forever",
    color: "var(--a-lime)",
    perks: ["3 AI Notes / day", "Basic flashcards", "10 quiz questions / day", "Community support"],
    cta: "Start free",
    highlight: false,
  },
  {
    name: "Serious",
    price: "₹299",
    tag: "/month",
    color: "var(--a-coral)",
    perks: ["Unlimited AI Notes", "Unlimited flashcards & quizzes", "Mind maps & mock tests", "Raman voice mode"],
    cta: "Go Serious",
    highlight: true,
  },
  {
    name: "Mastery",
    price: "₹599",
    tag: "/month",
    color: "var(--a-indigo)",
    perks: ["Everything in Serious", "1:1 Raman study plans", "Priority mock analytics", "Early features"],
    cta: "Aim high",
    highlight: false,
  },
];

export function MarketingPricing() {
  return (
    <section className="mk-section" style={{ background: "var(--warm-bg)" }}>
      <div className="mk-container">
        <Reveal>
          <div className="text-center max-w-2xl mx-auto">
            <span className="mk-eyebrow"><span className="size-2 rounded-full" style={{ background: "var(--a-orange)" }} />Simple pricing</span>
            <h2 className="mt-5 font-heading font-extrabold tracking-[-0.03em] text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.02] text-[color:var(--warm-ink)]">
              Start free. <span className="text-[color:var(--warm-ink)]/50">Upgrade when you're ready.</span>
            </h2>
          </div>
        </Reveal>

        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {TIERS.map((t, i) => (
            <Reveal
              key={t.name}
              delay={i * 100}
              className={`relative rounded-[32px] p-8 border transition-[transform,box-shadow] duration-300 hover:-translate-y-2 ${t.highlight ? "border-transparent" : "border-black/5 bg-white"}`}
              style={{
                background: t.highlight ? `color-mix(in oklab, ${t.color} 50%, white)` : undefined,
                boxShadow: t.highlight ? "var(--mk-shadow-4)" : "var(--mk-shadow-2)",
              }}
            >
              {t.highlight && (
                <span className="absolute top-5 right-5 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-[color:var(--warm-ink)] text-white">
                  Most loved
                </span>
              )}

              <div className="size-10 rounded-2xl grid place-items-center mb-6" style={{ background: t.color }}>
                <span className="size-3 rounded-full bg-white/80" />
              </div>
              <div className="font-heading text-2xl font-extrabold text-[color:var(--warm-ink)]">{t.name}</div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="font-heading text-4xl font-extrabold text-[color:var(--warm-ink)]">{t.price}</span>
                <span className="text-sm text-[color:var(--warm-ink)]/60">{t.tag}</span>
              </div>
              <ul className="mt-6 space-y-3">
                {t.perks.map((p) => (
                  <li key={p} className="flex items-start gap-3 text-[14px] text-[color:var(--warm-ink)]/85">
                    <span className="size-5 rounded-full grid place-items-center shrink-0 mt-0.5" style={{ background: "var(--warm-ink)" }}>
                      <Check className="size-3 text-white" />
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
              <Link
                to="/auth"
                className={`mt-8 inline-flex w-full items-center justify-center h-12 rounded-full font-semibold text-[14px] transition ${t.highlight ? "bg-[color:var(--warm-ink)] text-white hover:-translate-y-0.5" : "bg-[color:var(--warm-ink)]/[0.06] text-[color:var(--warm-ink)] hover:bg-[color:var(--warm-ink)]/[0.10]"}`}
              >
                {t.cta}
              </Link>
            </Reveal>
          ))}
        </div>

      </div>
    </section>
  );
}
