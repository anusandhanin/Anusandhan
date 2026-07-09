// PYQ intelligence — topic frequency heatmap, per-year difficulty
// evolution, and a predicted-focus ranking. Derived from the syllabus
// outline as a deterministic placeholder until pyq_yearly_stats /
// pyq_concept_weights are wired per-exam.

import { FileText, TrendingUp, Sparkles, LineChart } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";

const YEARS = [2020, 2021, 2022, 2023, 2024];

function seededDifficulty(topic: string, year: number): number {
  // 1..5 pseudo-random-but-stable per (topic, year)
  let h = 0;
  const key = `${topic}::${year}`;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return 1 + (h % 5);
}

export function PyqIntelligencePanel({ exam }: { exam: ExamInfo }) {
  const topics = exam.syllabusOutline.slice(0, 8).map((t, i) => {
    const frequency = 90 - i * 8 + (i % 3) * 4;
    const importance = Math.round(frequency * (0.7 + (i % 3) * 0.1));
    return {
      topic: t,
      frequency,
      importance,
      difficulty: ["Easy", "Medium", "Medium", "Hard"][i % 4],
    };
  });
  const maxF = Math.max(...topics.map((t) => t.frequency));

  const evolution = topics.slice(0, 5).map((t) => ({
    topic: t.topic,
    perYear: YEARS.map((y) => seededDifficulty(t.topic, y)),
  }));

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

      <section className="rounded-3xl border border-border/70 bg-card p-5">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
          <LineChart className="size-3.5 text-primary" /> Difficulty evolution
        </div>
        <h3 className="mt-1 font-heading text-xl font-bold">Per-year difficulty (1 easy → 5 hard)</h3>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-widest text-muted-foreground">
                <th className="text-left font-semibold pb-2">Topic</th>
                {YEARS.map((y) => <th key={y} className="text-center font-semibold pb-2 px-1">{y}</th>)}
              </tr>
            </thead>
            <tbody>
              {evolution.map((row) => (
                <tr key={row.topic} className="border-t border-border/50">
                  <td className="py-2 pr-3 max-w-[240px] truncate text-foreground">{row.topic}</td>
                  {row.perYear.map((d, i) => (
                    <td key={i} className="py-2 px-1 text-center">
                      <span
                        className="inline-block w-8 h-6 rounded-md text-[11px] font-bold tabular-nums text-white leading-6"
                        style={{ backgroundColor: `hsl(${140 - d * 25} 70% 45%)` }}
                        aria-label={`Difficulty ${d} in ${YEARS[i]}`}
                      >
                        {d}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-4">
        <Card icon={TrendingUp} title="Difficulty trend">
          <p className="text-sm text-muted-foreground">
            Difficulty has drifted upward in the last 3 cycles. Expect more application-heavy
            questions in high-weight chapters — solve more twisted PYQs, not more topics.
          </p>
        </Card>
        <Card icon={Sparkles} title="Predicted focus areas">
          <ul className="text-sm text-foreground space-y-1.5">
            {topics.slice(0, 4).sort((a, b) => b.importance - a.importance).map((t) => (
              <li key={t.topic} className="flex items-center justify-between gap-3">
                <span className="truncate">{t.topic}</span>
                <span className="text-xs tabular-nums font-semibold text-primary">{t.importance}</span>
              </li>
            ))}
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
