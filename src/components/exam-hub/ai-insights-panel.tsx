// AI insights — derived narrative bullets from the exam catalog + readiness.
// Real inference wires in later; the layout is production-final.

import { Sparkles, TrendingUp, AlertTriangle, Target } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";
import { useStudentIntelligence } from "@/lib/student-intelligence";

export function AiInsightsPanel({ exam }: { exam: ExamInfo }) {
  const { data: si } = useStudentIntelligence();
  const readiness = Math.round(si?.performance?.exam_readiness ?? 0);
  const weakTop = si?.mastery?.weak?.[0]?.title;
  const strongTop = si?.mastery?.strong?.[0]?.title;

  const insights = [
    {
      icon: Target,
      title: "Prioritise high-weight topics",
      body: `${exam.syllabusOutline[0] ?? "Foundation chapters"} carries the most weight this cycle — spend the next 10 hours there.`,
      tone: "text-muted-foreground",
    },
    {
      icon: TrendingUp,
      title: "Projected performance",
      body: `Current readiness is ${readiness}%. Sustained daily practice for 6 weeks projects you to about ${Math.min(readiness + 22, 92)}%.`,
      tone: "text-emerald-600",
    },
    {
      icon: AlertTriangle,
      title: weakTop ? `Recover weak topic: ${weakTop}` : "Balance weak areas",
      body: "Attempt 20 targeted questions and review mistakes with Raman — small deltas here move the cutoff needle most.",
      tone: "text-rose-600",
    },
    {
      icon: Sparkles,
      title: strongTop ? `Leverage strength: ${strongTop}` : "Compound your strengths",
      body: "Keep this subject in weekly revision — sacrificing it to chase weak areas is the most common regression.",
      tone: "text-muted-foreground",
    },
  ];

  return (
    <section aria-labelledby="insights-heading" className="rounded-3xl border border-border/70 bg-card p-5">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
        <Sparkles className="size-3.5 text-primary" /> AI insights
      </div>
      <h3 id="insights-heading" className="mt-1 font-heading text-xl font-bold">Personalised for {exam.name}</h3>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {insights.map((i) => (
          <li key={i.title} className="rounded-2xl border border-border/60 bg-muted/30 p-4">
            <div className="flex items-center gap-2">
              <i.icon className={`size-4 ${i.tone}`} aria-hidden />
              <div className="text-sm font-semibold text-foreground">{i.title}</div>
            </div>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{i.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
