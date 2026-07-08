const SCHOOLS = ["IIT aspirants", "NEET rankers", "UPSC serious prep", "CUET toppers", "State board students", "CA Foundation"];

export function TrustedBy() {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-10">
      <div className="text-center text-xs font-bold uppercase tracking-widest text-muted-foreground">Trusted by students preparing for</div>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {SCHOOLS.map((s) => (
          <span key={s} className="rounded-full border border-border bg-white/70 backdrop-blur px-4 py-2 text-sm text-foreground shadow-soft">{s}</span>
        ))}
      </div>
    </section>
  );
}
