// Slice 5 — PYQ Insight panel for Raman chat.
// Renders the pyq_insight event returned by /api/ai/chat next to an
// assistant reply. Every action button consumes a real product route —
// no placeholders. Retrieval logic itself lives in pyq-intel.functions.ts;
// this UI is a thin, session-aware consumer.

import type { PyqInsight } from "@/lib/ai-client";
import { useNavigate } from "@tanstack/react-router";
import {
  Sparkles, TrendingUp, TrendingDown, Minus, HelpCircle,
  BookOpen, Brain, StickyNote, RotateCcw, ClipboardList, Layers,
} from "lucide-react";

type Props = { insight: PyqInsight; className?: string };

function TrendIcon({ trend }: { trend: PyqInsight["trend"] }) {
  if (trend === "increasing") return <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />;
  if (trend === "decreasing") return <TrendingDown className="h-3.5 w-3.5 text-rose-600" />;
  if (trend === "stable") return <Minus className="h-3.5 w-3.5 text-amber-600" />;
  return <HelpCircle className="h-3.5 w-3.5 text-muted-foreground" />;
}

export function PyqInsightPanel({ insight, className }: Props) {
  const navigate = useNavigate();
  if (!insight) return null;

  // Low-confidence / empty state — do not fabricate trends.
  if (!insight.found) {
    return (
      <div className={`mt-2 rounded-xl border border-dashed border-border/60 bg-muted/30 px-3 py-2 text-xs text-muted-foreground ${className ?? ""}`}>
        No significant PYQ history found for this concept — I'll rely on the academic knowledge base.
      </div>
    );
  }

  const topic = insight.topic_hint;
  const params = new URLSearchParams();
  params.set("topic", topic);
  if (insight.subject) params.set("subject", insight.subject);
  if (insight.exam_id) params.set("exam", insight.exam_id);
  params.set("source", "raman-pyq");
  const qs = `?${params.toString()}`;

  const go = (path: string) => () => navigate({ to: path });
  const ids = insight.similar.slice(0, 10).map((s) => s.question_id).join(",");

  const actions: Array<{ label: string; icon: React.ReactNode; onClick: () => void }> = [
    { label: "Practice Similar PYQs", icon: <Layers className="h-3.5 w-3.5" />, onClick: go(`/pyqs${qs}${ids ? `&questions=${ids}` : ""}`) },
    { label: "Create Quiz", icon: <ClipboardList className="h-3.5 w-3.5" />, onClick: go(`/ai/quiz-studio${qs}`) },
    { label: "Generate Flashcards", icon: <Brain className="h-3.5 w-3.5" />, onClick: go(`/ai/flashcards-studio${qs}`) },
    { label: "Open Notes", icon: <StickyNote className="h-3.5 w-3.5" />, onClick: go(`/notes/workspace${qs}`) },
    { label: "Revise Topic", icon: <RotateCcw className="h-3.5 w-3.5" />, onClick: go(`/notes${qs}`) },
    { label: "Build Mock Test", icon: <BookOpen className="h-3.5 w-3.5" />, onClick: go(`/ai/mock-tests${qs}`) },
  ];

  return (
    <div className={`mt-3 rounded-2xl border border-border/70 bg-card/70 p-3 shadow-sm ${className ?? ""}`}>
      <div className="mb-2 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <span className="text-sm font-semibold">PYQ Insight</span>
        {insight.low_confidence ? (
          <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">
            low confidence
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        <div>
          <div className="text-muted-foreground">Asked</div>
          <div className="text-base font-semibold">{insight.asked_count}×</div>
        </div>
        <div>
          <div className="text-muted-foreground">Importance</div>
          <div className="text-base font-semibold">{insight.importance.score}<span className="text-xs text-muted-foreground">/100</span></div>
        </div>
        <div>
          <div className="text-muted-foreground">Trend</div>
          <div className="flex items-center gap-1 text-sm font-medium capitalize"><TrendIcon trend={insight.trend} />{insight.trend}</div>
        </div>
        <div>
          <div className="text-muted-foreground">Years</div>
          <div className="truncate text-sm font-medium">{insight.years.length > 0 ? insight.years.join(", ") : "—"}</div>
        </div>
      </div>

      {insight.importance.reasons.length > 0 ? (
        <details className="mt-3 rounded-lg bg-muted/40 px-3 py-2">
          <summary className="cursor-pointer text-xs font-medium">Why this score</summary>
          <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
            {insight.importance.reasons.map((r, i) => (
              <li key={i}>✓ {r}</li>
            ))}
          </ul>
        </details>
      ) : null}

      {insight.similar.length > 0 ? (
        <div className="mt-3">
          <div className="mb-1 text-xs font-semibold text-muted-foreground">Similar PYQs</div>
          <ul className="space-y-1.5">
            {insight.similar.slice(0, 5).map((s) => (
              <li key={s.question_id} className="rounded-lg border border-border/50 bg-background/50 px-2.5 py-1.5 text-xs">
                <div className="mb-0.5 flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                  {s.year ? <span>{s.year}</span> : null}
                  {s.difficulty ? <span className="rounded bg-muted px-1.5 py-0.5">{s.difficulty}</span> : null}
                  {s.marks != null ? <span>{s.marks}m</span> : null}
                  {s.question_type ? <span>{s.question_type}</span> : null}
                  <span className="ml-auto text-primary">{Math.round(s.similarity * 100)}% match</span>
                </div>
                <div className="line-clamp-2">{s.stem}</div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {insight.concepts.length > 0 ? (
        <div className="mt-3">
          <div className="mb-1 text-xs font-semibold text-muted-foreground">Related high-yield concepts</div>
          <div className="flex flex-wrap gap-1.5">
            {insight.concepts.map((c) => (
              <span key={c.concept_id ?? c.title ?? Math.random()}
                className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                {c.title ?? "concept"}
                {c.frequency > 0 ? <span className="ml-1 text-[10px] opacity-70">×{c.frequency}</span> : null}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={a.onClick}
            className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted transition-colors"
          >
            {a.icon}{a.label}
          </button>
        ))}
      </div>
    </div>
  );
}
