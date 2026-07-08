const QUOTES = [
  {
    name: "Ananya S.",
    role: "NEET 2026 aspirant",
    exam: "NEET",
    tint: "#10b981",
    quote: "It's like having a personal teacher who always has time for me. My weak topics are actually shrinking — I can see it week by week.",
    metric: "+18 marks in 6 weeks",
  },
  {
    name: "Rahul V.",
    role: "JEE Main",
    exam: "JEE",
    tint: "#0ea5e9",
    quote: "Uploaded my chapter, got clean notes, a mind map and a mock test in under a minute. I stopped studying with 5 open tabs.",
    metric: "99.1 percentile mock",
  },
  {
    name: "Priya M.",
    role: "UPSC CSE",
    exam: "UPSC",
    tint: "#6366f1",
    quote: "Raman doesn't just answer — it explains, then quizzes me, then reminds me before I forget. That's the difference.",
    metric: "42-day streak",
  },
];

export function Testimonials() {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24">
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-block text-[11px] font-bold uppercase tracking-[0.22em] text-muted-foreground">Loved by learners</div>
        <h2 className="mt-3 font-heading text-4xl sm:text-5xl font-bold tracking-tight text-foreground">
          Study that actually sticks.
        </h2>
      </div>
      <div className="mt-12 grid md:grid-cols-3 gap-6">
        {QUOTES.map((q, i) => (
          <figure
            key={q.name}
            className="relative rounded-3xl card-depth p-7 animate-fade-up hover-lift"
            style={{ animationDelay: `${i * 100}ms` }}
          >
            <span
              className="absolute top-5 right-5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white"
              style={{ background: q.tint }}
            >
              {q.exam}
            </span>
            <blockquote className="text-foreground leading-relaxed text-[15px]">"{q.quote}"</blockquote>
            <div
              className="mt-5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
              style={{ background: `${q.tint}14`, color: q.tint }}
            >
              <span className="size-1.5 rounded-full" style={{ background: q.tint }} />
              {q.metric}
            </div>
            <figcaption className="mt-5 flex items-center gap-3 pt-5 border-t border-border">
              <div
                className="size-10 rounded-full grid place-items-center text-white font-bold ring-2 ring-white"
                style={{ background: `linear-gradient(135deg, ${q.tint}, oklch(0.55 0.22 300))` }}
              >
                {q.name[0]}
              </div>
              <div>
                <div className="text-sm font-semibold text-foreground">{q.name}</div>
                <div className="text-xs text-muted-foreground">{q.role}</div>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
