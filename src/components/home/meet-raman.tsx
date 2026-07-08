import { Link } from "@tanstack/react-router";
import { ArrowRight, MessageSquare, Compass, Calendar, HeartHandshake } from "lucide-react";

export function MeetRaman() {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-20 lg:py-28">
      <div className="rounded-[2.25rem] bg-gradient-to-br from-[oklch(0.97_0.03_270)] via-white to-[oklch(0.96_0.05_300)] border border-white/70 shadow-[0_30px_80px_-40px_oklch(0.48_0.20_268/0.35)] p-8 lg:p-16">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[oklch(0.48_0.20_268)]">
              <span className="live-dot" /> Meet Raman
            </div>
            <h2 className="mt-4 font-heading text-4xl sm:text-5xl font-bold tracking-tight leading-[1.05]">
              You'll never study
              <br />
              alone again.
            </h2>
            <p className="mt-5 text-lg text-muted-foreground leading-relaxed max-w-lg">
              Raman remembers where you got stuck last week, what you almost got right on Tuesday's mock, and which chapter is quietly slipping. Ask anything — Raman is patient, honest, and always here.
            </p>
            <div className="mt-8 grid sm:grid-cols-2 gap-3">
              {[
                { icon: MessageSquare, title: "Doubts, answered instantly", copy: "No queue. No judgment. Any subject, any time." },
                { icon: Compass, title: "A plan that flexes with life", copy: "When a day gets away, Raman quietly rearranges the week." },
                { icon: HeartHandshake, title: "There on hard days too", copy: "A gentle nudge when motivation dips — never a lecture." },
                { icon: Calendar, title: "Streaks worth keeping", copy: "Tiny daily wins that compound into rank." },
              ].map((f) => (
                <div key={f.title} className="rounded-2xl bg-white/80 border border-white/80 backdrop-blur p-4 hover-lift">
                  <div className="size-9 rounded-xl grid place-items-center bg-gradient-to-br from-[oklch(0.65_0.14_240)] to-[oklch(0.55_0.22_300)] text-white">
                    <f.icon className="size-4" />
                  </div>
                  <div className="mt-3 font-semibold text-sm text-foreground">{f.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{f.copy}</div>
                </div>
              ))}
            </div>
            <div className="mt-9">
              <Link to="/raman" className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold shadow-brand hover:brightness-110 hover:-translate-y-0.5 transition">
                Say hi to Raman <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>

          {/* Conversation card */}
          <div className="relative">
            <div className="rounded-3xl bg-white border border-border shadow-soft p-6 hover-lift">
              <div className="flex items-center gap-3 pb-4 border-b border-border">
                <div className="size-10 rounded-full bg-gradient-to-br from-[oklch(0.65_0.14_240)] to-[oklch(0.55_0.22_300)] grid place-items-center text-white font-bold">R</div>
                <div>
                  <div className="text-sm font-semibold text-foreground">Raman</div>
                  <div className="text-[11px] text-muted-foreground inline-flex items-center gap-1.5">
                    <span className="live-dot" /> Here for you · UPSC · GS Paper II
                  </div>
                </div>
              </div>
              <div className="mt-5 space-y-3">
                <div className="max-w-[80%] rounded-2xl rounded-tl-sm bg-[oklch(0.97_0.02_270)] p-3 text-sm text-foreground leading-relaxed">
                  I keep confusing Fundamental Rights and DPSPs. Help?
                </div>
                <div className="max-w-[88%] ml-auto rounded-2xl rounded-tr-sm bg-gradient-to-br from-[oklch(0.55_0.19_240)] to-[oklch(0.48_0.20_268)] p-3 text-sm text-white leading-relaxed">
                  Totally normal — you got 6/10 on this last Tuesday. Let's build one clean side-by-side and then a 5-Q micro-quiz. Sound good?
                </div>
                <div className="max-w-[60%] rounded-2xl rounded-tl-sm bg-[oklch(0.97_0.02_270)] p-3 text-sm text-foreground">
                  Yes. Plan revision too?
                </div>
                <div className="max-w-[74%] ml-auto rounded-2xl rounded-tr-sm bg-gradient-to-br from-[oklch(0.55_0.19_240)] to-[oklch(0.48_0.20_268)] p-3 text-sm text-white/95 inline-flex items-center gap-2">
                  <span className="typing-dots text-white"><span /><span /><span /></span>
                  <span className="text-xs">Raman is planning your week…</span>
                </div>
              </div>
              {/* Suggested chips */}
              <div className="mt-4 flex flex-wrap gap-2 pt-4 border-t border-border">
                {["Quiz me now", "Make flashcards", "Show weak spots"].map((s) => (
                  <button key={s} className="text-[11px] font-semibold rounded-full border border-border bg-white px-3 py-1.5 text-foreground hover:bg-[oklch(0.97_0.02_270)] hover-lift">
                    {s}
                  </button>
                ))}
              </div>
            </div>
            {/* Floating chip */}
            <div className="hidden md:flex absolute -bottom-4 -left-4 items-center gap-2 rounded-2xl bg-white border border-border shadow-soft px-3 py-2">
              <span className="live-dot" />
              <div className="text-xs font-semibold text-foreground">Available 24 / 7</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
