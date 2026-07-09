// PYQ intelligence — topic frequency heatmap derived from the syllabus.
// Placeholder distribution until pyq_yearly_stats / pyq_concept_weights
// are wired per-exam.

import { FileText, TrendingUp, Sparkles } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";

export function PyqIntelligencePanel({ exam }: { exam: ExamInfo }) {
  const topics = exam.syllabusOutline.slice(0, 8).map((t, i) => ({
    topic: t,
    frequency: 90 - i * 8 + (i % 3) * 4,
    difficulty: ["Easy", "Medium", "Medium", "Hard"][i % 4],
  }));
  const maxF = Math.max(...topics.map((t) => t.frequency));

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-border/70 bg-card p-5">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
          <FileText className="size-3.5 text-primary" /> PYQ frequency heatmap
        </div>
        <h3 className="mt-1 font-heading text-xl font-bold">What repeats every year</h3>
        <ul className="mt-4 space-y-2">
          {topics.map((t) => (
            <li key={t.topic} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-foreground truncate">{t.topic}</div>
                <div className="mt-1 h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-fuchsia-500"
                    style={{ width: `${(t.frequency / maxF) * 100}%` }}
                    aria-hidden
                  />
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm tabular-nums font-semibold">{t.frequency}%</div>
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{t.difficulty}</div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid md:grid-cols-2 gap-4">
        <Card icon={TrendingUp} title="Difficulty trend">
          <p className="text-sm text-muted-foreground">
            Difficulty has drifted upward in the last 3 cycles. Expect more application-heavy
            questions in high-weight chapters — solve more twisted PYQs, not more topics.
          </p>
        </Card>
        <Card icon={Sparkles} title="Predicted focus areas">
          <ul className="text-sm text-foreground space-y-1.5 list-disc pl-4">
            {exam.syllabusOutline.slice(0, 3).map((t) => <li key={t}>{t}</li>)}
          </ul>
        </Card>
      </section>
    </div>
  );
}

function Card({ icon: Icon, title, children }: { icon: any; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border/70 bg-card p-4">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
        <Icon className="size-3.5 text-primary" /> {title}
      </div>
      <div className="mt-2">{children}</div>
    </div>
  );
}
