import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft, ChevronRight, Flag, Send, Timer, HelpCircle, Keyboard,
  LogOut, Infinity as InfinityIcon, X as XIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import type { QuizPayload, QuizQuestion, UserAnswer } from "@/lib/quiz-types";
import { gradeAll } from "@/lib/quiz-grade";

type Props = {
  quizId: string;
  payload: QuizPayload;
  onComplete: (attemptId: string) => void;
  resumeAttemptId?: string;
  onExit?: () => void;
};

export function AttemptRunner({ quizId, payload, onComplete, resumeAttemptId, onExit }: Props) {
  const { user } = useAuth();
  const questions = payload.questions;
  const settings = payload.settings;

  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, UserAnswer>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [visited, setVisited] = useState<Record<string, boolean>>({});
  const [attemptId, setAttemptId] = useState<string | null>(resumeAttemptId ?? null);
  const [elapsed, setElapsed] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const [showQuit, setShowQuit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const startRef = useRef<number>(Date.now());
  const saveRef = useRef<any>(null);

  const total = questions.length;
  const cur = questions[idx];

  // Track visited.
  useEffect(() => {
    if (!cur) return;
    setVisited((v) => (v[cur.id] ? v : { ...v, [cur.id]: true }));
  }, [cur?.id]);

  // Bootstrap or resume attempt.
  useEffect(() => {
    if (!user) return;
    (async () => {
      if (resumeAttemptId) {
        const { data } = await supabase
          .from("ai_quiz_attempts")
          .select("id,answers,flagged,current_index,time_taken_seconds")
          .eq("id", resumeAttemptId)
          .maybeSingle();
        if (data) {
          setAttemptId(data.id);
          const a = (data.answers as any) || {};
          setAnswers(a);
          setFlagged((data.flagged as any) || {});
          setVisited(Object.fromEntries(Object.keys(a).map((k) => [k, true])));
          setIdx(Math.min(total - 1, data.current_index ?? 0));
          setElapsed(data.time_taken_seconds || 0);
          startRef.current = Date.now() - (data.time_taken_seconds || 0) * 1000;
          return;
        }
      }
      const { data, error } = await supabase.from("ai_quiz_attempts").insert({
        user_id: user.id, quiz_id: quizId, status: "in_progress",
        answers: {}, flagged: {}, current_index: 0, total_count: total,
      } as any).select("id").single();
      if (!error && data) setAttemptId(data.id);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, quizId]);

  // Timer.
  useEffect(() => {
    const id = window.setInterval(() => setElapsed(Math.floor((Date.now() - startRef.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  // Debounced autosave.
  const persist = useCallback(async (extra: Record<string, unknown> = {}) => {
    if (!attemptId) return;
    await supabase.from("ai_quiz_attempts").update({
      answers: answers as any, flagged: flagged as any,
      current_index: idx, time_taken_seconds: elapsed,
      ...extra,
    }).eq("id", attemptId);
  }, [attemptId, answers, flagged, idx, elapsed]);

  useEffect(() => {
    if (!attemptId) return;
    if (saveRef.current) clearTimeout(saveRef.current);
    saveRef.current = setTimeout(() => { void persist(); }, 500);
  }, [persist, attemptId]);

  // Flush on unload.
  useEffect(() => {
    const onBeforeUnload = () => {
      if (!attemptId) return;
      try {
        const url = `${(import.meta as any).env?.VITE_SUPABASE_URL || ""}/rest/v1/ai_quiz_attempts?id=eq.${attemptId}`;
        const key = (import.meta as any).env?.VITE_SUPABASE_PUBLISHABLE_KEY || (import.meta as any).env?.VITE_SUPABASE_ANON_KEY;
        if (!url || !key) return;
        const body = new Blob([JSON.stringify({
          answers, flagged, current_index: idx, time_taken_seconds: elapsed,
        })], { type: "application/json" });
        // Best-effort — sendBeacon can't send auth headers, so fall back to fetch keepalive.
        void fetch(url, {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
            apikey: key,
            authorization: `Bearer ${key}`,
            prefer: "return=minimal",
          },
          body,
          keepalive: true,
        }).catch(() => {});
      } catch { /* silent */ }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [attemptId, answers, flagged, idx, elapsed]);

  const totalTimer = settings.totalTimerSeconds;
  const remaining = totalTimer ? Math.max(0, totalTimer - elapsed) : 0;

  // Auto-submit on total timer.
  const submit = useCallback(async () => {
    if (!attemptId || submitting) return;
    setSubmitting(true);
    const graded = gradeAll(questions, answers, settings);
    await supabase.from("ai_quiz_attempts").update({
      status: "completed", completed_at: new Date().toISOString(),
      answers: answers as any, flagged: flagged as any, current_index: idx, time_taken_seconds: elapsed,
      correct_count: graded.correct, total_count: graded.total,
      score: graded.score, accuracy: graded.accuracy,
    }).eq("id", attemptId);
    onComplete(attemptId);
  }, [attemptId, submitting, questions, answers, flagged, settings, idx, elapsed, onComplete]);

  useEffect(() => {
    if (totalTimer && remaining === 0 && attemptId) void submit();
  }, [totalTimer, remaining, attemptId, submit]);

  // Keyboard shortcuts.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.matches("input, textarea, select")) return;
      if (e.key === "?") { setShowHelp((v) => !v); return; }
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); setIdx((i) => Math.min(total - 1, i + 1)); }
      else if (e.key === "ArrowLeft") { setIdx((i) => Math.max(0, i - 1)); }
      else if (e.key.toLowerCase() === "f") { setFlagged((f) => ({ ...f, [cur.id]: !f[cur.id] })); }
      else if (e.key === "Enter" && idx === total - 1) { void submit(); }
      else if (cur?.kind === "mcq" && /^[1-9]$/.test(e.key)) {
        const n = Number(e.key) - 1;
        if (cur.options && n < cur.options.length) setAnswers((a) => ({ ...a, [cur.id]: { kind: "mcq", value: cur.options![n] } }));
      } else if (cur?.kind === "tf") {
        if (e.key.toLowerCase() === "t") setAnswers((a) => ({ ...a, [cur.id]: { kind: "tf", value: "True" } }));
        else if (e.key.toLowerCase() === "y") setAnswers((a) => ({ ...a, [cur.id]: { kind: "tf", value: "False" } }));
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [cur, idx, total, submit]);

  const setAnswer = (id: string, ua: UserAnswer) => setAnswers((a) => ({ ...a, [id]: ua }));

  const isAnswered = (id: string) => {
    const a = answers[id]; if (!a) return false;
    const v: any = (a as any).value;
    return v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0);
  };
  const answeredCount = questions.filter((q) => isAnswered(q.id)).length;
  const markedCount = questions.filter((q) => flagged[q.id]).length;
  const remainingCount = total - answeredCount;

  const progressPct = ((idx + 1) / total) * 100;

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="sticky top-0 z-10 -mx-4 px-4 py-3 bg-background/85 backdrop-blur border-b border-border">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Q {idx + 1} / {total}</span>
              <MetaPill tone="success">+1 mark</MetaPill>
              {settings.negativeMarking ? <MetaPill tone="danger">−{settings.negativeMarking} negative</MetaPill> : null}
              {settings.difficulty ? <MetaPill tone="neutral">{settings.difficulty}</MetaPill> : null}
              {cur?.kind ? <MetaPill tone="neutral">{cur.kind.toUpperCase()}</MetaPill> : null}
            </div>
            <div className="font-heading font-bold truncate mt-0.5">{payload.title}</div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {totalTimer > 0 ? (
              <div aria-live="polite" className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${remaining < 30 ? "bg-destructive/15 text-destructive" : "bg-brand-soft text-brand"}`}>
                <Timer className="size-3.5" /> {fmt(remaining)}
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-surface text-muted-foreground" title="Untimed">
                <InfinityIcon className="size-3.5" /> Untimed
              </div>
            )}
            <button onClick={() => setShowHelp(true)} aria-label="Keyboard shortcuts"
              className="p-2 rounded-full hover:bg-surface min-w-11 min-h-11 grid place-items-center">
              <Keyboard className="size-4" />
            </button>
            <button onClick={() => setShowQuit(true)} aria-label="Quit quiz"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold border border-destructive/30 text-destructive hover:bg-destructive/10 min-h-11">
              <LogOut className="size-3.5" /> Quit
            </button>
          </div>
        </div>
        <div className="mt-2 h-2.5 rounded-full bg-surface overflow-hidden relative" aria-hidden>
          <div className="absolute inset-y-0 left-0 bg-foreground/80 transition-all duration-500 ease-out" style={{ width: `${progressPct}%` }} />
          <div className="absolute inset-0 grid place-items-center text-[10px] font-bold text-foreground/70">
            {Math.round(progressPct)}%
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_260px] gap-6 mt-6">
        {/* Question card */}
        <div className="bg-card border border-border rounded-3xl p-5 sm:p-7 shadow-sm min-h-[380px]">
          <QuestionView q={cur} value={answers[cur.id]} onChange={(v) => setAnswer(cur.id, v)} showHint={settings.showHints} />

          <div className="mt-6 flex items-center justify-between gap-3 flex-wrap">
            <button onClick={() => setFlagged((f) => ({ ...f, [cur.id]: !f[cur.id] }))}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold border min-h-11 ${
                flagged[cur.id] ? "bg-warning/15 text-warning border-warning/40" : "border-border hover:bg-surface"
              }`}>
              <Flag className="size-4" /> {flagged[cur.id] ? "Marked for review" : "Mark for review"}
            </button>
            <div className="flex items-center gap-2">
              <button onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-border font-semibold text-sm min-h-11 disabled:opacity-40">
                <ChevronLeft className="size-4" /> Prev
              </button>
              {idx === total - 1 ? (
                <button onClick={() => void submit()} disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand text-brand-foreground font-bold text-sm min-h-11 disabled:opacity-60">
                  <Send className="size-4" /> Submit
                </button>
              ) : (
                <button onClick={() => setIdx((i) => Math.min(total - 1, i + 1))}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-brand text-brand-foreground font-semibold text-sm min-h-11">
                  Next <ChevronRight className="size-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Navigator */}
        <aside className="bg-card border border-border rounded-3xl p-4 h-fit lg:sticky lg:top-24">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">Question palette</div>

          {/* Live summary */}
          <div className="grid grid-cols-3 gap-1.5 mb-3">
            <SummaryStat label="Done" value={answeredCount} tone="success" />
            <SummaryStat label="Left" value={remainingCount} tone="neutral" />
            <SummaryStat label="Marked" value={markedCount} tone="warning" />
          </div>

          <div className="grid grid-cols-6 lg:grid-cols-5 gap-1.5">
            {questions.map((q, i) => {
              const active = i === idx;
              const answered = isAnswered(q.id);
              const marked = !!flagged[q.id];
              const seen = !!visited[q.id];
              const state: PaletteState = active ? "current"
                : marked && answered ? "answeredMarked"
                : marked ? "marked"
                : answered ? "answered"
                : seen ? "visited"
                : "notVisited";
              return (
                <button key={q.id} onClick={() => setIdx(i)}
                  aria-label={`Question ${i + 1} — ${PALETTE_LABEL[state]}`}
                  aria-current={active ? "true" : undefined}
                  className={`relative aspect-square rounded-lg text-xs font-bold border transition min-h-9 ${PALETTE_CLS[state]}`}>
                  {i + 1}
                  {marked && !active && <span className="absolute -top-1 -right-1 block size-2 rounded-full bg-warning ring-2 ring-card" aria-hidden />}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <ul className="mt-3 space-y-1 text-[11px] text-muted-foreground">
            <LegendRow tone="bg-foreground text-background" label="Current" />
            <LegendRow tone="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40" label="Answered" />
            <LegendRow tone="bg-rose-500/15 text-rose-600 border-rose-500/30" label="Visited, not answered" />
            <LegendRow tone="bg-surface text-muted-foreground border-border" label="Not visited" />
            <LegendRow tone="bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40" label="Marked for review" />
            <LegendRow tone="bg-violet-500/20 text-violet-700 dark:text-violet-300 border-violet-500/40" label="Answered + marked" />
          </ul>
        </aside>
      </div>

      {showHelp && (
        <div role="dialog" aria-modal className="fixed inset-0 z-50 bg-background/80 backdrop-blur flex items-center justify-center p-4" onClick={() => setShowHelp(false)}>
          <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-3"><HelpCircle className="size-5 text-brand" /><h3 className="font-heading font-bold">Keyboard shortcuts</h3></div>
            <ul className="text-sm space-y-1.5 text-muted-foreground">
              <li><kbd className="px-1.5 py-0.5 bg-surface border border-border rounded">→</kbd> or <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded">Space</kbd> — next question</li>
              <li><kbd className="px-1.5 py-0.5 bg-surface border border-border rounded">←</kbd> — previous</li>
              <li><kbd className="px-1.5 py-0.5 bg-surface border border-border rounded">1–4</kbd> — pick MCQ option</li>
              <li><kbd className="px-1.5 py-0.5 bg-surface border border-border rounded">F</kbd> — mark for review</li>
              <li><kbd className="px-1.5 py-0.5 bg-surface border border-border rounded">Enter</kbd> — submit (on last)</li>
            </ul>
          </div>
        </div>
      )}

      {showQuit && (
        <div role="dialog" aria-modal className="fixed inset-0 z-50 bg-background/80 backdrop-blur flex items-center justify-center p-4" onClick={() => setShowQuit(false)}>
          <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-heading text-lg font-bold">Quit quiz?</h3>
              <button onClick={() => setShowQuit(false)} aria-label="Close" className="p-1.5 rounded-full hover:bg-surface"><XIcon className="size-4" /></button>
            </div>
            <p className="text-sm text-muted-foreground">
              You have answered <span className="font-bold text-foreground">{answeredCount}</span> out of <span className="font-bold text-foreground">{total}</span> questions.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button onClick={() => setShowQuit(false)}
                className="w-full inline-flex justify-center items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand text-brand-foreground font-bold text-sm min-h-11">
                Continue quiz
              </button>
              <button
                onClick={async () => { await persist(); setShowQuit(false); onExit?.(); }}
                className="w-full inline-flex justify-center items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border font-semibold text-sm min-h-11 hover:bg-surface">
                Quit &amp; save progress
              </button>
              <button
                onClick={async () => {
                  if (attemptId) {
                    await supabase.from("ai_quiz_attempts").update({ status: "abandoned" as any }).eq("id", attemptId);
                  }
                  setShowQuit(false);
                  onExit?.();
                }}
                className="w-full inline-flex justify-center items-center gap-1.5 px-4 py-2.5 rounded-xl border border-destructive/40 text-destructive font-semibold text-sm min-h-11 hover:bg-destructive/10">
                Quit without saving
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type PaletteState = "current" | "answered" | "visited" | "notVisited" | "marked" | "answeredMarked";

const PALETTE_CLS: Record<PaletteState, string> = {
  current: "bg-foreground text-background border-foreground shadow-sm scale-[1.03]",
  answered: "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30",
  visited: "bg-rose-500/15 text-rose-600 border-rose-500/30 hover:bg-rose-500/25",
  notVisited: "bg-surface text-muted-foreground border-border hover:bg-muted",
  marked: "bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40 hover:bg-amber-500/30",
  answeredMarked: "bg-violet-500/20 text-violet-700 dark:text-violet-300 border-violet-500/40 hover:bg-violet-500/30",
};

const PALETTE_LABEL: Record<PaletteState, string> = {
  current: "current",
  answered: "answered",
  visited: "visited, not answered",
  notVisited: "not visited",
  marked: "marked for review",
  answeredMarked: "answered and marked",
};

function MetaPill({ children, tone }: { children: React.ReactNode; tone: "success" | "danger" | "neutral" }) {
  const cls = tone === "success" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
    : tone === "danger" ? "bg-destructive/15 text-destructive"
    : "bg-surface text-muted-foreground";
  return <span className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${cls}`}>{children}</span>;
}

function SummaryStat({ label, value, tone }: { label: string; value: number; tone: "success" | "warning" | "neutral" }) {
  const cls = tone === "success" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
    : tone === "warning" ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
    : "bg-surface text-muted-foreground";
  return (
    <div className={`rounded-lg px-1.5 py-1.5 text-center ${cls}`}>
      <div className="font-heading text-sm font-bold leading-none">{value}</div>
      <div className="text-[9px] uppercase tracking-wider mt-0.5">{label}</div>
    </div>
  );
}

function LegendRow({ tone, label }: { tone: string; label: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className={`inline-block size-3 rounded border ${tone}`} aria-hidden />
      <span>{label}</span>
    </li>
  );
}

function fmt(s: number) { const m = Math.floor(s / 60); const r = s % 60; return `${String(m).padStart(2,"0")}:${String(r).padStart(2,"0")}`; }

function QuestionView({ q, value, onChange, showHint }: { q: QuizQuestion; value: UserAnswer | undefined; onChange: (v: UserAnswer) => void; showHint: boolean }) {
  return (
    <div className="animate-fade-in">
      {q.passage && (
        <div className="mb-4 p-4 bg-surface border border-border rounded-xl text-sm leading-relaxed whitespace-pre-wrap">{q.passage}</div>
      )}
      {q.kind === "ar" && q.ar ? (
        <div className="mb-4 space-y-2 text-sm">
          <div className="p-3 bg-surface rounded-xl border border-border"><span className="font-bold text-brand">Assertion:</span> {q.ar.assertion}</div>
          <div className="p-3 bg-surface rounded-xl border border-border"><span className="font-bold text-brand">Reason:</span> {q.ar.reason}</div>
        </div>
      ) : null}
      <h2 className="font-heading font-bold text-lg sm:text-xl leading-snug">{q.prompt}</h2>
      {showHint && q.hint && <p className="mt-2 text-xs text-muted-foreground italic">Hint: {q.hint}</p>}

      <div className="mt-5">
        {q.kind === "mcq" && <AnswerMCQ q={q} value={value} onChange={onChange} />}
        {q.kind === "tf" && <AnswerMCQ q={q} value={value} onChange={onChange} tf />}
        {q.kind === "ar" && <AnswerMCQ q={q} value={value} onChange={onChange} />}
        {q.kind === "fib" && <AnswerFIB q={q} value={value} onChange={onChange} />}
        {q.kind === "short" && <AnswerShort q={q} value={value} onChange={onChange} />}
        {q.kind === "numerical" && <AnswerNumerical q={q} value={value} onChange={onChange} />}
        {q.kind === "match" && <AnswerMatch q={q} value={value} onChange={onChange} />}
        {q.kind === "case" && <AnswerCase q={q} value={value} onChange={onChange} showHint={showHint} />}
      </div>
    </div>
  );
}

function AnswerMCQ({ q, value, onChange, tf }: { q: QuizQuestion; value: UserAnswer | undefined; onChange: (v: UserAnswer) => void; tf?: boolean }) {
  const opts = q.options || [];
  const cur = (value as any)?.value;
  const kind = q.kind === "tf" ? "tf" : q.kind === "ar" ? "ar" : "mcq";
  const letters = ["A", "B", "C", "D", "E"];
  return (
    <div role="radiogroup" aria-label="Choices" className="space-y-2">
      {opts.map((o, i) => {
        const active = cur === (kind === "ar" ? letters[i] : o);
        return (
          <button key={i} role="radio" aria-checked={active}
            onClick={() => onChange({ kind: kind as any, value: kind === "ar" ? letters[i] : o })}
            className={`w-full text-left p-3.5 rounded-xl border flex items-start gap-3 transition-all min-h-11 ${
              active ? "border-brand bg-brand-soft scale-[1.005]" : "border-border hover:border-brand/50 hover:bg-surface"
            }`}>
            <span className={`shrink-0 size-7 rounded-lg grid place-items-center text-xs font-bold transition ${active ? "bg-brand text-brand-foreground" : "bg-surface text-muted-foreground"}`}>{tf ? (i === 0 ? "T" : "F") : letters[i]}</span>
            <span className="text-sm leading-relaxed">{o}</span>
          </button>
        );
      })}
    </div>
  );
}

function AnswerFIB({ q: _q, value, onChange }: { q: QuizQuestion; value: UserAnswer | undefined; onChange: (v: UserAnswer) => void }) {
  const v = ((value as any)?.value?.[0] ?? "") as string;
  return (
    <input value={v} onChange={(e) => onChange({ kind: "fib", value: [e.target.value] })}
      placeholder="Type your answer…" autoFocus
      className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand min-h-11" />
  );
}

function AnswerShort({ q: _q, value, onChange }: { q: QuizQuestion; value: UserAnswer | undefined; onChange: (v: UserAnswer) => void }) {
  const v = ((value as any)?.value ?? "") as string;
  return (
    <textarea rows={5} value={v} onChange={(e) => onChange({ kind: "short", value: e.target.value })}
      placeholder="Write a concise answer…"
      className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand" />
  );
}

function AnswerNumerical({ q: _q, value, onChange }: { q: QuizQuestion; value: UserAnswer | undefined; onChange: (v: UserAnswer) => void }) {
  const v = (value as any)?.value;
  return (
    <input type="number" inputMode="decimal" value={v == null ? "" : v}
      onChange={(e) => onChange({ kind: "numerical", value: e.target.value === "" ? null : Number(e.target.value) })}
      placeholder="Enter a number" step="any"
      className="w-full px-4 py-3 bg-surface border border-border rounded-xl text-sm focus:outline-none focus:border-brand min-h-11" />
  );
}

function AnswerMatch({ q, value, onChange }: { q: QuizQuestion; value: UserAnswer | undefined; onChange: (v: UserAnswer) => void }) {
  const pairs = q.pairs || [];
  const rights = useMemo(() => [...new Set(pairs.map((p) => p.right))].sort(() => Math.random() - 0.5), [q.id]);
  const cur = ((value as any)?.value ?? {}) as Record<string, string>;
  return (
    <div className="space-y-2">
      {pairs.map((p) => (
        <div key={p.left} className="grid grid-cols-[1fr_1fr] gap-3 items-center">
          <div className="p-3 rounded-xl bg-surface border border-border text-sm font-medium">{p.left}</div>
          <select value={cur[p.left] || ""} onChange={(e) => onChange({ kind: "match", value: { ...cur, [p.left]: e.target.value } })}
            aria-label={`Match ${p.left}`}
            className="w-full px-3 py-3 bg-card border border-border rounded-xl text-sm focus:outline-none focus:border-brand min-h-11">
            <option value="">— pick —</option>
            {rights.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
      ))}
    </div>
  );
}

function AnswerCase({ q, value, onChange, showHint }: { q: QuizQuestion; value: UserAnswer | undefined; onChange: (v: UserAnswer) => void; showHint: boolean }) {
  const subs = q.sub_questions || [];
  const cur = ((value as any)?.value ?? {}) as Record<string, UserAnswer>;
  const setSub = (id: string, ua: UserAnswer) => onChange({ kind: "case", value: { ...cur, [id]: ua } });
  return (
    <div className="space-y-5">
      {subs.map((s: any, i) => (
        <div key={s.id || i} className="p-4 rounded-xl border border-border bg-surface/50">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Sub-question {i + 1}</div>
          <div className="font-semibold mb-3">{s.prompt}</div>
          <QuestionView q={s} value={cur[s.id]} onChange={(v) => setSub(s.id, v)} showHint={showHint} />
        </div>
      ))}
    </div>
  );
}
