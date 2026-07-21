import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, XCircle, Sparkles, ChevronDown, BookOpen, Layers, Brain, RotateCcw, MessageSquare } from "lucide-react";
import type { QuizPayload, UserAnswer } from "@/lib/quiz-types";
import { gradeAll, weakConcepts } from "@/lib/quiz-grade";

type Props = {
  payload: QuizPayload;
  answers: Record<string, UserAnswer>;
  flagged: Record<string, boolean>;
  timeTakenSeconds: number;
  onRetake?: () => void;
};

export function ResultsView({ payload, answers, flagged, timeTakenSeconds, onRetake }: Props) {
  const questions = payload.questions;
  const summary = useMemo(() => gradeAll(questions, answers, payload.settings), [questions, answers, payload.settings]);
  const weaknesses = useMemo(() => weakConcepts(questions, summary.graded), [questions, summary.graded]);
  const accuracyPct = Math.round(summary.accuracy * 100);
  const [open, setOpen] = useState<string | null>(null);

  const perFormat = useMemo(() => {
    const map = new Map<string, { correct: number; total: number }>();
    questions.forEach((q, i) => {
      const g = summary.graded[i];
      const e = map.get(q.kind) || { correct: 0, total: 0 };
      e.total += 1; if (g.correct) e.correct += 1;
      map.set(q.kind, e);
    });
    return [...map.entries()];
  }, [questions, summary.graded]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-sm">
        <div className="grid sm:grid-cols-[auto_1fr] gap-6 items-center">
          <ScoreRing pct={accuracyPct} />
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Results</div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold mt-1">{payload.title}</h1>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <Stat label="Correct" value={`${summary.correct}/${summary.total}`} />
              <Stat label="Score" value={`${summary.score.toFixed(2)} / ${summary.maxScore}`} />
              <Stat label="Time" value={fmt(timeTakenSeconds)} />
              <Stat label="Flagged" value={String(Object.values(flagged).filter(Boolean).length)} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {onRetake && (
                <button onClick={onRetake} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand text-brand-foreground font-bold text-sm min-h-11">
                  <RotateCcw className="size-4" /> Retake
                </button>
              )}
              <Link to="/notes/workspace" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border font-semibold text-sm min-h-11 hover:bg-surface">
                <BookOpen className="size-4" /> Open Notes
              </Link>
              <Link to="/ai/flashcards-studio" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border font-semibold text-sm min-h-11 hover:bg-surface">
                <Layers className="size-4" /> Turn weak points into flashcards
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Weak concepts + per-format */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-2xl p-5">
          <h3 className="font-heading font-bold flex items-center gap-2 mb-3"><Brain className="size-4 text-brand" /> Weakest concepts</h3>
          {weaknesses.length ? (
            <div className="flex flex-wrap gap-1.5">
              {weaknesses.map((w) => <span key={w} className="text-xs px-2.5 py-1 rounded-full bg-warning/15 text-warning font-bold">{w}</span>)}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Solid work — no clear weak spots detected. Push into a harder difficulty next.</p>
          )}
        </div>
        <div className="bg-card border border-border rounded-2xl p-5">
          <h3 className="font-heading font-bold mb-3">Accuracy by format</h3>
          <div className="space-y-2">
            {perFormat.map(([kind, s]) => {
              const pct = s.total ? Math.round((s.correct / s.total) * 100) : 0;
              return (
                <div key={kind}>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="uppercase tracking-wider text-muted-foreground">{kind}</span>
                    <span>{s.correct}/{s.total} · {pct}%</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-surface overflow-hidden">
                    <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Per-question review */}
      <div className="bg-card border border-border rounded-3xl divide-y divide-border overflow-hidden">
        <div className="p-5">
          <h3 className="font-heading font-bold flex items-center gap-2"><Sparkles className="size-4 text-brand" /> Review with Raman's explanations</h3>
        </div>
        {questions.map((q, i) => {
          const g = summary.graded[i];
          const ua = answers[q.id];
          const isOpen = open === q.id;
          return (
            <div key={q.id}>
              <button onClick={() => setOpen(isOpen ? null : q.id)} className="w-full text-left p-5 hover:bg-surface/60 transition flex items-start gap-3">
                <span className={`shrink-0 size-8 rounded-lg grid place-items-center ${g.correct ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>
                  {g.correct ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Q{i + 1} · {q.kind}</div>
                  <div className="font-semibold text-sm truncate">{q.prompt}</div>
                </div>
                <ChevronDown className={`size-4 text-muted-foreground transition ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && (
                <div className="px-5 pb-5 space-y-3 text-sm">
                  <div className="p-3 rounded-xl bg-surface border border-border">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Your answer</div>
                    <div>{renderAnswer(ua)}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-brand-soft border border-brand/20">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-brand mb-1">Correct answer</div>
                    <div>{renderCorrect(q)}</div>
                  </div>
                  {q.explanation && (
                    <div className="p-3 rounded-xl bg-card border border-border">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Explanation</div>
                      <p className="leading-relaxed whitespace-pre-wrap">{q.explanation}</p>
                    </div>
                  )}
                  {q.tags?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {q.tags.map((t) => <span key={t} className="text-[10px] px-2 py-0.5 bg-surface border border-border rounded-full">{t}</span>)}
                    </div>
                  ) : null}
                  <div className="pt-1">
                    <Link
                      to="/ai/nova"
                      search={{ seed: `Explain this quiz question to me:\n\nQ: ${q.prompt}\n\nCorrect answer: ${renderCorrectText(q)}\n\nMy answer: ${renderAnswerText(ua)}\n\nWhy is the correct answer right, and where did I go wrong?` } as any}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-brand/30 bg-brand-soft text-brand text-xs font-semibold hover:bg-brand/15"
                    >
                      <MessageSquare className="size-3.5" /> Ask Raman about this
                    </Link>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ScoreRing({ pct }: { pct: number }) {
  const c = 2 * Math.PI * 44;
  const off = c - (pct / 100) * c;
  const color = pct >= 80 ? "text-success" : pct >= 50 ? "text-brand" : "text-destructive";
  return (
    <div className="relative size-28">
      <svg viewBox="0 0 100 100" className="size-28 -rotate-90">
        <circle cx="50" cy="50" r="44" strokeWidth="8" className="stroke-surface" fill="none" />
        <circle cx="50" cy="50" r="44" strokeWidth="8" strokeLinecap="round" className={`${color} stroke-current transition-all`} strokeDasharray={c} strokeDashoffset={off} fill="none" />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <div className={`font-heading text-2xl font-bold ${color}`}>{pct}%</div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">accuracy</div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-3 rounded-xl bg-surface border border-border">
      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="font-heading text-lg font-bold mt-0.5">{value}</div>
    </div>
  );
}

function fmt(s: number) { const m = Math.floor(s / 60); const r = s % 60; return `${m}m ${String(r).padStart(2,"0")}s`; }

function renderAnswer(ua: UserAnswer | undefined): React.ReactNode {
  if (!ua) return <span className="text-muted-foreground italic">Skipped</span>;
  const v: any = (ua as any).value;
  if (v == null || v === "") return <span className="text-muted-foreground italic">Skipped</span>;
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "object") return <pre className="text-xs whitespace-pre-wrap">{JSON.stringify(v, null, 2)}</pre>;
  return String(v);
}

function renderCorrect(q: any): React.ReactNode {
  if (q.kind === "match") return <ul className="list-disc pl-5">{(q.pairs || []).map((p: any) => <li key={p.left}>{p.left} → {p.right}</li>)}</ul>;
  if (q.kind === "case") return <span className="text-muted-foreground">See each sub-question below.</span>;
  if (Array.isArray(q.answer)) return q.answer.join(" / ");
  return String(q.answer);
}

function renderAnswerText(ua: UserAnswer | undefined): string {
  if (!ua) return "(skipped)";
  const v: any = (ua as any).value;
  if (v == null || v === "") return "(skipped)";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function renderCorrectText(q: any): string {
  if (q.kind === "match") return (q.pairs || []).map((p: any) => `${p.left} → ${p.right}`).join("; ");
  if (q.kind === "case") return "(see sub-questions)";
  if (Array.isArray(q.answer)) return q.answer.join(" / ");
  return String(q.answer ?? "");
}
