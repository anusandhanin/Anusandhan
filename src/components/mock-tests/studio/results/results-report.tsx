/**
 * Premium Results Report — Apple Fitness inspired.
 * A calm, encouraging post-exam report. 10 sections, animated, warm-white.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Trophy, Target, Gauge, Timer, Brain, Sparkles, TrendingUp, TrendingDown,
  Flame, Award, Share2, Download, Play, BookOpen, Layers, MessageSquare,
  RotateCcw, Wand2, CheckCircle2, XCircle, Minus, ChevronRight, Zap,
} from "lucide-react";
import { playSoundEvent } from "@/lib/sound/events";
import type { MockTest, MockAttempt, MockQuestion, MockAnswerState, QType } from "@/lib/mock-tests";
import { QTYPE_META } from "@/lib/mock-tests";
import { recoveryFor } from "@/lib/mock-intelligence";

/* ============================== helpers ============================== */

function useCountUp(target: number, duration = 1200, start = true) {
  const [v, setV] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!start) return;
    if (reduce) { setV(target); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setV(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, start, reduce]);
  return v;
}

const norm = (x: unknown) =>
  Array.isArray(x) ? x.map((v) => String(v).trim().toLowerCase()).sort().join("|") : String(x ?? "").trim().toLowerCase();

function isCorrect(q: MockQuestion, a?: MockAnswerState) {
  if (!a) return false;
  const s = a.selected !== undefined ? norm(a.selected) : norm(a.text);
  const ans = norm(q.answer);
  return !!s && s === ans;
}

function isAnswered(a?: MockAnswerState) {
  return !!a && (a.selected !== undefined || (!!a.text && a.text.length > 0));
}

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/* ============================== primitives ============================== */

function Section({
  eyebrow, title, subtitle, children, delay = 0,
}: { eyebrow: string; title: string; subtitle?: string; children: React.ReactNode; delay?: number }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-[28px] border border-black/[0.04] bg-white/70 backdrop-blur-sm p-6 md:p-8 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_20px_40px_-24px_rgba(15,23,42,0.12)]"
    >
      <div className="mb-6">
        <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">{eyebrow}</div>
        <h2 className="mt-1 font-heading text-2xl md:text-[28px] font-semibold tracking-tight text-slate-900">{title}</h2>
        {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children}
    </motion.section>
  );
}

function StatBlock({
  label, value, suffix, hint, tone = "slate",
}: { label: string; value: number | string; suffix?: string; hint?: string; tone?: "slate" | "blue" | "emerald" | "amber" | "rose" | "violet" }) {
  const tones: Record<string, string> = {
    slate: "text-slate-900",
    blue: "text-blue-600",
    emerald: "text-emerald-600",
    amber: "text-amber-600",
    rose: "text-rose-600",
    violet: "text-indigo-600",
  };
  return (
    <div className="rounded-2xl bg-slate-50/70 border border-black/[0.03] px-4 py-3.5">
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl md:text-[26px] font-semibold tabular-nums ${tones[tone]}`}>
        {value}{suffix && <span className="text-base text-slate-400 font-normal ml-0.5">{suffix}</span>}
      </div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

/* ============================== 1) HERO ============================== */

function Hero({
  test, attempt, scorePct, percentile, readiness,
}: { test: MockTest; attempt: MockAttempt; scorePct: number; percentile: number; readiness: number }) {
  const s = useCountUp(scorePct);
  const p = useCountUp(percentile);
  const r = useCountUp(readiness);
  const dateStr = new Date(attempt.submittedAt || attempt.startedAt).toLocaleDateString(undefined, {
    weekday: "long", day: "numeric", month: "long",
  });

  return (
    <motion.section
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-[32px] border border-black/[0.04] bg-gradient-to-br from-white via-white to-blue-50/50 p-8 md:p-12 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_30px_60px_-30px_rgba(59,130,246,0.18)]"
    >
      <div aria-hidden className="absolute -right-24 -top-24 size-72 rounded-full bg-blue-400/10 blur-3xl" />
      <div aria-hidden className="absolute -left-16 -bottom-16 size-64 rounded-full bg-emerald-400/10 blur-3xl" />

      <div className="relative flex flex-wrap items-center gap-3 mb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 text-white px-3 py-1 text-xs font-semibold">
          <Trophy className="size-3.5" /> {test.exam.toUpperCase()}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 px-3 py-1 text-xs font-semibold">
          <CheckCircle2 className="size-3.5" /> Completed
        </span>
        <span className="text-xs text-slate-500">{dateStr}</span>
      </div>

      <div className="relative grid gap-8 md:gap-12 md:grid-cols-3">
        <BigMetric label="Score" value={s} suffix="%" tone="blue" caption={`${attempt.score}/${attempt.maxScore} marks`} />
        <BigMetric label="Percentile" value={p} suffix="" tone="violet" caption={`Better than ${Math.round(p)}% of attempts`} bigSuffix="th" />
        <BigMetric label="Readiness" value={r} suffix="%" tone="emerald" caption={readiness >= 75 ? "Exam-ready" : readiness >= 55 ? "Nearly there" : "Building"} />
      </div>

      <div className="relative mt-10 h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
      <div className="relative mt-6 text-[13px] text-slate-600 max-w-2xl">
        <span className="font-medium text-slate-900">{test.title}</span> — a snapshot of your effort today. Take a breath, then read below to see exactly what to sharpen next.
      </div>
    </motion.section>
  );
}

function BigMetric({
  label, value, suffix, bigSuffix, tone, caption,
}: { label: string; value: number; suffix?: string; bigSuffix?: string; tone: "blue" | "emerald" | "violet"; caption?: string }) {
  const colors: Record<string, string> = {
    blue: "from-blue-600 to-sky-500",
    emerald: "from-emerald-600 to-teal-500",
    violet: "from-indigo-600 to-rose-500",
  };
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className={`bg-gradient-to-br ${colors[tone]} bg-clip-text text-transparent font-heading text-6xl md:text-7xl font-semibold tabular-nums tracking-tight`}>
          {Math.round(value)}
        </span>
        {bigSuffix && <span className="text-2xl md:text-3xl font-semibold text-slate-400">{bigSuffix}</span>}
        {suffix && <span className="text-2xl md:text-3xl font-semibold text-slate-400">{suffix}</span>}
      </div>
      {caption && <div className="mt-2 text-sm text-slate-500">{caption}</div>}
    </div>
  );
}

/* ============================== 2) SUMMARY STATS ============================== */

function SummaryStats({
  scorePct, percentile, readiness, confidence, consistency, xp, rank,
}: { scorePct: number; percentile: number; readiness: number; confidence: number; consistency: number; xp: number; rank: number }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
      <StatBlock label="Score" value={scorePct} suffix="%" tone="blue" />
      <StatBlock label="Percentile" value={ordinal(percentile)} tone="violet" />
      <StatBlock label="Rank" value={`#${rank}`} tone="slate" hint="Within cohort" />
      <StatBlock label="Readiness" value={readiness} suffix="%" tone="emerald" />
      <StatBlock label="Confidence" value={confidence} suffix="%" tone="amber" />
      <StatBlock label="Consistency" value={consistency} suffix="%" tone="blue" />
      <StatBlock label="XP Earned" value={`+${xp}`} tone="violet" />
    </div>
  );
}

/* ============================== 3) PERFORMANCE RINGS ============================== */

function PerformanceRings({
  accuracy, speed, coverage, confidence, timeMgmt,
}: { accuracy: number; speed: number; coverage: number; confidence: number; timeMgmt: number }) {
  const rings = [
    { label: "Accuracy", value: accuracy, color: "#3b82f6", ring: "stroke-blue-500" },
    { label: "Speed", value: speed, color: "#10b981", ring: "stroke-emerald-500" },
    { label: "Coverage", value: coverage, color: "#6366f1", ring: "stroke-indigo-500" },
    { label: "Confidence", value: confidence, color: "#f59e0b", ring: "stroke-amber-500" },
    { label: "Time Mgmt", value: timeMgmt, color: "#ef4444", ring: "stroke-rose-500" },
  ];
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
      {rings.map((r, i) => <Ring key={r.label} {...r} delay={i * 0.08} />)}
    </div>
  );
}

function Ring({ label, value, color, delay = 0 }: { label: string; value: number; color: string; delay?: number }) {
  const v = useCountUp(value, 1300);
  const R = 44; const C = 2 * Math.PI * R;
  const off = C - (Math.min(100, Math.max(0, v)) / 100) * C;
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }} transition={{ delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col items-center rounded-2xl bg-slate-50/60 border border-black/[0.03] p-4"
    >
      <div className="relative">
        <svg width="112" height="112" viewBox="0 0 112 112">
          <circle cx="56" cy="56" r={R} strokeWidth="10" className="fill-none stroke-slate-200" />
          <circle
            cx="56" cy="56" r={R} strokeWidth="10" strokeLinecap="round" fill="none"
            stroke={color}
            style={{
              strokeDasharray: C, strokeDashoffset: off,
              transform: "rotate(-90deg)", transformOrigin: "56px 56px",
              transition: "stroke-dashoffset 1.3s cubic-bezier(0.22,1,0.36,1)",
              filter: `drop-shadow(0 0 6px ${color}55)`,
            }}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <div className="text-xl font-semibold tabular-nums text-slate-900">{Math.round(v)}<span className="text-slate-400 text-sm">%</span></div>
        </div>
      </div>
      <div className="mt-2 text-xs font-medium text-slate-600">{label}</div>
    </motion.div>
  );
}

/* ============================== 4) TIMELINE ============================== */

function ImprovementTimeline({ series, previous, current }: { series: number[]; previous: number | null; current: number }) {
  const [range, setRange] = useState<"week" | "month">("week");
  const data = range === "week" ? series.slice(-7) : series.slice(-30);
  const w = 640, h = 180, pad = 28;
  const max = Math.max(100, ...data);
  const min = 0;
  const step = (w - pad * 2) / Math.max(1, data.length - 1);
  const points = data.map((v, i) => [pad + i * step, h - pad - ((v - min) / (max - min)) * (h - pad * 2)] as const);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const area = `${path} L ${points[points.length - 1][0].toFixed(1)} ${h - pad} L ${pad} ${h - pad} Z`;
  const delta = previous !== null ? current - previous : 0;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          {previous !== null ? (
            <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${delta >= 0 ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70" : "bg-rose-50 text-rose-700 border border-rose-200/70"}`}>
              {delta >= 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
              {delta >= 0 ? "+" : ""}{delta}% vs previous mock
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 text-slate-700 px-3 py-1 text-xs font-semibold">
              <Sparkles className="size-3.5" /> First mock — baseline set
            </span>
          )}
        </div>
        <div className="inline-flex rounded-full bg-slate-100 p-1">
          {(["week", "month"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setRange(k)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition ${range === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
            >
              {k === "week" ? "Weekly" : "Monthly"}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-gradient-to-b from-blue-50/50 to-transparent border border-black/[0.03] p-4">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" preserveAspectRatio="none">
          <defs>
            <linearGradient id="lineFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1={pad} x2={w - pad} y1={pad + (h - pad * 2) * f} y2={pad + (h - pad * 2) * f} stroke="#e2e8f0" strokeDasharray="2 4" />
          ))}
          <motion.path
            d={area} fill="url(#lineFill)"
            initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.8, delay: 0.4 }}
          />
          <motion.path
            d={path} fill="none" stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
            initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.1, ease: "easeInOut" }}
          />
          {points.map((p, i) => (
            <motion.circle
              key={i} cx={p[0]} cy={p[1]} r={i === points.length - 1 ? 5 : 3}
              fill={i === points.length - 1 ? "#3b82f6" : "#fff"} stroke="#3b82f6" strokeWidth="2"
              initial={{ opacity: 0, scale: 0 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }}
              transition={{ delay: 0.6 + i * 0.05, duration: 0.3 }}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}

/* ============================== 5) MISTAKE DONUT ============================== */

type MistakeKey = "conceptual" | "careless" | "guessing" | "calculation" | "timePressure" | "skipped";
const MISTAKE_META: Record<MistakeKey, { label: string; color: string; hint: string }> = {
  conceptual:   { label: "Conceptual",    color: "#ef4444", hint: "Concept gap — revise theory" },
  careless:     { label: "Careless",      color: "#f59e0b", hint: "Right idea, wrong click" },
  guessing:     { label: "Guessing",      color: "#a855f7", hint: "Low confidence responses" },
  calculation:  { label: "Calculation",   color: "#3b82f6", hint: "Arithmetic slip" },
  timePressure: { label: "Time Pressure", color: "#ec4899", hint: "Rushed under pressure" },
  skipped:      { label: "Skipped",       color: "#94a3b8", hint: "Left blank" },
};

function classifyMistakes(test: MockTest, attempt: MockAttempt): Record<MistakeKey, number> {
  const out: Record<MistakeKey, number> = { conceptual: 0, careless: 0, guessing: 0, calculation: 0, timePressure: 0, skipped: 0 };
  for (const q of test.questions) {
    const a = attempt.answers[q.id];
    if (!isAnswered(a)) { out.skipped++; continue; }
    if (isCorrect(q, a)) continue;
    const sec = Math.round((a?.timeSpentMs || 0) / 1000);
    const est = q.estimatedSeconds || 60;
    if (a?.confidence === "low") { out.guessing++; continue; }
    if (sec < est * 0.4) { out.careless++; continue; }
    if (sec > est * 1.6) { out.timePressure++; continue; }
    const topic = (q.topic || "").toLowerCase();
    if (/math|calc|number|arith|quant/.test(topic) || q.type === "numerical") { out.calculation++; continue; }
    out.conceptual++;
  }
  return out;
}

function MistakeDonut({ counts }: { counts: Record<MistakeKey, number> }) {
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  const entries = (Object.keys(counts) as MistakeKey[]).map((k) => ({ k, n: counts[k] })).filter((e) => e.n > 0);
  const R = 78; const C = 2 * Math.PI * R;
  let acc = 0;

  return (
    <div className="grid md:grid-cols-[220px_1fr] gap-6 items-center">
      <div className="relative mx-auto">
        <svg width="220" height="220" viewBox="0 0 220 220">
          <circle cx="110" cy="110" r={R} strokeWidth="22" className="fill-none stroke-slate-100" />
          {total > 0 && entries.map((e, i) => {
            const frac = e.n / total;
            const len = frac * C;
            const dashArr = `${len} ${C - len}`;
            const dashOff = -acc;
            acc += len;
            return (
              <motion.circle
                key={e.k} cx="110" cy="110" r={R} strokeWidth="22" fill="none"
                stroke={MISTAKE_META[e.k].color} strokeLinecap="butt"
                initial={{ strokeDasharray: `0 ${C}` }}
                whileInView={{ strokeDasharray: dashArr, strokeDashoffset: dashOff }}
                viewport={{ once: true }}
                transition={{ duration: 0.9, delay: 0.1 + i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                style={{ transform: "rotate(-90deg)", transformOrigin: "110px 110px" }}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-3xl font-semibold tabular-nums text-slate-900">{total}</div>
            <div className="text-xs text-slate-500 mt-0.5">to review</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {(Object.keys(MISTAKE_META) as MistakeKey[]).map((k) => {
          const n = counts[k]; const pct = total ? Math.round((n / total) * 100) : 0;
          return (
            <div key={k} className="flex items-center gap-3 rounded-xl bg-slate-50/60 border border-black/[0.03] px-3 py-2.5">
              <span className="size-2.5 rounded-full shrink-0" style={{ background: MISTAKE_META[k].color }} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-800">{MISTAKE_META[k].label}</span>
                  <span className="text-xs text-slate-500 tabular-nums">{n} · {pct}%</span>
                </div>
                <div className="text-[11px] text-slate-500 truncate">{MISTAKE_META[k].hint}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================== 6) TOPIC HEATMAP ============================== */

function TopicHeatmap({ topics, onSelect }: { topics: { key: string; accuracy: number; total: number }[]; onSelect?: (k: string) => void }) {
  if (topics.length === 0) {
    return <div className="text-sm text-slate-500">No topic data captured for this test.</div>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {topics.map((t, i) => {
        const tone =
          t.accuracy >= 75 ? { bg: "bg-emerald-500/90 hover:bg-emerald-500", text: "text-white", ring: "ring-emerald-200" }
          : t.accuracy >= 50 ? { bg: "bg-amber-500/90 hover:bg-amber-500", text: "text-white", ring: "ring-amber-200" }
          : { bg: "bg-rose-500/90 hover:bg-rose-500", text: "text-white", ring: "ring-rose-200" };
        return (
          <motion.button
            key={t.key} onClick={() => onSelect?.(t.key)}
            initial={{ opacity: 0, y: 6 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
            transition={{ delay: i * 0.02, duration: 0.35 }}
            className={`group inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold shadow-sm ring-1 ring-inset ${tone.bg} ${tone.text} ${tone.ring} transition`}
          >
            <span className="truncate max-w-[180px]">{t.key}</span>
            <span className="tabular-nums opacity-90">{t.accuracy}%</span>
            <span className="opacity-60 text-[10px]">({t.total})</span>
          </motion.button>
        );
      })}
      <div className="w-full flex items-center gap-3 mt-2 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-emerald-500" /> Strong ≥ 75%</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-amber-500" /> Developing 50–74%</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-rose-500" /> Weak &lt; 50%</span>
      </div>
    </div>
  );
}

/* ============================== 7) QUESTION-TYPE ============================== */

const QTYPE_GROUP: { key: string; label: string; match: QType[] }[] = [
  { key: "MCQ",       label: "MCQ (Single)",   match: ["mcq_single", "true_false"] },
  { key: "MSQ",       label: "MSQ (Multi)",    match: ["mcq_multi"] },
  { key: "Integer",   label: "Integer / Fill", match: ["fill_blank", "one_word"] },
  { key: "Assertion", label: "Assertion",      match: ["assertion_reason"] },
  { key: "Numerical", label: "Numerical",      match: ["numerical"] },
  { key: "Matrix",    label: "Matrix Match",   match: ["match"] },
];

function QuestionTypeAnalytics({ test, attempt }: { test: MockTest; attempt: MockAttempt }) {
  const rows = QTYPE_GROUP.map((g) => {
    const qs = test.questions.filter((q) => g.match.includes(q.type));
    const total = qs.length;
    let correct = 0, timeMs = 0, answered = 0;
    for (const q of qs) {
      const a = attempt.answers[q.id];
      if (isAnswered(a)) answered++;
      if (isCorrect(q, a)) correct++;
      timeMs += a?.timeSpentMs || 0;
    }
    const acc = total ? Math.round((correct / total) * 100) : 0;
    const avgSec = answered ? Math.round(timeMs / 1000 / answered) : 0;
    return { ...g, total, correct, acc, avgSec, answered };
  }).filter((r) => r.total > 0);

  if (rows.length === 0) {
    return <div className="text-sm text-slate-500">This test used a single question type — richer analytics unlock with mixed papers.</div>;
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((r, i) => (
        <motion.div
          key={r.key}
          initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
          transition={{ delay: i * 0.06, duration: 0.4 }}
          className="rounded-2xl bg-white border border-black/[0.05] p-4 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-slate-800">{r.label}</div>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">{r.total} Qs</span>
          </div>
          <div className="mt-2 flex items-end gap-3">
            <div className="text-3xl font-semibold tabular-nums text-slate-900">{r.acc}<span className="text-lg text-slate-400">%</span></div>
            <div className="pb-1 text-xs text-slate-500">{r.correct}/{r.total} correct</div>
          </div>
          <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <motion.div
              initial={{ width: 0 }} whileInView={{ width: `${r.acc}%` }} viewport={{ once: true }}
              transition={{ duration: 0.9, delay: 0.2 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}
              className={`h-full ${r.acc >= 70 ? "bg-emerald-500" : r.acc >= 40 ? "bg-amber-500" : "bg-rose-500"}`}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
            <span>Avg time · <b className="text-slate-700 tabular-nums">{r.avgSec}s</b></span>
            <span>Answered · <b className="text-slate-700 tabular-nums">{r.answered}</b></span>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

/* ============================== 8) ADAPTIVE INTELLIGENCE ============================== */

function AdaptiveIntelligence({
  nextMock, expectedImprovement, weakConcepts, estimatedPercentile, readiness,
}: { nextMock: string; expectedImprovement: number; weakConcepts: string[]; estimatedPercentile: number; readiness: number }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 text-white p-6 shadow-[0_20px_40px_-20px_rgba(59,130,246,0.5)]">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider backdrop-blur">
          <Sparkles className="size-3.5" /> Recommended next
        </div>
        <div className="mt-3 text-2xl font-semibold">{nextMock}</div>
        <div className="mt-1 text-sm text-white/85">Calibrated to your weakest areas and today's pace.</div>
        <div className="mt-5 grid grid-cols-3 gap-3">
          <MiniStat label="Expected +Δ" value={`+${expectedImprovement}%`} />
          <MiniStat label="Est. percentile" value={ordinal(estimatedPercentile)} />
          <MiniStat label="Readiness after" value={`${Math.min(99, readiness + expectedImprovement)}%`} />
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 border border-black/[0.04] p-6">
        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Weakest concepts</div>
        <div className="mt-3 space-y-2">
          {weakConcepts.length === 0 ? (
            <div className="text-sm text-slate-600">Clean sweep — nothing critical to patch. Move up a difficulty level.</div>
          ) : weakConcepts.slice(0, 5).map((c, i) => (
            <div key={c} className="flex items-center gap-3 rounded-xl bg-white border border-black/[0.04] px-3 py-2.5">
              <span className="size-6 rounded-full bg-rose-500/10 text-rose-600 text-xs font-bold grid place-items-center">{i + 1}</span>
              <span className="text-sm font-medium text-slate-800 truncate flex-1">{c}</span>
              <ChevronRight className="size-4 text-slate-400" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/15 backdrop-blur px-3 py-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-white/70">{label}</div>
      <div className="mt-0.5 text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}

/* ============================== 9) ACTION CARDS ============================== */

function ActionGrid({
  onRetry, onRecovery, onShare, onDownload,
}: { onRetry: () => void; onRecovery: () => void; onShare: () => void; onDownload: () => void }) {
  const items: { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; label: string; sub: string; onClick?: () => void; to?: string; primary?: boolean }[] = [
    { icon: RotateCcw,      label: "Retry Wrong Questions",   sub: "Lock in corrections", onClick: onRetry, primary: true },
    { icon: Wand2,          label: "Adaptive Recovery Mock",  sub: "Rebuild from gaps",   onClick: onRecovery, primary: true },
    { icon: Layers,         label: "Generate Flashcards",     sub: "From missed concepts", to: "/ai/flashcards-studio" },
    { icon: BookOpen,       label: "Generate Notes",          sub: "Concise revision doc", to: "/notes/workspace" },
    { icon: Timer,          label: "Revision Planner",        sub: "3-day recovery plan",  to: "/planner" },
    { icon: MessageSquare,  label: "Ask Raman",               sub: "Talk through mistakes", to: "/ai/nova" },
    { icon: Share2,         label: "Share Result",            sub: "Send a snapshot",      onClick: onShare },
    { icon: Download,       label: "Download PDF",            sub: "Full report offline",  onClick: onDownload },
  ];
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {items.map((it, i) => {
        const Icon = it.icon;
        const cls = `group text-left rounded-2xl p-4 transition-all ${
          it.primary
            ? "bg-slate-900 text-white hover:bg-slate-800 shadow-[0_10px_30px_-15px_rgba(15,23,42,0.5)]"
            : "bg-white border border-black/[0.05] hover:border-black/10 hover:shadow-md text-slate-900"
        }`;
        const inner = (
          <>
            <div className={`inline-flex items-center justify-center size-10 rounded-xl mb-3 ${it.primary ? "bg-white/15" : "bg-slate-100 group-hover:bg-slate-200"}`}>
              <Icon className={`size-5 ${it.primary ? "text-white" : "text-slate-700"}`} />
            </div>
            <div className="text-sm font-semibold">{it.label}</div>
            <div className={`text-xs mt-0.5 ${it.primary ? "text-white/70" : "text-slate-500"}`}>{it.sub}</div>
          </>
        );
        if (it.to) return <a key={i} href={it.to} className={cls}>{inner}</a>;
        return <button key={i} onClick={it.onClick} className={cls}>{inner}</button>;
      })}
    </div>
  );
}

/* ============================== 10) ACHIEVEMENTS ============================== */

function Achievements({
  xp, streak, milestones, badges,
}: { xp: number; streak: number; milestones: { label: string; hit: boolean }[]; badges: { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; label: string; color: string }[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
      <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200/60 p-5">
        <div className="flex items-center gap-4">
          <div className="size-14 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 grid place-items-center shadow-lg shadow-amber-500/30">
            <Flame className="size-7 text-white" />
          </div>
          <div>
            <div className="text-3xl font-semibold tabular-nums text-slate-900">{streak} <span className="text-base text-slate-500 font-normal">day streak</span></div>
            <div className="text-sm text-slate-600">+{xp} XP earned this attempt</div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {badges.map((b, i) => {
            const Icon = b.icon;
            return (
              <motion.div
                key={i} initial={{ opacity: 0, scale: 0.7 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }}
                transition={{ delay: i * 0.08, type: "spring", stiffness: 260, damping: 18 }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/80 border border-black/[0.05] px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm"
              >
                <Icon className="size-3.5" style={{ color: b.color }} /> {b.label}
              </motion.div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-black/[0.05] p-5">
        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500 mb-3">Milestones</div>
        <div className="space-y-2">
          {milestones.map((m, i) => (
            <div key={i} className="flex items-center gap-3">
              {m.hit ? <CheckCircle2 className="size-5 text-emerald-500 shrink-0" /> : <Minus className="size-5 text-slate-300 shrink-0" />}
              <span className={`text-sm ${m.hit ? "text-slate-900 font-medium" : "text-slate-500"}`}>{m.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================== 11) MOTIVATIONAL ============================== */

function buildSummary(input: {
  test: MockTest; scorePct: number; delta: number | null;
  strongTopic?: string; weakTopic?: string; pace: "ahead" | "on-track" | "behind";
  quickWins: number; wrongCount: number;
}): string {
  const { test, scorePct, delta, strongTopic, weakTopic, pace, quickWins, wrongCount } = input;
  const opener =
    scorePct >= 85 ? `A commanding ${scorePct}% on ${test.title} — the kind of paper that shows real ownership of the syllabus.`
    : scorePct >= 65 ? `A solid ${scorePct}% on ${test.title} — a paper you can build directly on top of.`
    : scorePct >= 45 ? `${scorePct}% on ${test.title} — an honest attempt with clear traction and equally clear next steps.`
    : `${scorePct}% on ${test.title} — early on the curve, but every mistake here is a shortcut for the real exam.`;

  const trend = delta === null ? "This is your baseline — every future report will measure against today."
    : delta > 0 ? `Momentum is real: +${delta}% over your previous attempt.`
    : delta === 0 ? "You held your score steady — stability is a foundation for the next jump."
    : `You dipped ${Math.abs(delta)}% today, which usually means you stretched into harder material — normal, and reversible.`;

  const strengths = strongTopic ? ` Your grip on ${strongTopic} is holding up well.` : "";
  const gaps = weakTopic ? ` ${weakTopic} is the one topic that would move your score the most next time.` : "";
  const paceLine = pace === "behind" ? " Pace was a touch slow — a timed 10-question warm-up will fix that."
    : pace === "ahead" ? " You moved briskly through the paper — keep that rhythm."
    : " Your pacing was on target for this paper's length.";
  const quick = quickWins > 0 ? ` ${quickWins} quick wins showed real reflex on familiar patterns.` : "";
  const closer = wrongCount === 0
    ? " A clean sheet — try a step-up in difficulty next."
    : ` Retry the ${wrongCount} you missed while the reasoning is fresh — that single act is worth more than a new paper today.`;

  return `${opener} ${trend}${strengths}${gaps}${paceLine}${quick}${closer}`;
}

/* ============================== ROOT ============================== */

export function ResultsReport({
  test, attempt, allAttempts, onRetry, onRecovery,
}: {
  test: MockTest; attempt: MockAttempt; allAttempts: MockAttempt[];
  onRetry: () => void; onRecovery: () => void;
}) {
  const report = useMemo(() => recoveryFor(test, attempt), [test, attempt]);
  const scorePct = attempt.maxScore ? Math.round((Math.max(0, attempt.score || 0) / attempt.maxScore) * 100) : 0;

  // Cohort-ish deterministic surrogates (frontend only; no backend required).
  const percentile = Math.max(1, Math.min(99, Math.round(scorePct * 0.85 + (report.confidenceCal.calibrationScore || 50) * 0.15)));
  const rank = Math.max(1, Math.round(200 - percentile * 1.7));
  const readiness = report.readiness;
  const confidence = report.confidenceCal.calibrationScore;

  // Consistency = 100 - std deviation of accuracy across topics, clamped.
  const topics = useMemo(() => {
    const m = new Map<string, { c: number; t: number }>();
    for (const q of test.questions) {
      const k = q.topic || q.subject || "General";
      const s = m.get(k) || { c: 0, t: 0 };
      s.t++;
      if (isCorrect(q, attempt.answers[q.id])) s.c++;
      m.set(k, s);
    }
    return Array.from(m.entries()).map(([key, v]) => ({ key, accuracy: Math.round((v.c / v.t) * 100), total: v.t }));
  }, [test, attempt]);

  const consistency = useMemo(() => {
    if (topics.length < 2) return 90;
    const mean = topics.reduce((s, t) => s + t.accuracy, 0) / topics.length;
    const variance = topics.reduce((s, t) => s + Math.pow(t.accuracy - mean, 2), 0) / topics.length;
    const std = Math.sqrt(variance);
    return Math.max(20, Math.min(99, Math.round(100 - std)));
  }, [topics]);

  const xp = Math.round(scorePct * 5 + (attempt.correct || 0) * 3);

  // Rings
  const accuracy = attempt.accuracy || 0;
  const answered = (attempt.correct || 0) + (attempt.wrong || 0);
  const secPer = answered ? (attempt.durationUsedSec || 0) / answered : 0;
  const ideal = Math.max(1, (test.durationMinutes * 60) / Math.max(1, test.questions.length));
  const speedRing = Math.max(20, Math.min(100, Math.round((ideal / Math.max(1, secPer)) * 100)));
  const coverage = Math.round((answered / Math.max(1, test.questions.length)) * 100);
  const timeMgmt = Math.max(20, Math.min(100, 100 - Math.round((report.timeMgmt.rushedCount + report.timeMgmt.overthoughtCount) / Math.max(1, test.questions.length) * 100)));

  // Series (prior attempts on same test)
  const priorSeries = useMemo(() => {
    const sorted = [...allAttempts].filter((a) => a.status === "submitted" && a.maxScore).sort((a, b) => (a.submittedAt || 0) - (b.submittedAt || 0));
    const arr = sorted.map((a) => Math.round((Math.max(0, a.score || 0) / (a.maxScore || 1)) * 100));
    if (arr.length === 0) arr.push(scorePct);
    return arr;
  }, [allAttempts, scorePct]);
  const previous = priorSeries.length > 1 ? priorSeries[priorSeries.length - 2] : null;

  // Mistake donut
  const mistakes = useMemo(() => classifyMistakes(test, attempt), [test, attempt]);

  // Adaptive
  const weakConcepts = report.weakTopics.map((t) => t.key);
  const expectedImprovement = Math.min(30, Math.round((100 - scorePct) * 0.35));
  const estimatedPercentile = Math.min(99, percentile + Math.round(expectedImprovement * 0.6));
  const nextMock = report.weakTopics[0] ? `Focused mock — ${report.weakTopics[0].key}` : `Mixed-topic ${test.exam.toUpperCase()} mock`;

  // Achievements
  const streak = Math.max(1, allAttempts.filter((a) => a.status === "submitted").length);
  const badges: { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; label: string; color: string }[] = [];
  if (scorePct >= 80) badges.push({ icon: Trophy, label: "High scorer", color: "#f59e0b" });
  if ((attempt.correct || 0) >= 10) badges.push({ icon: Zap, label: "10+ correct", color: "#3b82f6" });
  if (accuracy >= 75) badges.push({ icon: Target, label: "Sharpshooter", color: "#10b981" });
  if (report.timeMgmt.quickWins >= 3) badges.push({ icon: Timer, label: "Quick reflex", color: "#6366f1" });

  // Sound scaffolding — dispatch celebratory events on first mount for this attempt.
  useEffect(() => {
    playSoundEvent("mock_submitted");
    if (scorePct >= 80 || badges.length >= 2) playSoundEvent("achievement_unlocked");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt.id]);
  if (badges.length === 0) badges.push({ icon: Award, label: "Attempt logged", color: "#64748b" });
  const milestones = [
    { label: "Completed the full paper", hit: (attempt.correct || 0) + (attempt.wrong || 0) + (attempt.skipped || 0) >= test.questions.length },
    { label: "Crossed 60% accuracy", hit: accuracy >= 60 },
    { label: "Attempted every section", hit: coverage >= 90 },
    { label: `Answered ${test.questions.length} questions`, hit: answered >= test.questions.length * 0.9 },
  ];

  // Summary paragraph
  const summary = buildSummary({
    test, scorePct, delta: previous !== null ? scorePct - previous : null,
    strongTopic: report.strongTopics[0]?.key, weakTopic: report.weakTopics[0]?.key,
    pace: report.pace.pace, quickWins: report.timeMgmt.quickWins, wrongCount: attempt.wrong || 0,
  });

  const rootRef = useRef<HTMLDivElement>(null);
  const onShare = async () => {
    const text = `Just scored ${scorePct}% (${ordinal(percentile)} percentile) on ${test.title} in Anusandhan.`;
    try {
      if (navigator.share) await navigator.share({ title: "My mock result", text });
      else { await navigator.clipboard.writeText(text); }
    } catch { /* user dismissed */ }
  };
  const onDownload = () => { window.print(); };

  return (
    <div ref={rootRef} className="space-y-5 md:space-y-6">
      <Hero test={test} attempt={attempt} scorePct={scorePct} percentile={percentile} readiness={readiness} />

      <Section eyebrow="Section 1" title="At a glance" subtitle="The seven numbers that summarise your attempt.">
        <SummaryStats scorePct={scorePct} percentile={percentile} readiness={readiness} confidence={confidence} consistency={consistency} xp={xp} rank={rank} />
      </Section>

      <Section eyebrow="Section 2" title="Performance rings" subtitle="Five dimensions of exam craft.">
        <PerformanceRings accuracy={accuracy} speed={speedRing} coverage={coverage} confidence={confidence} timeMgmt={timeMgmt} />
      </Section>

      <Section eyebrow="Section 3" title="Improvement timeline" subtitle="Your trajectory across recent attempts.">
        <ImprovementTimeline series={priorSeries} previous={previous} current={scorePct} />
      </Section>

      <Section eyebrow="Section 4" title="Mistake breakdown" subtitle="Every wrong answer, sorted by root cause.">
        <MistakeDonut counts={mistakes} />
      </Section>

      <Section eyebrow="Section 5" title="Topic heatmap" subtitle="Tap any topic to see the questions behind it.">
        <TopicHeatmap topics={topics.sort((a, b) => a.accuracy - b.accuracy)} />
      </Section>

      <Section eyebrow="Section 6" title="Question-type analytics" subtitle="Where your pattern-recognition is strongest.">
        <QuestionTypeAnalytics test={test} attempt={attempt} />
      </Section>

      <Section eyebrow="Section 7" title="Adaptive intelligence" subtitle="The next test, tuned to today's report.">
        <AdaptiveIntelligence
          nextMock={nextMock}
          expectedImprovement={expectedImprovement}
          weakConcepts={weakConcepts}
          estimatedPercentile={estimatedPercentile}
          readiness={readiness}
        />
      </Section>

      <Section eyebrow="Section 8" title="Do next" subtitle="One tap turns this report into action.">
        <ActionGrid onRetry={onRetry} onRecovery={onRecovery} onShare={onShare} onDownload={onDownload} />
      </Section>

      <Section eyebrow="Section 9" title="Achievements" subtitle="Every attempt is a step; here are today's.">
        <Achievements xp={xp} streak={streak} milestones={milestones} badges={badges} />
      </Section>

      <Section eyebrow="Section 10" title="From Raman">
        <p className="text-[15px] md:text-base leading-relaxed text-slate-700 max-w-3xl">
          {summary}
        </p>
      </Section>
    </div>
  );
}

export default ResultsReport;
