import { BookOpen, Flame, PenLine, Sparkles, Target, TrendingUp, Clock, ArrowRight, Play } from "lucide-react";
import { Link } from "@tanstack/react-router";

export function ClassroomPreview() {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-20 lg:py-28">
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-block text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Classroom</div>
        <h2 className="mt-3 font-heading text-4xl sm:text-5xl font-bold tracking-tight">The workspace you'll actually open every day.</h2>
        <p className="mt-4 text-lg text-muted-foreground">A quiet dashboard that greets you, guides you, and grows with you.</p>
      </div>

      {/* Dashboard mock */}
      <div className="mt-14 relative" aria-hidden>
        <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-gradient-to-br from-[oklch(0.96_0.04_235)] via-white to-[oklch(0.96_0.05_300)] blur-xl opacity-70" />
        <div className="rounded-[2rem] bg-white/90 backdrop-blur border border-white/80 shadow-[0_30px_80px_-40px_oklch(0.48_0.20_268/0.35)] p-6 lg:p-8">
          {/* Header row */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs text-muted-foreground">Wednesday, July 8</div>
              <div className="mt-0.5 font-heading text-2xl font-bold">Good evening, Ananya</div>
            </div>
            <div className="hidden sm:flex items-center gap-2 rounded-2xl border border-border bg-white px-3 py-2 shadow-soft hover-lift">
              <Flame className="size-4 text-[oklch(0.68_0.20_45)] animate-bounce-subtle" />
              <div className="text-sm font-semibold text-foreground">6-day streak</div>
              <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-[oklch(0.96_0.06_45)] px-1.5 py-0.5 text-[10px] font-bold text-[oklch(0.55_0.19_45)]">+2 today</span>
            </div>
          </div>




          <div className="mt-6 grid lg:grid-cols-3 gap-5">
            {/* Continue Learning — large card */}
            <div className="lg:col-span-2 rounded-2xl border border-border bg-gradient-to-br from-[oklch(0.98_0.02_235)] to-white p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Continue Learning</div>
                  <div className="mt-2 font-heading text-xl font-bold">Thermodynamics — Second Law</div>
                  <div className="text-sm text-muted-foreground">Physics · Chapter 3 of 12</div>
                </div>
                <button className="size-11 rounded-full bg-[oklch(0.48_0.20_268)] text-white grid place-items-center shadow-brand hover:brightness-110 transition">
                  <Play className="size-4 translate-x-[1px]" />
                </button>
              </div>
              <div className="progress-live mt-5 h-2 rounded-full bg-muted">
                <div className="h-full w-[62%] rounded-full bg-gradient-to-r from-[oklch(0.55_0.19_240)] to-[oklch(0.55_0.22_300)]" />
              </div>

              <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>62% read</span>
                <span className="inline-flex items-center gap-1"><Clock className="size-3" /> 12 min to finish</span>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {["Notes", "Mind Map", "Flashcards"].map((t) => (
                  <span key={t} className="rounded-full bg-white border border-border px-3 py-1 text-xs font-medium text-foreground">{t}</span>
                ))}
              </div>
            </div>

            {/* Today's Mission */}
            <div className="rounded-2xl border border-border bg-white p-6">
              <div className="flex items-center justify-between">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Today's Mission</div>
                <span className="text-[10px] font-semibold text-[oklch(0.48_0.20_268)]">2 / 3</span>
              </div>
              <ul className="mt-3 space-y-2.5">
                {[
                  { label: "Read Chapter 3", done: true, icon: BookOpen },
                  { label: "Practice 20 questions", done: true, icon: PenLine },
                  { label: "Revise 10 flashcards", done: false, icon: Sparkles },
                ].map((m) => (
                  <li key={m.label} className="flex items-center gap-3 text-sm">
                    <span className={`size-6 rounded-full grid place-items-center border ${m.done ? "bg-[oklch(0.55_0.19_240)] border-[oklch(0.55_0.19_240)] text-white" : "border-border text-muted-foreground"}`}>
                      {m.done ? "✓" : <m.icon className="size-3" />}
                    </span>
                    <span className={m.done ? "line-through text-muted-foreground" : "text-foreground font-medium"}>{m.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Weekly Progress */}
            <div className="rounded-2xl border border-border bg-white p-6">
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Weekly Progress</div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-heading text-3xl font-bold">14h 20m</span>
                <span className="text-xs text-[oklch(0.55_0.19_170)] font-semibold inline-flex items-center gap-0.5"><TrendingUp className="size-3" /> +18%</span>
              </div>
              <div className="mt-4 flex items-end gap-1.5 h-16">
                {[40, 65, 32, 78, 55, 88, 70].map((h, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t-md bg-gradient-to-t from-[oklch(0.55_0.19_240)] to-[oklch(0.55_0.22_300)] opacity-90 bar-grow"
                    style={{ height: `${h}%`, animationDelay: `${i * 80}ms` }}
                  />
                ))}
              </div>

              <div className="mt-1.5 flex justify-between text-[10px] text-muted-foreground">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}
              </div>
            </div>

            {/* Recommended */}
            <div className="lg:col-span-2 rounded-2xl border border-border bg-white p-6">
              <div className="flex items-center justify-between">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Recommended for you</div>
                <Link to="/classroom" className="text-xs font-semibold text-[oklch(0.48_0.20_268)] inline-flex items-center gap-1">See all <ArrowRight className="size-3" /></Link>
              </div>
              <div className="mt-4 grid sm:grid-cols-3 gap-3">
                {[
                  { title: "Kinematics — quick revision", meta: "8 min · Mind Map", color: "oklch(0.55 0.19 240)" },
                  { title: "Organic named reactions", meta: "20 cards · Flashcards", color: "oklch(0.48 0.20 268)" },
                  { title: "Mock: JEE Physics", meta: "30 Qs · 45 min", color: "oklch(0.55 0.22 290)" },
                ].map((r) => (
                  <div key={r.title} className="rounded-xl border border-border p-4 hover:shadow-soft hover:-translate-y-0.5 transition">
                    <div className="size-8 rounded-lg grid place-items-center text-white text-xs font-bold" style={{ background: r.color }}>
                      <Target className="size-4" />
                    </div>
                    <div className="mt-3 font-semibold text-sm text-foreground leading-snug">{r.title}</div>
                    <div className="text-xs text-muted-foreground mt-1">{r.meta}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-10 text-center">
        <Link to="/classroom" className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold shadow-brand hover:brightness-110 hover:-translate-y-0.5 transition">
          Enter your Classroom <ArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}
