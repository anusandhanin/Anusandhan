import { Link } from "@tanstack/react-router";
import { ArrowRight, PlayCircle, Sparkles } from "lucide-react";
import { LazyHeroCanvas } from "@/components/three/lazy-canvas";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* soft ambient gradient */}
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_20%_10%,oklch(0.95_0.05_235/0.9),transparent_60%),radial-gradient(50%_50%_at_90%_20%,oklch(0.92_0.09_300/0.55),transparent_60%),radial-gradient(60%_60%_at_50%_100%,oklch(0.96_0.03_270/0.6),transparent_65%)]" />
      </div>

      <div className="max-w-7xl mx-auto px-6 lg:px-10 pt-12 lg:pt-20 pb-16 lg:pb-24">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-10 lg:gap-14 items-center">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/70 backdrop-blur border border-white/60 px-3 py-1 text-xs font-semibold text-[oklch(0.48_0.20_268)] shadow-soft">
              <Sparkles className="size-3.5" /> A new way to study
            </div>
            <h1 className="mt-5 font-heading text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-foreground leading-[1.02]">
              Learn Better.
              <br />
              <span className="bg-gradient-to-br from-[oklch(0.55_0.19_240)] via-[oklch(0.48_0.20_268)] to-[oklch(0.55_0.22_300)] bg-clip-text text-transparent">
                Score Higher.
              </span>
            </h1>
            <p className="mt-6 text-lg text-muted-foreground max-w-lg leading-relaxed">
              Everything you need to study — from understanding concepts to mastering exams — in one beautiful learning platform.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/auth"
                className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold shadow-brand hover:brightness-110 transition"
              >
                Start Learning Free <ArrowRight className="size-4" />
              </Link>
              <a
                href="#product-demo"
                className="inline-flex items-center gap-2 h-12 px-5 rounded-full bg-white/80 backdrop-blur border border-border text-sm font-semibold text-foreground hover:bg-white transition"
              >
                <PlayCircle className="size-5 text-[oklch(0.55_0.19_240)]" /> Watch 60 second demo
              </a>
            </div>
            <div className="mt-8 flex items-center gap-6 text-xs text-muted-foreground">
              <div className="flex -space-x-2">
                {["#7c3aed", "#38bdf8", "#4f46e5", "#a78bfa"].map((c) => (
                  <div key={c} className="size-7 rounded-full border-2 border-white" style={{ background: c }} />
                ))}
              </div>
              <span>Trusted by learners across 100+ campuses.</span>
            </div>
          </div>

          {/* Right: 3D workspace (falls back to static illustration) */}
          <div className="relative h-[420px] sm:h-[500px] lg:h-[560px]">
            <div className="absolute inset-0 rounded-[2rem] bg-gradient-to-br from-white/60 via-white/40 to-white/20 backdrop-blur border border-white/60 shadow-soft overflow-hidden">
              <LazyHeroCanvas fallback={<HeroFallback />} />
            </div>

            {/* Floating premium widgets */}
            <div className="hidden md:block absolute -left-4 top-14 rounded-2xl bg-white/85 backdrop-blur border border-white/70 shadow-soft px-4 py-3 animate-fade-up">
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Progress</div>
              <div className="mt-1 text-2xl font-heading font-bold text-foreground">78%</div>
              <div className="mt-1 h-1.5 w-32 rounded-full bg-muted overflow-hidden">
                <div className="h-full w-[78%] bg-gradient-to-r from-[oklch(0.65_0.14_240)] to-[oklch(0.55_0.22_300)]" />
              </div>
            </div>
            <div className="hidden md:block absolute -right-3 bottom-10 rounded-2xl bg-white/85 backdrop-blur border border-white/70 shadow-soft px-4 py-3 animate-fade-up">
              <div className="flex items-center gap-2">
                <div className="size-8 rounded-xl bg-[oklch(0.96_0.03_270)] grid place-items-center">
                  <Sparkles className="size-4 text-[oklch(0.48_0.20_268)]" />
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Raman just said</div>
                  <div className="text-sm font-semibold text-foreground">"Try 5 more of these."</div>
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
