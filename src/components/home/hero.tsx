import { Link } from "@tanstack/react-router";
import { ArrowRight, PlayCircle } from "lucide-react";
import { LazyHeroCanvas } from "@/components/three/lazy-canvas";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* soft ambient gradient */}
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_20%_10%,oklch(0.95_0.05_235/0.9),transparent_60%),radial-gradient(50%_50%_at_90%_20%,oklch(0.92_0.09_300/0.55),transparent_60%),radial-gradient(60%_60%_at_50%_100%,oklch(0.96_0.03_270/0.6),transparent_65%)]" />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-black/5 to-transparent" />
      </div>

      <div className="max-w-7xl mx-auto px-6 lg:px-10 pt-16 lg:pt-28 pb-20 lg:pb-32">
        <div className="grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] gap-12 lg:gap-16 items-center">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/70 backdrop-blur border border-white/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[oklch(0.48_0.20_268)] shadow-soft">
              <span className="size-1.5 rounded-full bg-[oklch(0.55_0.22_300)] animate-pulse" /> A new home for learning
            </div>
            <h1 className="mt-6 font-heading text-[clamp(2.75rem,6vw,4.75rem)] font-bold tracking-[-0.03em] text-foreground leading-[1.02]">
              A calmer way
              <br />
              to study,
              <br />
              <span className="bg-gradient-to-br from-[oklch(0.55_0.19_240)] via-[oklch(0.48_0.20_268)] to-[oklch(0.55_0.22_300)] bg-clip-text text-transparent">
                built for you.
              </span>
            </h1>
            <p className="mt-7 text-lg text-muted-foreground max-w-md leading-relaxed">
              One quiet workspace to read, understand, practice and revise every chapter — with Raman by your side.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link
                to="/auth"
                className="group inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold shadow-brand hover:brightness-110 hover:-translate-y-0.5 transition"
              >
                Start learning free
                <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
              </Link>
              <a
                href="#product-demo"
                className="inline-flex items-center gap-2 h-12 px-5 rounded-full bg-white/80 backdrop-blur border border-border text-sm font-semibold text-foreground hover:bg-white transition"
              >
                <PlayCircle className="size-5 text-[oklch(0.55_0.19_240)]" /> Watch 60-second walkthrough
              </a>
            </div>
            <div className="mt-10 flex items-center gap-4 text-xs text-muted-foreground">
              <div className="flex -space-x-2" aria-hidden>
                {["#7c3aed", "#38bdf8", "#4f46e5", "#a78bfa"].map((c) => (
                  <div key={c} className="size-7 rounded-full border-2 border-white shadow-sm" style={{ background: c }} />
                ))}
              </div>
              <span>Loved by students across 100+ campuses.</span>
            </div>
          </div>

          {/* Right: 3D workspace (falls back to static illustration) */}
          <div className="relative h-[440px] sm:h-[520px] lg:h-[600px]">
            <div className="absolute inset-0 rounded-[2.25rem] bg-gradient-to-br from-white/70 via-white/40 to-white/10 backdrop-blur border border-white/70 shadow-[0_30px_80px_-40px_oklch(0.48_0.20_268/0.35)] overflow-hidden">
              <LazyHeroCanvas fallback={<HeroFallback />} />
            </div>

            {/* Floating premium widgets */}
            <div className="hidden md:flex absolute -left-4 top-16 items-center gap-3 rounded-2xl bg-white/90 backdrop-blur border border-white/80 shadow-soft pl-3 pr-4 py-3 animate-fade-up">
              <div className="relative size-10 grid place-items-center">
                <svg viewBox="0 0 36 36" className="size-10 -rotate-90">
                  <circle cx="18" cy="18" r="15" stroke="oklch(0.94 0.02 270)" strokeWidth="3" fill="none" />
                  <circle cx="18" cy="18" r="15" stroke="oklch(0.48 0.20 268)" strokeWidth="3" fill="none" strokeDasharray={`${78 * 0.942} 100`} strokeLinecap="round" />
                </svg>
                <div className="absolute inset-0 grid place-items-center text-[10px] font-bold text-foreground">78%</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">This week</div>
                <div className="text-sm font-semibold text-foreground">On track</div>
              </div>
            </div>
            <div className="hidden md:block absolute -right-3 bottom-14 rounded-2xl bg-white/90 backdrop-blur border border-white/80 shadow-soft px-4 py-3 max-w-[240px] animate-fade-up">
              <div className="flex items-start gap-2.5">
                <div className="size-8 shrink-0 rounded-xl bg-gradient-to-br from-[oklch(0.65_0.14_240)] to-[oklch(0.55_0.22_300)] grid place-items-center text-white text-xs font-bold">R</div>
                <div className="min-w-0">
                  <div className="text-xs text-muted-foreground">Raman</div>
                  <div className="text-sm text-foreground leading-snug">Great streak — let's try 5 more of these tomorrow.</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function HeroFallback() {
  return (
    <div className="w-full h-full grid place-items-center p-8">
      <svg viewBox="0 0 400 400" className="w-full max-w-md">
        <defs>
          <linearGradient id="hg1" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#38bdf8" />
            <stop offset="1" stopColor="#7c3aed" />
          </linearGradient>
        </defs>
        <rect x="90" y="140" width="220" height="140" rx="14" fill="#0f172a" />
        <rect x="100" y="150" width="200" height="115" rx="8" fill="url(#hg1)" opacity=".85" />
        <rect x="70" y="280" width="260" height="14" rx="4" fill="#e2e8f0" />
        <g opacity=".95">
          <rect x="40" y="60" width="90" height="24" rx="6" fill="#38bdf8" />
          <rect x="270" y="80" width="90" height="24" rx="6" fill="#7c3aed" />
          <rect x="240" y="240" width="120" height="70" rx="10" fill="#ffffff" stroke="#e2e8f0" />
          <text x="300" y="280" textAnchor="middle" fontSize="18" fontWeight="700" fill="#1e3a8a">Q?</text>
        </g>
        <circle cx="60" cy="200" r="10" fill="#7c3aed" />
        <circle cx="80" cy="230" r="6" fill="#38bdf8" />
        <circle cx="45" cy="240" r="7" fill="#a78bfa" />
      </svg>
    </div>
  );
}
