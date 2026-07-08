const QUOTES = [
  { name: "Ananya S.", role: "NEET 2026 aspirant", quote: "It's like having a personal teacher who always has time for me. My weak topics are actually shrinking now." },
  { name: "Rahul V.", role: "JEE Main", quote: "Uploaded my chapter, got clean notes, a mind map and a mock test in under a minute. I stopped studying with 5 open tabs." },
  { name: "Priya M.", role: "UPSC CSE", quote: "Raman doesn't just answer — it explains, then quizzes me. That's the difference." },
];

export function Testimonials() {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24">
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-block text-xs font-bold uppercase tracking-widest text-muted-foreground">Loved by learners</div>
        <h2 className="mt-3 font-heading text-4xl sm:text-5xl font-bold tracking-tight text-foreground">Study that actually sticks.</h2>
      </div>
      <div className="mt-12 grid md:grid-cols-3 gap-6">
        {QUOTES.map((q, i) => (
          <figure key={q.name} className="rounded-3xl bg-white border border-border shadow-soft p-7 animate-fade-up" style={{ animationDelay: `${i * 100}ms` }}>
            <blockquote className="text-foreground leading-relaxed">"{q.quote}"</blockquote>
            <figcaption className="mt-6 flex items-center gap-3">
              <div className="size-10 rounded-full bg-gradient-to-br from-[oklch(0.75_0.13_240)] to-[oklch(0.55_0.22_300)] grid place-items-center text-white font-bold">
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
