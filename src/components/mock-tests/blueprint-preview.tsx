// Blueprint preview — a deterministic, editable summary of what the AI will
// generate BEFORE we call the model. Distributions are computed from the
// current wizard config (question count, difficulty, types, duration). No
// backend calls: this is the "AI Exam Architect" surface students see and
// tweak before hitting Generate.

import { useMemo } from "react";
import { Sparkles, Brain, Timer, Layers, Target, Gauge, BookOpen } from "lucide-react";
import { QTYPE_META, type Difficulty, type QType, type ExamType } from "@/lib/mock-tests";

export type BlueprintInput = {
  exam: ExamType;
  examLabel: string;
  title: string;
  subject: string;
  chapters: string;
  language: string;
  goal: BuilderGoal;
  difficulty: Difficulty;
  count: number;
  durationMinutes: number;
  marks: number;
  negative: number;
  types: QType[];
};

export type BuilderGoal =
  | "practice" | "exam_sim" | "revision" | "speed" | "accuracy"
  | "weak_topic" | "pyq" | "confidence" | "final_revision";

export const GOAL_META: Record<BuilderGoal, { label: string; hint: string }> = {
  practice:       { label: "Practice",         hint: "Balanced coverage, no pressure." },
  exam_sim:       { label: "Exam simulation",  hint: "Official pattern, real timer." },
  revision:       { label: "Revision test",    hint: "Recently studied topics." },
  speed:          { label: "Speed test",       hint: "Shorter timer, more questions." },
  accuracy:       { label: "Accuracy test",    hint: "Fewer questions, tighter marking." },
  weak_topic:     { label: "Weak topics",      hint: "Focus on areas you struggle in." },
  pyq:            { label: "PYQ simulation",   hint: "Previous-year style questions." },
  confidence:     { label: "Confidence boost", hint: "Easier bias to build streaks." },
  final_revision: { label: "Final revision",   hint: "Hard mix, cutoff-facing." },
};

function difficultyMix(d: Difficulty): { easy: number; medium: number; hard: number } {
  if (d === "easy")   return { easy: 70, medium: 25, hard: 5 };
  if (d === "medium") return { easy: 25, medium: 55, hard: 20 };
  if (d === "hard")   return { easy: 10, medium: 35, hard: 55 };
  return { easy: 30, medium: 45, hard: 25 };
}

const COGNITIVE = ["Remember", "Understand", "Apply", "Analyze", "Evaluate", "Create"] as const;
function cognitiveMix(d: Difficulty): number[] {
  if (d === "easy")   return [35, 30, 20, 10, 3, 2];
  if (d === "hard")   return [8, 15, 25, 25, 17, 10];
  return [20, 25, 25, 15, 10, 5];
}

export function BlueprintPreview({
  input, onEdit, onConfirm, onCancel, loading,
}: {
  input: BlueprintInput;
  onEdit: () => void;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}) {
  const { count, durationMinutes, marks, negative, types, difficulty, subject, chapters, examLabel, goal, title, language } = input;

  const mix = difficultyMix(difficulty);
  const cog = cognitiveMix(difficulty);
  const totalMarks = count * marks;
  const perQuestionSec = Math.max(15, Math.round((durationMinutes * 60) / Math.max(1, count)));
  const expectedAccuracy =
    difficulty === "easy" ? 78 : difficulty === "hard" ? 42 : difficulty === "medium" ? 62 : 58;
  const expectedScore = Math.round((expectedAccuracy / 100) * totalMarks - (1 - expectedAccuracy / 100) * count * negative);
  const readinessProjection = Math.min(99, Math.round(expectedAccuracy * 0.9 + 10));

  const chapterList = useMemo(
    () => chapters.split(",").map((s) => s.trim()).filter(Boolean),
    [chapters],
  );

  const insights = useMemo(() => {
    const out: string[] = [];
    if (perQuestionSec < 45) out.push(`Tight timing — ~${perQuestionSec}s per question. Expect a speed-test feel.`);
    if (perQuestionSec > 150) out.push(`Generous timing — great for accuracy and long-form thinking.`);
    if (difficulty === "hard") out.push("Hard bias will pull accuracy down. Aim for correctness, not completion.");
    if (difficulty === "easy") out.push("Easy bias is confidence-building. Cap negative pressure.");
    if (negative >= 1) out.push("Full negative marking mimics the real exam — skip unsure questions.");
    if (types.length === 1) out.push(`Single question type (${QTYPE_META[types[0]]?.label}). Consider mixing MSQ/NAT for variety.`);
    if (goal === "weak_topic" && !chapterList.length) out.push("For weak-topic mode, add 2–3 specific chapters for sharper targeting.");
    if (goal === "exam_sim" && durationMinutes < 60) out.push("Real exam sims usually run 90–180 min. Consider extending duration.");
    if (goal === "speed" && perQuestionSec > 60) out.push("Speed goal — shorten duration or add more questions to force pace.");
    if (!out.length) out.push("Blueprint looks well-balanced. Ready to generate.");
    return out;
  }, [perQuestionSec, difficulty, negative, types, goal, chapterList, durationMinutes]);

  return (
    <div className="space-y-4">
      <div className="p-6 rounded-3xl bg-card border border-border space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
              <Sparkles className="size-3.5" /> AI Blueprint · {GOAL_META[goal].label}
            </div>
            <h2 className="font-heading text-xl font-semibold tracking-tight mt-1">
              {title || `${examLabel} Mock`}
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {examLabel} · {language} · {subject || "General"}
              {chapterList.length ? ` · ${chapterList.length} chapters` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={onEdit} className="px-3 py-1.5 rounded-xl border border-border text-xs font-semibold hover:bg-muted transition">
              Edit blueprint
            </button>
          </div>
        </div>

        {/* Summary tiles */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Tile icon={Layers}  label="Questions" value={count} sub={`${types.length} type${types.length > 1 ? "s" : ""}`} />
          <Tile icon={Timer}   label="Duration"  value={`${durationMinutes}m`} sub={`~${perQuestionSec}s / Q`} />
          <Tile icon={Target}  label="Marks"     value={`${totalMarks}`} sub={`+${marks} / −${negative}`} />
          <Tile icon={Gauge}   label="Readiness" value={`${readinessProjection}%`} sub={`Expected score ${expectedScore}`} accent />
        </div>

        {/* Difficulty distribution */}
        <Section title="Difficulty distribution" icon={Target}>
          <StackBar segments={[
            { label: "Easy",   pct: mix.easy,   color: "bg-emerald-500" },
            { label: "Medium", pct: mix.medium, color: "bg-amber-500" },
            { label: "Hard",   pct: mix.hard,   color: "bg-rose-500" },
          ]} />
        </Section>

        {/* Cognitive distribution (Bloom's) */}
        <Section title="Cognitive load (Bloom's)" icon={Brain}>
          <div className="grid grid-cols-6 gap-1.5">
            {COGNITIVE.map((c, i) => (
              <div key={c} className="text-center">
                <div className="h-16 flex items-end">
                  <div className="w-full rounded-t bg-indigo-500/70 dark:bg-indigo-400/70 transition"
                    style={{ height: `${Math.max(6, cog[i])}%` }} />
                </div>
                <div className="text-[9px] uppercase tracking-wider text-muted-foreground mt-1">{c}</div>
                <div className="text-[10px] font-semibold tabular-nums">{cog[i]}%</div>
              </div>
            ))}
          </div>
        </Section>

        {/* Question types */}
        <Section title="Question types" icon={BookOpen}>
          <div className="flex flex-wrap gap-2">
            {types.map((t) => (
              <span key={t} className="px-2.5 py-1 rounded-full text-[11px] font-semibold border border-border bg-muted/40">
                {QTYPE_META[t]?.label ?? t}
              </span>
            ))}
          </div>
        </Section>

        {/* Time estimation */}
        <Section title="Time estimation" icon={Timer}>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm tabular-nums">
            <MetaLine k="Solving"   v={`${Math.round(durationMinutes * 0.75)}m`} />
            <MetaLine k="Reading"   v={`${Math.round(durationMinutes * 0.10)}m`} />
            <MetaLine k="Review"    v={`${Math.round(durationMinutes * 0.10)}m`} />
            <MetaLine k="Buffer"    v={`${Math.round(durationMinutes * 0.05)}m`} />
          </div>
        </Section>

        {/* AI Insights */}
        <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/30 p-4">
          <div className="text-[11px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5 mb-2">
            <Sparkles className="size-3.5" /> Raman's read on this blueprint
          </div>
          <ul className="space-y-1.5">
            {insights.map((line, i) => (
              <li key={i} className="text-sm text-foreground/90 flex gap-2">
                <span className="text-indigo-500 mt-0.5">•</span><span>{line}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex justify-between pt-2">
          <button onClick={onCancel} className="px-4 py-2 rounded-xl border border-border hover:bg-muted transition text-sm">
            ← Back
          </button>
          <button onClick={onConfirm} disabled={loading}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2.5 rounded-xl font-semibold flex items-center gap-2 disabled:opacity-50 shadow-lg shadow-indigo-500/20 transition">
            <Sparkles className="size-4" />
            {loading ? "Generating…" : "Approve & generate"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Tile({ icon: Icon, label, value, sub, accent }: { icon: any; label: string; value: React.ReactNode; sub?: string; accent?: boolean }) {
  return (
    <div className={`p-4 rounded-2xl border ${accent ? "border-indigo-300 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30" : "border-border bg-card"}`}>
      <div className="flex items-center justify-between">
        <Icon className={`size-4 ${accent ? "text-indigo-600 dark:text-indigo-400" : "text-muted-foreground"}`} />
        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{label}</span>
      </div>
      <div className="text-2xl font-semibold mt-2 tabular-nums leading-none">{value}</div>
      {sub && <div className="text-[11px] text-muted-foreground mt-1">{sub}</div>}
    </div>
  );
}

function Section({ title, icon: Icon, children }: { title: string; icon: any; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5 mb-2">
        <Icon className="size-3.5" /> {title}
      </div>
      {children}
    </div>
  );
}

function StackBar({ segments }: { segments: { label: string; pct: number; color: string }[] }) {
  return (
    <div>
      <div className="h-3 w-full rounded-full overflow-hidden flex bg-muted">
        {segments.map((s) => (
          <div key={s.label} className={s.color} style={{ width: `${s.pct}%` }} />
        ))}
      </div>
      <div className="flex flex-wrap gap-3 mt-2 text-xs">
        {segments.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1.5 tabular-nums">
            <span className={`size-2 rounded-full ${s.color}`} /> {s.label} {s.pct}%
          </span>
        ))}
      </div>
    </div>
  );
}

function MetaLine({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-muted/40 px-3 py-2">
      <span className="text-muted-foreground text-xs">{k}</span>
      <span className="font-semibold">{v}</span>
    </div>
  );
}
