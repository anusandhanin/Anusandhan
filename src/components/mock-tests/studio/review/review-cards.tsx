import { useMemo, useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  CheckCircle2, XCircle, MinusCircle, Bookmark, Sparkles, BookOpen,
  ChevronLeft, ChevronRight, Zap, Clock, Target, Brain, Flame, TrendingUp,
  AlertTriangle, HelpCircle, Calculator, Timer as TimerIcon, Eye, FileText,
  Layers, MessageSquare, Search, Play, StickyNote, ArrowRight, Award,
  ListChecks, ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";
import type { MockTest, MockAttempt, MockQuestion, MockAnswerState } from "@/lib/mock-tests";

type Tone = "correct" | "wrong" | "skipped";
type MistakeKind =
  | "conceptual" | "careless" | "calculation" | "guess"
  | "time-pressure" | "forgot-formula" | "misread";

interface ReviewRow {
  q: MockQuestion;
  idx: number;
  a: MockAnswerState;
  answer: string;
  student: string;
  tone: Tone;
  timeSec: number;
  mistake: MistakeKind | null;
}

const MISTAKE_META: Record<MistakeKind, { label: string; color: string; icon: typeof Brain; tip: string }> = {
  conceptual:      { label: "Conceptual gap",   color: "rose",    icon: Brain,        tip: "Revisit the underlying concept." },
  careless:        { label: "Careless slip",    color: "amber",   icon: AlertTriangle, tip: "Slow down on the final check." },
  calculation:     { label: "Calculation error",color: "orange",  icon: Calculator,   tip: "Re-do the arithmetic; verify units." },
  guess:           { label: "Guessed wrong",    color: "violet",  icon: HelpCircle,   tip: "Learn this cold — don't guess." },
  "time-pressure": { label: "Time pressure",    color: "blue",    icon: TimerIcon,    tip: "Time management drill next round." },
  "forgot-formula":{ label: "Forgot formula",   color: "fuchsia", icon: Zap,          tip: "Add to formula flashcards." },
  misread:         { label: "Misread question", color: "teal",    icon: Eye,          tip: "Underline keywords next time." },
};

const TONE_META: Record<Tone, { label: string; ring: string; bg: string; text: string; icon: typeof CheckCircle2 }> = {
  correct: { label: "Correct", ring: "ring-emerald-200 dark:ring-emerald-500/30", bg: "bg-emerald-50 dark:bg-emerald-500/10", text: "text-emerald-700 dark:text-emerald-300", icon: CheckCircle2 },
  wrong:   { label: "Wrong",   ring: "ring-rose-200 dark:ring-rose-500/30",       bg: "bg-rose-50 dark:bg-rose-500/10",       text: "text-rose-700 dark:text-rose-300",       icon: XCircle },
  skipped: { label: "Skipped", ring: "ring-slate-200 dark:ring-slate-700",         bg: "bg-slate-50 dark:bg-slate-800/60",     text: "text-slate-600 dark:text-slate-400",     icon: MinusCircle },
};

function toneOf(a: MockAnswerState, q: MockQuestion): Tone {
  const gave = a.selected !== undefined
    ? (Array.isArray(a.selected) ? a.selected.join(", ") : String(a.selected))
    : (a.text?.trim() || "");
  if (!gave) return "skipped";
  const ans = Array.isArray(q.answer) ? q.answer.join(", ") : String(q.answer);
  return gave.trim().toLowerCase() === ans.trim().toLowerCase() ? "correct" : "wrong";
}

function classifyMistake(a: MockAnswerState, q: MockQuestion, tone: Tone, timeSec: number): MistakeKind | null {
  if (tone !== "wrong") return null;
  const conf = a.confidence;
  const est = q.estimatedSeconds || 60;
  if (conf === "low") return "guess";
  if (timeSec < est * 0.35) return "careless";
  if (timeSec > est * 1.6) return "time-pressure";
  const topic = (q.topic || "").toLowerCase();
  if (/formula|equation|law/.test(topic)) return "forgot-formula";
  if (/calc|arith|number|math/.test(topic) || q.type === "numerical") return "calculation";
  if (conf === "high") return "conceptual";
  return "misread";
}

function formatSec(s: number): string {
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r === 0 ? `${m}m` : `${m}m ${r}s`;
}

function asText(v: string | string[] | number | undefined): string {
  if (v === undefined || v === "") return "—";
  if (Array.isArray(v)) return v.join(", ");
  return String(v);
}

type FilterKind = "all" | "wrong" | "correct" | "skipped" | "bookmarked" | "weak";

export function ReviewCards({ test, attempt }: { test: MockTest; attempt: MockAttempt }) {
  const reduce = useReducedMotion();
  const rows: ReviewRow[] = useMemo(() => test.questions.map((q, idx) => {
    const a = attempt.answers[q.id] || {};
    const tone = toneOf(a, q);
    const timeSec = Math.max(0, Math.round((a.timeSpentMs ?? 0) / 1000)) || q.estimatedSeconds || 45;
    return {
      q, idx, a,
      answer: asText(q.answer),
      student: asText(a.selected ?? a.text),
      tone,
      timeSec,
      mistake: classifyMistake(a, q, tone, timeSec),
    };
  }), [test, attempt]);

  const counts = {
    all: rows.length,
    correct: rows.filter((r) => r.tone === "correct").length,
    wrong: rows.filter((r) => r.tone === "wrong").length,
    skipped: rows.filter((r) => r.tone === "skipped").length,
    bookmarked: rows.filter((r) => r.a.bookmarked).length,
  };

  // Weak areas: topics with 2+ wrong or skipped
  const weakTopics = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) {
      if (r.tone === "wrong" || r.tone === "skipped") {
        const t = r.q.topic || r.q.subject || "General";
        m.set(t, (m.get(t) || 0) + 1);
      }
    }
    return new Set(Array.from(m.entries()).filter(([, n]) => n >= 2).map(([t]) => t));
  }, [rows]);

  const [filter, setFilter] = useState<FilterKind>("all");
  const [cursor, setCursor] = useState(0);

  const visible = useMemo(() => rows.filter((r) => {
    if (filter === "all") return true;
    if (filter === "wrong") return r.tone === "wrong";
    if (filter === "correct") return r.tone === "correct";
    if (filter === "skipped") return r.tone === "skipped";
    if (filter === "bookmarked") return !!r.a.bookmarked;
    if (filter === "weak") return weakTopics.has(r.q.topic || r.q.subject || "General");
    return true;
  }), [rows, filter, weakTopics]);

  useEffect(() => { setCursor(0); }, [filter]);
  const active = visible[cursor];

  // Jump handlers
  const jumpTo = (kind: FilterKind) => {
    setFilter(kind);
    setCursor(0);
    toast.success(`Jumped to ${kind === "wrong" ? "mistakes" : kind === "correct" ? "correct answers" : "weak areas"}`);
  };

  // Keyboard
  const rootRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches("input, textarea, select")) return;
      if (e.key === "ArrowRight" || e.key === "j") setCursor((c) => Math.min(visible.length - 1, c + 1));
      else if (e.key === "ArrowLeft" || e.key === "k") setCursor((c) => Math.max(0, c - 1));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [visible.length]);

  const chips: { id: FilterKind; label: string; count: number; icon: typeof CheckCircle2 }[] = [
    { id: "all",        label: "All",         count: counts.all,        icon: ListChecks },
    { id: "wrong",      label: "Mistakes",    count: counts.wrong,      icon: XCircle },
    { id: "correct",    label: "Correct",     count: counts.correct,    icon: CheckCircle2 },
    { id: "skipped",    label: "Skipped",     count: counts.skipped,    icon: MinusCircle },
    { id: "bookmarked", label: "Bookmarked",  count: counts.bookmarked, icon: Bookmark },
    { id: "weak",       label: "Weak areas",  count: weakTopics.size,   icon: Flame },
  ];

  if (!visible.length) {
    return (
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-10 text-center">
        <p className="text-sm text-slate-500 dark:text-slate-400">Nothing matches this filter.</p>
      </section>
    );
  }

  return (
    <section
      ref={rootRef}
      className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/60 backdrop-blur overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
      aria-label="Question review"
    >
      {/* Header */}
      <div className="p-5 md:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Deep review</div>
          <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5 flex items-center gap-2">
            <BookOpen className="size-4 text-blue-600" /> Question by question
          </h3>
        </div>
        <div className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
          Question <span className="font-semibold text-slate-900 dark:text-slate-100">{cursor + 1}</span> of {visible.length}
        </div>
      </div>

      {/* Filters + jump */}
      <div className="sticky top-0 z-10 px-4 md:px-5 py-3 bg-white/85 dark:bg-slate-950/85 backdrop-blur border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
        {chips.map((c) => {
          const on = filter === c.id;
          const Icon = c.icon;
          return (
            <button
              key={c.id}
              onClick={() => setFilter(c.id)}
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[11.5px] font-semibold whitespace-nowrap transition ${
                on
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700/70"
              }`}
            >
              <Icon className="size-3.5" />
              {c.label}
              <span className={`tabular-nums text-[10px] px-1.5 rounded-full ${on ? "bg-white/25" : "bg-white dark:bg-slate-900/70"}`}>{c.count}</span>
            </button>
          );
        })}
      </div>

      {/* Card */}
      <div className="p-4 sm:p-6 md:p-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active.q.id}
            initial={reduce ? undefined : { opacity: 0, y: 8 }}
            animate={reduce ? undefined : { opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -8 }}
            transition={{ type: "spring", stiffness: 240, damping: 26 }}
          >
            <ReviewCard row={active} test={test} />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom nav */}
      <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 px-4 md:px-6 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setCursor((c) => Math.max(0, c - 1))}
            disabled={cursor === 0}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[12.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 transition"
          >
            <ChevronLeft className="size-4" /> Previous
          </button>
          <button
            onClick={() => setCursor((c) => Math.min(visible.length - 1, c + 1))}
            disabled={cursor === visible.length - 1}
            className="h-9 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[12.5px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 transition shadow-sm"
          >
            Next <ChevronRight className="size-4" />
          </button>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <JumpBtn onClick={() => jumpTo("wrong")}     icon={XCircle}    tone="rose">Mistakes</JumpBtn>
          <JumpBtn onClick={() => jumpTo("correct")}   icon={CheckCircle2} tone="emerald">Correct</JumpBtn>
          <JumpBtn onClick={() => jumpTo("weak")}      icon={Flame}      tone="orange">Weak areas</JumpBtn>
        </div>
      </div>
    </section>
  );
}

function JumpBtn({
  children, onClick, icon: Icon, tone,
}: { children: React.ReactNode; onClick: () => void; icon: typeof CheckCircle2; tone: "rose" | "emerald" | "orange" }) {
  const tones = {
    rose: "border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/10",
    emerald: "border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/30 dark:text-emerald-300 dark:hover:bg-emerald-500/10",
    orange: "border-orange-200 text-orange-700 hover:bg-orange-50 dark:border-orange-500/30 dark:text-orange-300 dark:hover:bg-orange-500/10",
  }[tone];
  return (
    <button onClick={onClick} className={`h-9 px-3 rounded-xl border bg-white dark:bg-slate-900 text-[12px] font-semibold inline-flex items-center gap-1.5 transition ${tones}`}>
      <Icon className="size-3.5" /> Jump to {children}
    </button>
  );
}

// ----------------------------------------------------------------------------
// Individual review card
// ----------------------------------------------------------------------------

function ReviewCard({ row, test }: { row: ReviewRow; test: MockTest }) {
  const { q, a, tone, timeSec, student, answer, mistake } = row;
  const toneMeta = TONE_META[tone];
  const ToneIcon = toneMeta.icon;
  const source = test.sourceLabel || test.source;
  const conceptName = q.topic || q.subject || "General concept";

  return (
    <article className={`rounded-3xl ring-1 ${toneMeta.ring} bg-white dark:bg-slate-900/60 overflow-hidden`}>
      {/* Result banner */}
      <div className={`${toneMeta.bg} border-b border-slate-100 dark:border-slate-800/50 px-5 md:px-7 py-4 flex items-center justify-between gap-3 flex-wrap`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`size-9 rounded-full grid place-items-center bg-white dark:bg-slate-900 ${toneMeta.text} shrink-0`}>
            <ToneIcon className="size-5" strokeWidth={2.4} />
          </div>
          <div className="min-w-0">
            <div className={`text-[11px] font-bold uppercase tracking-[0.16em] ${toneMeta.text}`}>{toneMeta.label}</div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">Question {row.idx + 1} · {q.subject || q.topic || "General"}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <MetaPill icon={Clock}>{formatSec(timeSec)}</MetaPill>
          <MetaPill icon={Layers} tone={q.difficulty === "hard" ? "rose" : q.difficulty === "medium" ? "amber" : "emerald"}>{q.difficulty}</MetaPill>
          {a.confidence && (
            <MetaPill icon={Brain} tone={a.confidence === "high" ? "emerald" : a.confidence === "low" ? "rose" : "amber"}>
              {a.confidence === "high" ? "Confident" : a.confidence === "low" ? "Guessed" : "Unsure"}
            </MetaPill>
          )}
          <MetaPill icon={Target}>+{q.marks} / −{q.negative}</MetaPill>
        </div>
      </div>

      {/* Body grid */}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-6 lg:gap-8 p-5 md:p-7">
        {/* Left column */}
        <div className="min-w-0 space-y-6">
          {/* Question */}
          <section>
            <SectionLabel>Question</SectionLabel>
            <div className="mt-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-4 md:p-5 whitespace-pre-wrap font-medium text-[15.5px] leading-[1.75] text-slate-900 dark:text-slate-100">
              {q.prompt}
            </div>
          </section>

          {/* Answers side by side */}
          <section className="grid sm:grid-cols-2 gap-3">
            <AnswerBlock
              label="Your answer"
              value={student}
              tone={tone === "correct" ? "correct" : tone === "skipped" ? "skipped" : "wrong"}
            />
            <AnswerBlock label="Correct answer" value={answer} tone="correct" />
          </section>

          {/* Mistake classification */}
          {mistake && <MistakeBlock kind={mistake} />}

          {/* Explanation */}
          {q.explanation && (
            <section>
              <SectionLabel icon={Sparkles}>Explanation</SectionLabel>
              <div className="mt-2 rounded-2xl border border-blue-100 dark:border-blue-500/20 bg-gradient-to-br from-blue-50/60 to-white dark:from-blue-500/5 dark:to-slate-900/40 p-5 prose prose-slate dark:prose-invert prose-sm max-w-none prose-headings:font-semibold prose-headings:tracking-tight prose-p:leading-[1.75] prose-code:rounded prose-code:bg-slate-100 prose-code:px-1.5 prose-code:py-0.5 prose-code:text-[0.85em] dark:prose-code:bg-slate-800 prose-img:rounded-xl prose-table:text-sm prose-li:my-1 whitespace-pre-wrap">
                {q.explanation}
              </div>
            </section>
          )}

          {/* Time analysis */}
          <TimeAnalysis you={timeSec} avg={q.estimatedSeconds || 60} top={Math.round((q.estimatedSeconds || 60) * 0.6)} />

          {/* Confidence analysis */}
          <ConfidenceAnalysis confidence={a.confidence} tone={tone} />

          {/* Learning actions */}
          <LearningActions q={q} tone={tone} />
        </div>

        {/* Right rail */}
        <aside className="space-y-4 lg:sticky lg:top-[76px] self-start">
          <ConceptCard name={conceptName} tone={tone} q={q} />
          <MetaCard q={q} source={source} />
        </aside>
      </div>
    </article>
  );
}

// ----------------------------------------------------------------------------
// Sub-components
// ----------------------------------------------------------------------------

function SectionLabel({ children, icon: Icon }: { children: React.ReactNode; icon?: typeof Sparkles }) {
  return (
    <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
      {Icon && <Icon className="size-3" />}
      {children}
    </div>
  );
}

function MetaPill({
  children, icon: Icon, tone = "slate",
}: { children: React.ReactNode; icon: typeof Clock; tone?: "slate" | "rose" | "amber" | "emerald" }) {
  const t = {
    slate:   "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700",
    rose:    "bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30",
    amber:   "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30",
    emerald: "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30",
  }[tone];
  return (
    <span className={`inline-flex items-center gap-1 h-6 px-2 rounded-full border text-[10.5px] font-semibold tabular-nums capitalize ${t}`}>
      <Icon className="size-3" />{children}
    </span>
  );
}

function AnswerBlock({ label, value, tone }: { label: string; value: string; tone: Tone }) {
  const t = TONE_META[tone];
  const TIcon = t.icon;
  return (
    <div className={`rounded-2xl border p-4 ${
      tone === "correct" ? "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-500/5" :
      tone === "wrong"   ? "border-rose-200 dark:border-rose-500/30 bg-rose-50/50 dark:bg-rose-500/5" :
                           "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40"
    }`}>
      <div className={`text-[10px] font-bold uppercase tracking-[0.18em] flex items-center gap-1.5 ${t.text}`}>
        <TIcon className="size-3" /> {label}
      </div>
      <div className="mt-1.5 font-semibold text-[15px] text-slate-900 dark:text-slate-100 break-words">{value}</div>
    </div>
  );
}

function MistakeBlock({ kind }: { kind: MistakeKind }) {
  const m = MISTAKE_META[kind];
  const Icon = m.icon;
  const bg = {
    rose:    "from-rose-50 to-white dark:from-rose-500/10 dark:to-slate-900/40 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200",
    amber:   "from-amber-50 to-white dark:from-amber-500/10 dark:to-slate-900/40 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-200",
    orange:  "from-orange-50 to-white dark:from-orange-500/10 dark:to-slate-900/40 border-orange-200 dark:border-orange-500/30 text-orange-800 dark:text-orange-200",
    violet:  "from-violet-50 to-white dark:from-violet-500/10 dark:to-slate-900/40 border-violet-200 dark:border-violet-500/30 text-violet-800 dark:text-violet-200",
    blue:    "from-blue-50 to-white dark:from-blue-500/10 dark:to-slate-900/40 border-blue-200 dark:border-blue-500/30 text-blue-800 dark:text-blue-200",
    fuchsia: "from-fuchsia-50 to-white dark:from-fuchsia-500/10 dark:to-slate-900/40 border-fuchsia-200 dark:border-fuchsia-500/30 text-fuchsia-800 dark:text-fuchsia-200",
    teal:    "from-teal-50 to-white dark:from-teal-500/10 dark:to-slate-900/40 border-teal-200 dark:border-teal-500/30 text-teal-800 dark:text-teal-200",
  }[m.color] || "";
  return (
    <section>
      <SectionLabel icon={AlertTriangle}>Mistake type</SectionLabel>
      <div className={`mt-2 rounded-2xl border bg-gradient-to-br p-4 flex items-start gap-3 ${bg}`}>
        <div className="size-10 rounded-xl bg-white/70 dark:bg-slate-900/60 grid place-items-center shrink-0">
          <Icon className="size-5" strokeWidth={2.4} />
        </div>
        <div className="min-w-0">
          <div className="font-bold text-[14px] tracking-tight">{m.label}</div>
          <div className="text-[12.5px] opacity-80 mt-0.5">{m.tip}</div>
        </div>
      </div>
    </section>
  );
}

function TimeAnalysis({ you, avg, top }: { you: number; avg: number; top: number }) {
  const max = Math.max(you, avg, top, 30);
  const rows = [
    { label: "Top students", value: top, color: "bg-emerald-500", accent: "text-emerald-700 dark:text-emerald-300" },
    { label: "You",           value: you, color: "bg-blue-600",    accent: "text-blue-700 dark:text-blue-300" },
    { label: "Avg student",   value: avg, color: "bg-slate-400 dark:bg-slate-600", accent: "text-slate-700 dark:text-slate-300" },
  ];
  const verdict = you <= top ? "Elite pace" : you <= avg ? "On pace" : "Slower than average";
  return (
    <section>
      <SectionLabel icon={Clock}>Time analysis</SectionLabel>
      <div className="mt-2 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 md:p-5 bg-white dark:bg-slate-900/40 space-y-3">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[110px_minmax(0,1fr)_60px] items-center gap-3">
            <div className={`text-[12px] font-semibold ${r.accent}`}>{r.label}</div>
            <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <motion.div
                className={`h-full ${r.color} rounded-full`}
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, (r.value / max) * 100)}%` }}
                transition={{ type: "spring", stiffness: 140, damping: 22 }}
              />
            </div>
            <div className="text-[12px] font-semibold tabular-nums text-right text-slate-700 dark:text-slate-300">{formatSec(r.value)}</div>
          </div>
        ))}
        <div className={`text-[11.5px] font-semibold flex items-center gap-1.5 pt-1 ${
          you <= top ? "text-emerald-700 dark:text-emerald-300" :
          you <= avg ? "text-blue-700 dark:text-blue-300" :
                       "text-amber-700 dark:text-amber-300"
        }`}>
          <TrendingUp className="size-3.5" /> {verdict}
        </div>
      </div>
    </section>
  );
}

function ConfidenceAnalysis({ confidence, tone }: { confidence?: "low" | "med" | "high"; tone: Tone }) {
  if (!confidence || tone === "skipped") return null;
  const overconfident = confidence === "high" && tone === "wrong";
  const goodIntuition = confidence === "low" && tone === "correct";
  if (!overconfident && !goodIntuition) return null;
  return (
    <section>
      <SectionLabel icon={Brain}>Confidence check</SectionLabel>
      <div className={`mt-2 rounded-2xl border p-4 md:p-5 ${
        overconfident
          ? "border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10"
          : "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10"
      }`}>
        <div className={`flex items-center gap-2 font-bold text-[14px] ${
          overconfident ? "text-amber-800 dark:text-amber-200" : "text-emerald-800 dark:text-emerald-200"
        }`}>
          {overconfident ? <AlertTriangle className="size-4" /> : <Award className="size-4" />}
          {overconfident ? "Overconfidence trap" : "Trust your intuition"}
        </div>
        <p className={`mt-1.5 text-[13px] leading-relaxed ${
          overconfident ? "text-amber-900/80 dark:text-amber-100/80" : "text-emerald-900/80 dark:text-emerald-100/80"
        }`}>
          {overconfident
            ? "You marked this as 'Confident' but got it wrong. This concept feels familiar but has a hidden gap — revise it deeply, don't skim."
            : "You marked yourself as unsure but nailed it. Your instincts are sharper than you think — trust them under pressure."}
        </p>
      </div>
    </section>
  );
}

function LearningActions({ q, tone }: { q: MockQuestion; tone: Tone }) {
  const actions: { label: string; icon: typeof Sparkles; onClick: () => void; primary?: boolean }[] = [
    { label: "Flashcard",         icon: Layers,        onClick: () => toast.success("Added to flashcards"), primary: tone === "wrong" },
    { label: "Note",              icon: FileText,      onClick: () => toast.success("Saved to notes") },
    { label: "Ask Raman",         icon: MessageSquare, onClick: () => toast.success("Raman is analysing…"), primary: tone === "wrong" },
    { label: "Similar PYQs",      icon: Search,        onClick: () => toast.success("Finding similar PYQs…") },
    { label: "Practice similar",  icon: ArrowUpRight,  onClick: () => toast.success("Building practice set…") },
    { label: "Watch",             icon: Play,          onClick: () => toast.info("Video explanation coming soon") },
    { label: "Save concept",      icon: StickyNote,    onClick: () => toast.success(`Saved ${q.topic || "concept"}`) },
    { label: "Bookmark",          icon: Bookmark,      onClick: () => toast.success("Bookmarked") },
  ];
  return (
    <section>
      <SectionLabel icon={Sparkles}>Actions</SectionLabel>
      <div className="mt-2 flex items-center gap-1.5 flex-wrap">
        {actions.map((a) => {
          const Icon = a.icon;
          return (
            <button
              key={a.label}
              onClick={a.onClick}
              className={`h-9 px-3 rounded-xl text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition ${
                a.primary
                  ? "bg-blue-600 hover:bg-blue-500 text-white shadow-sm"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="size-3.5" /> {a.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function ConceptCard({ name, tone, q }: { name: string; tone: Tone; q: MockQuestion }) {
  // Rough mastery estimation from difficulty + tone
  const mastery = tone === "correct" ? (q.difficulty === "hard" ? 88 : q.difficulty === "medium" ? 74 : 62)
                : tone === "wrong"   ? (q.difficulty === "hard" ? 30 : q.difficulty === "medium" ? 42 : 55)
                                     : 40;
  const importance = q.difficulty === "hard" ? "High" : q.difficulty === "medium" ? "Medium" : "Low";
  const nextRevision = tone === "correct" ? "in 7 days" : tone === "wrong" ? "tomorrow" : "in 3 days";
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-50 to-white dark:from-slate-900/70 dark:to-slate-950/40 p-4">
      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Concept</div>
      <div className="mt-1 font-bold text-[14.5px] text-slate-900 dark:text-slate-100 tracking-tight">{name}</div>

      <div className="mt-3">
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
          <span>Mastery</span>
          <span className={`tabular-nums ${mastery >= 75 ? "text-emerald-700 dark:text-emerald-300" : mastery >= 50 ? "text-blue-700 dark:text-blue-300" : "text-rose-700 dark:text-rose-300"}`}>{mastery}%</span>
        </div>
        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <motion.div
            className={`h-full rounded-full ${mastery >= 75 ? "bg-emerald-500" : mastery >= 50 ? "bg-blue-500" : "bg-rose-500"}`}
            initial={{ width: 0 }}
            animate={{ width: `${mastery}%` }}
            transition={{ type: "spring", stiffness: 120, damping: 22 }}
          />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[11.5px]">
        <StatRow label="Importance"   value={importance} />
        <StatRow label="Difficulty"   value={q.difficulty} className="capitalize" />
        <StatRow label="Prev mistakes" value={tone === "wrong" ? "2 recent" : "None"} />
        <StatRow label="Next revision" value={nextRevision} />
      </div>

      <button
        onClick={() => toast.success(`Opened ${name}`)}
        className="mt-3 w-full h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1 transition"
      >
        Open concept <ArrowRight className="size-3" />
      </button>
    </div>
  );
}

function StatRow({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-widest font-semibold text-slate-500 dark:text-slate-500">{label}</div>
      <div className={`text-[12.5px] font-semibold text-slate-900 dark:text-slate-100 ${className}`}>{value}</div>
    </div>
  );
}

function MetaCard({ q, source }: { q: MockQuestion; source: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-4 space-y-2 text-[12px]">
      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">Details</div>
      <MetaRow k="Topic"    v={q.topic || "—"} />
      <MetaRow k="Subject"  v={q.subject || "—"} />
      {q.chapter && <MetaRow k="Chapter" v={q.chapter} />}
      <MetaRow k="Source"   v={source} className="capitalize" />
      <MetaRow k="Marks"    v={`+${q.marks}`} />
      <MetaRow k="Negative" v={`−${q.negative}`} />
    </div>
  );
}

function MetaRow({ k, v, className = "" }: { k: string; v: string; className?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-slate-500 dark:text-slate-400">{k}</span>
      <span className={`font-semibold text-slate-900 dark:text-slate-100 truncate text-right ${className}`}>{v}</span>
    </div>
  );
}
