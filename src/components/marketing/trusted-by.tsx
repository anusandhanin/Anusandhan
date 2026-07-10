import { Reveal } from "@/lib/motion";
  "IIT Kanpur",
  "BITS Pilani",
  "DPS RK Puram",
  "NIT Trichy",
  "St. Stephen's",
  "Kendriya Vidyalaya",
  "FIITJEE",
  "Aakash",
];

export function MarketingTrustedBy() {
  return (
    <section className="mk-section" style={{ background: "var(--warm-bg)" }}>
      <div className="mk-container">
        <div className="text-center">
          <span className="mk-eyebrow"><span className="size-2 rounded-full" style={{ background: "var(--a-indigo)" }} />Trusted across campuses</span>
          <p className="mt-4 text-[color:var(--warm-ink)]/70 max-w-xl mx-auto">
            Students from over <b className="text-[color:var(--warm-ink)]">1,200 schools & colleges</b> already learn on Anusandhan.
          </p>
        </div>
        <div className="mt-10 relative overflow-hidden">
          <div className="flex gap-10 sm:gap-14 items-center justify-center flex-wrap">
            {LOGOS.map((l) => (
              <div key={l} className="font-heading text-[color:var(--warm-ink)]/50 text-[15px] sm:text-[17px] font-bold tracking-tight hover:text-[color:var(--warm-ink)] transition">
                {l}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
