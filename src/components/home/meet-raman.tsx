import { Link } from "@tanstack/react-router";
import { ArrowRight, MessageSquare, Sparkles, Calendar, Compass } from "lucide-react";

export function MeetRaman() {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24">
      <div className="rounded-[2rem] bg-gradient-to-br from-[oklch(0.97_0.03_270)] via-white to-[oklch(0.96_0.05_300)] border border-border shadow-soft p-8 lg:p-14">
        <div className="grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <div className="inline-block text-xs font-bold uppercase tracking-widest text-[oklch(0.48_0.20_268)]">Meet Raman</div>
            <h2 className="mt-3 font-heading text-4xl sm:text-5xl font-bold tracking-tight">Your always-there study companion.</h2>
            <p className="mt-4 text-lg text-muted-foreground leading-relaxed">
              Ask a doubt. Plan your week. Get gentle nudges on tough days. Raman is the calm voice that grows with you through every stage of learning.
            </p>
            <div className="mt-6 grid sm:grid-cols-2 gap-3">
              {[
                { icon: MessageSquare, label: "Ask Raman anything, anytime" },
                { icon: Compass, label: "Study Planner tuned to your exam" },
                { icon: Sparkles, label: "Raman Mentor — deeper coaching" },
                { icon: Calendar, label: "Daily missions that build streaks" },
              ].map((f) => (
                <div key={f.label} className="flex items-start gap-3 rounded-2xl bg-white/70 border border-border p-3">
                  <div className="size-8 rounded-xl grid place-items-center bg-[oklch(0.48_0.20_268)] text-white"><f.icon className="size-4" /></div>
                  <div className="text-sm text-foreground pt-1">{f.label}</div>
                </div>
              ))}
            </div>
            <div className="mt-8">
              <Link to="/raman" className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold shadow-brand hover:brightness-110 transition">
                Meet Raman <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
          <div className="rounded-3xl bg-white border border-border shadow-soft p-6">
            <div className="space-y-3">
              <div className="max-w-[75%] rounded-2xl rounded-tl-sm bg-[oklch(0.96_0.03_270)] p-3 text-sm">How do I revise organic chemistry in 2 weeks?</div>
              <div className="max-w-[85%] ml-auto rounded-2xl rounded-tr-sm bg-[oklch(0.48_0.20_268)] p-3 text-sm text-white">Let's split it into 4 blocks. Start with named reactions today — I'll queue flashcards after.</div>
              <div className="max-w-[55%] rounded-2xl rounded-tl-sm bg-[oklch(0.96_0.03_270)] p-3 text-sm">Okay, plan me the week.</div>
              <div className="max-w-[70%] ml-auto rounded-2xl rounded-tr-sm bg-[oklch(0.48_0.20_268)] p-3 text-xs text-white/90">Planning your week…</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
