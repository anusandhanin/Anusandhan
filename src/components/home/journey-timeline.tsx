import { Upload, BookOpen, Sparkles, PenLine, Target, Repeat, Trophy } from "lucide-react";

const STEPS = [
  { icon: Upload, label: "Upload Chapter", color: "oklch(0.65 0.14 240)" },
  { icon: BookOpen, label: "Learn", color: "oklch(0.62 0.16 245)" },
  { icon: Sparkles, label: "Understand", color: "oklch(0.55 0.19 260)" },
  { icon: PenLine, label: "Practice", color: "oklch(0.52 0.20 275)" },
  { icon: Target, label: "Master", color: "oklch(0.52 0.22 290)" },
  { icon: Repeat, label: "Revise", color: "oklch(0.55 0.22 300)" },
  { icon: Trophy, label: "Exam Ready", color: "oklch(0.60 0.22 320)" },
];

export function JourneyTimeline() {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24">
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-block text-xs font-bold uppercase tracking-widest text-muted-foreground">The student journey</div>
        <h2 className="mt-3 font-heading text-4xl sm:text-5xl font-bold tracking-tight text-foreground">
          From first read to exam ready.
        </h2>
      </div>

      <div className="mt-14 relative">
        {/* connecting rail */}
        <div aria-hidden className="hidden md:block absolute left-0 right-0 top-8 h-px bg-gradient-to-r from-transparent via-border to-transparent" />
        <ol className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-4">
          {STEPS.map((s, i) => (
            <li key={s.label} className="relative flex flex-col items-center text-center animate-fade-up" style={{ animationDelay: `${i * 80}ms` }}>
              <div
                className="size-16 rounded-2xl grid place-items-center bg-white border border-border shadow-soft"
                style={{ boxShadow: `0 10px 30px -12px ${s.color}` }}
              >
                <s.icon className="size-6" style={{ color: s.color }} />
              </div>
              <div className="mt-3 text-sm font-semibold text-foreground">{s.label}</div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground mt-0.5">Step {i + 1}</div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
