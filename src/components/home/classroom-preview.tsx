import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Sparkles, PenLine, Target, Repeat, Library } from "lucide-react";

const STAGES = [
  { icon: BookOpen, label: "Learn", copy: "Turn any chapter into beautiful study notes.", accent: "oklch(0.55 0.19 240)" },
  { icon: Sparkles, label: "Understand", copy: "Learn with Raman — until every idea clicks.", accent: "oklch(0.48 0.20 268)" },
  { icon: PenLine, label: "Practice", copy: "Practice until you're confident.", accent: "oklch(0.55 0.20 275)" },
  { icon: Target, label: "Master", copy: "Simulate exam day. See where you stand.", accent: "oklch(0.55 0.22 290)" },
  { icon: Repeat, label: "Revise", copy: "Spaced revision that keeps chapters fresh.", accent: "oklch(0.55 0.22 300)" },
  { icon: Library, label: "Resources", copy: "Your library, bookmarks and notes — always ready.", accent: "oklch(0.60 0.22 320)" },
];

export function ClassroomPreview() {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24">
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-block text-xs font-bold uppercase tracking-widest text-muted-foreground">Classroom</div>
        <h2 className="mt-3 font-heading text-4xl sm:text-5xl font-bold tracking-tight">A living workspace, not a toolbar.</h2>
        <p className="mt-4 text-lg text-muted-foreground">Every stage of your study day, in one calm place.</p>
      </div>
      <div className="mt-12 grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {STAGES.map((s) => (
          <div key={s.label} className="rounded-3xl bg-white border border-border shadow-soft p-6 hover:shadow-brand hover:-translate-y-0.5 transition">
            <div className="size-11 rounded-2xl grid place-items-center text-white" style={{ background: s.accent }}>
              <s.icon className="size-5" />
            </div>
            <div className="mt-4 font-heading text-xl font-bold">{s.label}</div>
            <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{s.copy}</p>
          </div>
        ))}
      </div>
      <div className="mt-10 text-center">
        <Link to="/classroom" className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold shadow-brand hover:brightness-110 transition">
          Enter Classroom <ArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}
