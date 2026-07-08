import { Link } from "@tanstack/react-router";
import { ArrowRight, Calendar, Bell, TrendingUp, Star, Bookmark } from "lucide-react";
import { EXAMS } from "@/lib/exam-catalog";

export function ExamHubPreview() {
  const myExams = EXAMS.slice(0, 2);
  const trending = EXAMS.slice(0, 4);
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-20 lg:py-28">
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-block text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Exam Hub</div>
        <h2 className="mt-3 font-heading text-4xl sm:text-5xl font-bold tracking-tight">Every exam. One command center.</h2>
        <p className="mt-4 text-lg text-muted-foreground">Track what matters. Never miss a date. Walk in ready.</p>
      </div>

      <div className="mt-14 relative" aria-hidden>
        <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-gradient-to-tr from-[oklch(0.96_0.05_300)] via-white to-[oklch(0.96_0.04_235)] blur-xl opacity-70" />
        <div className="rounded-[2rem] bg-white/90 backdrop-blur border border-white/80 shadow-[0_30px_80px_-40px_oklch(0.48_0.20_268/0.35)] p-6 lg:p-8 grid lg:grid-cols-3 gap-5">
          {/* My Exams */}
          <div className="lg:col-span-2 rounded-2xl border border-border bg-gradient-to-br from-[oklch(0.98_0.02_270)] to-white p-6">
            <div className="flex items-center justify-between">
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">My Exams</div>
              <Bookmark className="size-4 text-muted-foreground" />
            </div>
            <div className="mt-4 grid sm:grid-cols-2 gap-3">
              {myExams.map((e, i) => (
                <div key={e.id} className="rounded-xl border border-border bg-white p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-heading text-lg font-bold">{e.name}</div>
                      <div className="text-xs text-muted-foreground">{e.fullName}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Readiness</div>
                      <div className="font-heading text-xl font-bold text-[oklch(0.48_0.20_268)]">{[72, 58][i]}%</div>
                    </div>
                  </div>
                  <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-r from-[oklch(0.55_0.19_240)] to-[oklch(0.55_0.22_300)]" style={{ width: `${[72, 58][i]}%` }} />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 text-muted-foreground"><Calendar className="size-3" /> {["12 Jan 2027", "5 May 2027"][i]}</span>
                    <span className="text-[oklch(0.48_0.20_268)] font-semibold">{["188 days", "301 days"][i]} left</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Notifications */}
          <div className="rounded-2xl border border-border bg-white p-6">
            <div className="flex items-center justify-between">
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Latest Notifications</div>
              <Bell className="size-4 text-muted-foreground" />
            </div>
            <ul className="mt-4 space-y-3">
              {[
                { tag: "UPSC", copy: "Prelims 2027 notification released", when: "2h ago" },
                { tag: "JEE", copy: "January session registration opens", when: "1d ago" },
                { tag: "NEET", copy: "Syllabus reduction announced", when: "3d ago" },
              ].map((n) => (
                <li key={n.copy} className="flex gap-3 text-sm">
                  <span className="mt-0.5 inline-flex items-center rounded-md bg-[oklch(0.96_0.04_270)] px-1.5 py-0.5 text-[10px] font-bold text-[oklch(0.48_0.20_268)]">{n.tag}</span>
                  <div className="min-w-0">
                    <div className="text-foreground leading-snug">{n.copy}</div>
                    <div className="text-[11px] text-muted-foreground">{n.when}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Trending */}
          <div className="lg:col-span-2 rounded-2xl border border-border bg-white p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <TrendingUp className="size-3.5" /> Trending this week
              </div>
              <Link to="/exam-hub" className="text-xs font-semibold text-[oklch(0.48_0.20_268)] inline-flex items-center gap-1">Explore <ArrowRight className="size-3" /></Link>
            </div>
            <div className="mt-4 grid sm:grid-cols-2 gap-3">
              {trending.map((e) => (
                <Link key={e.id} to="/exam-hub/$examId" params={{ examId: e.id }} className="rounded-xl border border-border p-4 hover:shadow-soft hover:-translate-y-0.5 transition">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-foreground">{e.name}</div>
                      <div className="text-[11px] text-muted-foreground truncate">{e.tagline}</div>
                    </div>
                    <span className="shrink-0 text-[10px] font-bold text-[oklch(0.68_0.20_45)] inline-flex items-center gap-0.5"><TrendingUp className="size-3" /> Hot</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Featured */}
          <div className="rounded-2xl border border-border bg-gradient-to-br from-[oklch(0.97_0.04_270)] to-white p-6">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Star className="size-3.5" /> Featured
            </div>
            <div className="mt-3 font-heading text-lg font-bold">UPSC CSE 2027 Playbook</div>
            <p className="mt-1 text-xs text-muted-foreground leading-relaxed">Strategy, sources, and a 40-week plan from mentors who cracked it.</p>
            <Link to="/exam-hub" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[oklch(0.48_0.20_268)]">Read the guide <ArrowRight className="size-3" /></Link>
          </div>
        </div>
      </div>

      <div className="mt-10 text-center">
        <Link to="/exam-hub" className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold shadow-brand hover:brightness-110 hover:-translate-y-0.5 transition">
          Open Exam Hub <ArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}
