const EXAMS = [
  { code: "UPSC", tint: "#6366f1" },
  { code: "JEE",  tint: "#0ea5e9" },
  { code: "NEET", tint: "#10b981" },
  { code: "CUET", tint: "#f59e0b" },
  { code: "SSC",  tint: "#ef4444" },
  { code: "CBSE", tint: "#8b5cf6" },
  { code: "CA",   tint: "#0284c7" },
  { code: "GATE", tint: "#db2777" },
];

export function TrustedBy() {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-14">
      <div className="text-center text-[11px] font-bold uppercase tracking-[0.22em] text-muted-foreground">
        Built for every serious exam in India
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        {EXAMS.map((e) => (
          <span
            key={e.code}
            className="group inline-flex items-center gap-2 rounded-full card-depth px-4 py-2 text-sm font-semibold text-foreground hover-lift"
          >
            <span
              className="size-1.5 rounded-full"
              style={{ background: e.tint, boxShadow: `0 0 10px ${e.tint}80` }}
              aria-hidden
            />
            {e.code}
          </span>
        ))}
      </div>
    </section>
  );
}
