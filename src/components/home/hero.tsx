import { Link } from "@tanstack/react-router";
import { ArrowRight, PlayCircle, BarChart3, Sparkles, Zap, Layers } from "lucide-react";

/**
 * Kinetic Glass Hero — real product UI at the center,
 * with live-feel micro-interactions (shimmer, typing, pulse, bar-grow).
 */
export function Hero() {
  return (
    <section className="relative band-dark-veil overflow-hidden">
      <div className="aurora-blobs" aria-hidden />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" aria-hidden />

      <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-10 pt-24 lg:pt-32 pb-16 lg:pb-24">
        {/* Headline */}
        <div className="max-w-4xl mx-auto text-center mb-14 lg:mb-20">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/5 hairline px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a5b4fc] mb-6 animate-fade-up">
            <span className="live-dot" />
            Live for UPSC · JEE · NEET · CUET
          </div>
          <h1
            className="font-heading text-[clamp(2.75rem,7vw,5.75rem)] font-bold tracking-[-0.03em] text-white leading-[1.02] animate-fade-up"
            style={{ animationDelay: "80ms" }}
          >
            Study once.
            <br />
            <span className="aurora-text">Remember for life.</span>
          </h1>
          <p
            className="mt-6 text-lg lg:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed animate-fade-up"
            style={{ animationDelay: "160ms" }}
          >
            The learning workspace where every chapter you open becomes notes, flashcards, mocks and mastery — with Raman quietly turning your hours into ranks.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3 animate-fade-up" style={{ animationDelay: "240ms" }}>
            <Link
              to="/auth"
              className="group inline-flex items-center gap-2 h-12 px-6 rounded-full bg-white text-[#0f172a] text-sm font-bold shadow-[0_20px_50px_-15px_rgba(96,165,250,0.55)] hover:-translate-y-0.5 transition-all"
            >
              Start free — takes 30 seconds
              <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </Link>
            <a
              href="#product-showcase"
              className="inline-flex items-center gap-2 h-12 px-5 rounded-full bg-white/5 hairline text-sm font-semibold text-white hover:bg-white/10 transition"
            >
              <PlayCircle className="size-5 text-[#60a5fa]" /> See it in motion
            </a>
          </div>
        </div>

        {/* Kinetic product showcase */}
        <div
          id="product-showcase"
          className="relative w-full max-w-6xl mx-auto min-h-[520px] lg:min-h-[600px] animate-fade-up"
          style={{ animationDelay: "320ms" }}
        >
          <div aria-hidden className="absolute inset-x-16 top-6 bottom-10 rounded-[2rem] bg-gradient-to-b from-[#60a5fa]/25 to-[#a78bfa]/15 blur-3xl ambient-glow" />

          {/* Classroom dashboard mock */}
          <div className="relative mx-auto w-full lg:w-[86%] rounded-2xl glass-panel overflow-hidden transition-all duration-700 hover:-translate-y-1">
            <div className="h-11 border-b border-white/5 bg-white/[0.03] flex items-center px-4 gap-2">
              <div className="flex gap-1.5">
                <span className="size-2.5 rounded-full bg-red-500/50" />
                <span className="size-2.5 rounded-full bg-amber-500/50" />
                <span className="size-2.5 rounded-full bg-emerald-500/50" />
              </div>
              <div className="mx-auto text-[10px] text-slate-500 font-mono tracking-widest uppercase">
                Classroom · Physics · Thermodynamics
              </div>
              <div className="text-[10px] text-slate-500 inline-flex items-center gap-1.5">
                <span className="live-dot" /> Live
              </div>
            </div>

            <div className="p-6 lg:p-8 grid grid-cols-12 gap-5">
              {/* Left */}
              <div className="col-span-12 lg:col-span-8 space-y-5">
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold mb-1">Continue Learning</div>
                  <div className="text-sm font-bold text-white mb-3">Second Law of Thermodynamics · Physics</div>
                  <div className="relative h-40 lg:h-48 w-full rounded-xl bg-gradient-to-br from-slate-800/80 to-slate-900/80 hairline overflow-hidden">
                    <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_30%_40%,rgba(96,165,250,0.15),transparent_70%)]" />
                    <div className="absolute inset-0 grid place-items-center">
                      <button className="size-14 rounded-full bg-white/10 backdrop-blur hairline grid place-items-center hover:bg-white/20 transition">
                        <svg className="size-5 fill-white ml-0.5" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                      </button>
                    </div>
                    <div className="absolute bottom-3 left-3 right-3 flex items-center gap-3">
                      <div className="progress-live h-1 flex-1 bg-white/10 rounded-full">
                        <div className="w-1/3 h-full bg-[#60a5fa] rounded-full" />
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono tabular-nums">12:45 / 45:00</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <StatCell label="Accuracy" value="84%" tone="blue" />
                  <StatCell label="Streak" value="12 days" tone="amber" />
                  <StatCell label="Mastery" value="18/24" tone="violet" />
                </div>
              </div>

              {/* Right */}
              <div className="col-span-12 lg:col-span-4 space-y-4">
                <div className="rounded-xl bg-white/[0.03] hairline p-4">
                  <div className="text-xs font-bold text-white mb-3">Today's Mission</div>
                  <MissionRow color="#60a5fa" title="JEE Mock 04" meta="Starts in 2h 15m" />
                  <MissionRow color="#a78bfa" title="Physics Unit Test" meta="Tomorrow · 9:00 AM" />
                  <MissionRow color="#34d399" title="Revise: Capacitors" meta="8 flashcards" />
                </div>
                <div className="rounded-xl bg-[#60a5fa]/10 border border-[#60a5fa]/20 p-3.5 text-[11px] text-blue-200 leading-relaxed">
                  <span className="font-semibold text-white">Raman:</span> Focus on Capacitors in parallel before Chapter 4.
                </div>
              </div>
            </div>
          </div>

          {/* Overlay: Percentile trend */}
          <div className="hidden lg:block absolute right-[-70px] bottom-4 w-60 rounded-2xl glass-panel p-5 float-slow">
            <div className="flex items-center justify-between mb-3">
              <div className="p-1.5 rounded-lg bg-[#60a5fa]/20">
                <BarChart3 className="size-4 text-[#60a5fa]" />
              </div>
              <span className="text-[10px] font-bold text-slate-500 tracking-widest uppercase">Percentile</span>
            </div>
            <div className="flex items-end gap-1 h-16 mb-3">
              {[40, 60, 55, 78, 92, 99].map((h, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t bg-gradient-to-t from-[#60a5fa]/30 to-[#60a5fa] bar-grow"
                  style={{ height: `${h}%`, animationDelay: `${i * 90}ms` }}
                />
              ))}
            </div>
            <div className="flex justify-between text-xs pt-3 border-t border-white/5">
              <span className="text-slate-400">This week</span>
              <span className="font-bold text-white">Top 2%</span>
            </div>
          </div>

          {/* Overlay: Raman chat */}
          <div className="hidden lg:block absolute left-[-90px] top-40 w-60 rounded-2xl glass-panel p-4 float-slow" style={{ animationDelay: "-3s" }}>
            <div className="flex items-center gap-2.5 mb-3">
              <div className="size-8 rounded-full bg-gradient-to-tr from-[#60a5fa] to-[#a78bfa] grid place-items-center text-white text-xs font-bold">R</div>
              <div className="text-sm font-bold text-white">Ask Raman</div>
              <Sparkles className="size-3.5 text-[#a78bfa] ml-auto" />
            </div>
            <div className="space-y-2">
              <div className="p-2.5 rounded-lg bg-white/5 text-[11px] text-slate-300">Explain the Carnot cycle intuitively.</div>
              <div className="p-2.5 rounded-lg bg-[#60a5fa]/10 border border-[#60a5fa]/20 text-[11px] text-blue-100 leading-relaxed">
                Think of it as an ideal heat pump — two isothermal + two adiabatic steps…
              </div>
              <div className="flex items-center gap-2 text-blue-200/80 pl-1">
                <span className="typing-dots"><span /><span /><span /></span>
                <span className="text-[10px]">Raman is thinking</span>
              </div>
            </div>
          </div>

          {/* Overlay: Flashcard flip */}
          <div className="hidden xl:flex absolute -bottom-10 left-0 w-44 h-56 flip-scene float-slow-alt">
            <div className="flip-card">
              <div className="flip-face rounded-2xl bg-white text-slate-900 shadow-2xl p-5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  <Zap className="size-3 text-[#a78bfa]" /> Flashcard
                </div>
                <div className="font-heading text-base font-bold leading-tight">
                  Heisenberg Uncertainty Principle
                </div>
                <div className="text-[10px] text-slate-500 font-mono">Δx · Δp ≥ ℏ / 2</div>
              </div>
              <div className="flip-face flip-back rounded-2xl bg-gradient-to-br from-[#0f172a] to-[#1e293b] text-white shadow-2xl p-5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#a78bfa]">
                  <Layers className="size-3" /> Answer
                </div>
                <div className="text-[11px] leading-relaxed text-slate-200">
                  You can't know a particle's position and momentum with perfect precision — one blurs as the other sharpens.
                </div>
                <div className="text-[10px] text-slate-500">Tap for example</div>
              </div>
            </div>
          </div>
        </div>

        {/* Social proof strip */}
        <div className="mt-16 lg:mt-24 flex flex-col items-center gap-3 animate-fade-up" style={{ animationDelay: "400ms" }}>
          <div className="flex -space-x-2" aria-hidden>
            {["#60a5fa", "#a78bfa", "#38bdf8", "#818cf8", "#34d399"].map((c) => (
              <div key={c} className="size-8 rounded-full border-2 border-[#0a0f1e]" style={{ background: c }} />
            ))}
          </div>
          <div className="text-xs text-slate-500">
            Trusted by <span className="text-slate-300 font-semibold">42,000+</span> students across India.
          </div>
        </div>
      </div>

      <div aria-hidden className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-white pointer-events-none" />
    </section>
  );
}

function StatCell({ label, value, tone }: { label: string; value: string; tone: "blue" | "amber" | "violet" }) {
  const toneClass =
    tone === "blue" ? "text-[#60a5fa]" : tone === "amber" ? "text-[#fbbf24]" : "text-[#a78bfa]";
  return (
    <div className="rounded-lg bg-white/[0.03] hairline p-3">
      <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">{label}</div>
      <div className={`text-lg font-bold ${toneClass}`}>{value}</div>
    </div>
  );
}

function MissionRow({ color, title, meta }: { color: string; title: string; meta: string }) {
  return (
    <div className="p-2.5 rounded-lg bg-white/[0.03] border-l-2 mb-2 last:mb-0" style={{ borderLeftColor: color }}>
      <div className="text-xs font-semibold text-white">{title}</div>
      <div className="text-[10px] text-slate-500">{meta}</div>
    </div>
  );
}
