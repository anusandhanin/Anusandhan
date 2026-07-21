import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Sparkles, ArrowRight, ArrowLeft, Loader2, Search, Clock, Target,
  GraduationCap, Rocket, CheckCircle2, ChevronRight, BookOpen,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SkeletonHero, SkeletonList } from "@/components/ui/skeletons/premium";
import { useAuth } from "@/lib/auth";
import { useServerFn } from "@tanstack/react-start";
import { setPrimaryExam } from "@/lib/exam.functions";
import { ExamPicker, type PickedExam } from "@/components/exams/exam-picker";
import type { LearnerProfile, PrimaryGoal, LearnerLevel } from "@/lib/onboarding";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [{ title: "Meet Raman — your teacher" }] }),
  component: OnboardingPage,
});

/* ─────────────────── options (kept intentionally tiny) ─────────────────── */

type ExamOption = { id: string; label: string; emoji: string; level: LearnerLevel; exam?: string };
const EXAM_OPTIONS: ExamOption[] = [
  { id: "school", label: "School",   emoji: "🎒", level: "school" },
  { id: "college", label: "College", emoji: "🎓", level: "college" },
  { id: "jee",     label: "JEE",     emoji: "⚙️", level: "other", exam: "JEE (Main/Advanced)" },
  { id: "neet",    label: "NEET",    emoji: "🩺", level: "other", exam: "NEET" },
  { id: "upsc",    label: "UPSC",    emoji: "🏛", level: "other", exam: "UPSC" },
  { id: "ssc",     label: "SSC",     emoji: "📋", level: "other", exam: "SSC" },
  { id: "banking", label: "Banking", emoji: "🏦", level: "other", exam: "Banking (IBPS/SBI)" },
  { id: "psc",     label: "State PSC", emoji: "🗺", level: "other", exam: "State PSC" },
  { id: "gate",    label: "GATE",    emoji: "🧪", level: "other", exam: "GATE" },
  { id: "cat",     label: "CAT",     emoji: "📊", level: "other", exam: "CAT" },
  { id: "other",   label: "Other",   emoji: "✨", level: "other", exam: "Other" },
];

type LevelOption = { id: "beginner" | "intermediate" | "advanced" | "unsure"; label: string; emoji: string };
const LEVEL_OPTIONS: LevelOption[] = [
  { id: "beginner",     label: "Beginner",     emoji: "🌱" },
  { id: "intermediate", label: "Intermediate", emoji: "🚀" },
  { id: "advanced",     label: "Advanced",     emoji: "🏆" },
  { id: "unsure",       label: "Not sure",     emoji: "🤔" },
];

type GoalOption = { id: string; label: string; emoji: string; mapped: PrimaryGoal };
const GOAL_OPTIONS: GoalOption[] = [
  { id: "understand", label: "Understand concepts", emoji: "💡", mapped: "curiosity" },
  { id: "score",      label: "Score higher",        emoji: "📈", mapped: "exam_prep" },
  { id: "clear",      label: "Clear an exam",       emoji: "🎯", mapped: "exam_prep" },
  { id: "revise",     label: "Revise quickly",      emoji: "🔁", mapped: "revision" },
  { id: "practice",   label: "Practice questions",  emoji: "🧠", mapped: "skill" },
  { id: "consistent", label: "Stay consistent",     emoji: "🗓", mapped: "skill" },
];

type TimeOption = { id: string; label: string; hours: number | null };
const TIME_OPTIONS: TimeOption[] = [
  { id: "15", label: "15 min", hours: 0.25 },
  { id: "30", label: "30 min", hours: 0.5 },
  { id: "60", label: "1 hour", hours: 1 },
  { id: "120", label: "2 hours", hours: 2 },
  { id: "flex", label: "Flexible", hours: null },
];

/* ─────────────────── first-mission suggestion ─────────────────── */

type Mission = { topic: string; subject: string; steps: string[]; minutes: number };

function suggestFirstMission(examId: string): Mission {
  const map: Record<string, Mission> = {
    school:   { topic: "Fractions & Decimals", subject: "Maths",    steps: ["5-minute explanation", "5-question checkpoint", "3 flashcards"], minutes: 12 },
    college:  { topic: "Active Recall",         subject: "Study skills", steps: ["5-minute mini-lesson", "Try it on a topic you know", "3 flashcards"], minutes: 12 },
    jee:      { topic: "Kinematics: Basics",    subject: "Physics",  steps: ["5-minute explanation", "5-question checkpoint", "3 flashcards"], minutes: 14 },
    neet:     { topic: "Cell Structure",        subject: "Biology",  steps: ["5-minute explanation", "5-question checkpoint", "3 flashcards"], minutes: 12 },
    upsc:     { topic: "The Preamble",          subject: "Polity",   steps: ["5-minute explanation", "5-question checkpoint", "3 flashcards"], minutes: 12 },
    ssc:      { topic: "Percentages",           subject: "Quant",    steps: ["5-minute explanation", "5-question checkpoint", "3 flashcards"], minutes: 12 },
    banking:  { topic: "Simple & Compound Interest", subject: "Quant", steps: ["5-minute explanation", "5-question checkpoint", "3 flashcards"], minutes: 14 },
    psc:      { topic: "Freedom Struggle: Overview", subject: "History", steps: ["5-minute story-style walk", "5-question checkpoint", "3 flashcards"], minutes: 13 },
    gate:     { topic: "Arrays & Complexity",   subject: "DSA",      steps: ["5-minute explanation", "5-question checkpoint", "3 flashcards"], minutes: 14 },
    cat:      { topic: "Percentages & Ratios",  subject: "Quant",    steps: ["5-minute explanation", "5-question checkpoint", "3 flashcards"], minutes: 12 },
    other:    { topic: "Learning How to Learn", subject: "Study skills", steps: ["5-minute mini-lesson", "Try it on a topic you know", "3 flashcards"], minutes: 10 },
  };
  return map[examId] ?? map.other;
}

function firstMissionPrompt(m: Mission): string {
  return `Let's start today's first mission: **${m.topic}** (${m.subject}). Please teach it in three short parts — first a 5-minute explanation with a real-life analogy, then a 5-question checkpoint (one at a time), then wrap up with 3 flashcards I can review. Keep it friendly and paced for a first-time student.`;
}

/* ─────────────────── the page ─────────────────── */

type Answers = {
  examId?: string;
  examPicked?: PickedExam;
  levelId?: LevelOption["id"];
  goalId?: string;
  timeId?: string;
  customGoal?: string;
};

function OnboardingPage() {
  const { user } = useAuth();
  const savePrimaryExam = useServerFn(setPrimaryExam);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile-onboarding-full", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, learner_profile, onboarding_completed_at")
        .eq("id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [step, setStep] = useState<number>(0);
  const [ans, setAns] = useState<Answers>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isLoading && profile?.onboarding_completed_at) {
      navigate({ to: "/dashboard", replace: true });
    }
  }, [isLoading, profile?.onboarding_completed_at, navigate]);

  const firstName =
    (profile?.full_name as string | null)?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "there";

  const mission = useMemo(
    () => suggestFirstMission(ans.examId ?? "other"),
    [ans.examId],
  );

  async function persistAndGo(opts: { skipped?: boolean; toTutor?: boolean }) {
    if (!user) return;
    setSaving(true);
    const now = new Date().toISOString();
    const exam = EXAM_OPTIONS.find((e) => e.id === ans.examId);
    const goal = GOAL_OPTIONS.find((g) => g.id === ans.goalId);
    const time = TIME_OPTIONS.find((t) => t.id === ans.timeId);

    const existing = (profile?.learner_profile as LearnerProfile | null) ?? {};
    const merged: LearnerProfile = {
      ...existing,
      academic: {
        ...(existing.academic ?? {}),
        level: exam?.level ?? existing.academic?.level,
        exam: ans.examPicked?.name ?? exam?.exam ?? existing.academic?.exam,
      },
      preferences: {
        ...(existing.preferences ?? {}),
        primary_goal: goal?.mapped ?? existing.preferences?.primary_goal,
        daily_study_hours: time?.hours ?? existing.preferences?.daily_study_hours,
      },
      meta: { version: 2, updated_at: now },
    };
    // Stash the conversational raw answers + first mission alongside meta so
    // downstream surfaces (dashboard, timeline) can show the first mission
    // without changing the mission engine schema.
    (merged as Record<string, unknown>).onboarding_v2 = {
      exam_id: ans.examId,
      self_level: ans.levelId,
      goal_id: ans.goalId,
      goal_custom: ans.customGoal?.trim() || undefined,
      time_id: ans.timeId,
      first_mission: mission,
      created_at: now,
    };

    const { error } = await supabase
      .from("profiles")
      .update({
        learner_profile: merged as unknown as never,
        onboarding_completed_at: opts.skipped ? null : now,
        onboarding_skipped_at: opts.skipped ? now : null,
      })
      .eq("id", user.id);

    // Persist the primary exam so the whole app (dashboard, notifications,
    // PYQs, mocks, AI context) personalizes around it.
    if (!opts.skipped && ans.examPicked?.id) {
      try {
        await savePrimaryExam({ data: { examId: ans.examPicked.id } });
      } catch (e) {
        console.warn("[onboarding] setPrimaryExam failed", e);
      }
    }

    setSaving(false);
    if (error) {
      toast.error("Couldn't save. Please try again.");
      return;
    }
    // Stash the first-mission opener so the tutor surface (or any other
    // consumer) can offer it without us modifying the tutor route itself.
    try {
      sessionStorage.setItem(
        "raman:firstMissionPrompt",
        firstMissionPrompt(mission),
      );
    } catch { /* ignore */ }
    await qc.invalidateQueries({ queryKey: ["profile-onboarding", user.id] });
    await qc.invalidateQueries({ queryKey: ["profile-onboarding-full", user.id] });
    navigate({ to: opts.toTutor ? "/ai/tutor" : "/dashboard", replace: true });
  }

  const totalSteps = 5; // welcome + 4 questions (+ final personalised handoff)
  const progressPct = Math.min(100, Math.round((step / totalSteps) * 100));

  return (
    <div className="min-h-dvh bg-gradient-to-br from-blue-50 via-indigo-50 to-violet-50 dark:from-slate-950 dark:via-indigo-950/40 dark:to-violet-950/30">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
        <div className="absolute -top-32 -left-32 size-96 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 size-96 rounded-full bg-violet-400/20 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-dvh max-w-2xl flex-col px-4 py-6 sm:py-10">
        <header className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 shrink-0 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white grid place-items-center shadow-md">
              <Sparkles className="size-4" aria-hidden />
            </div>
            <span className="font-heading text-base font-bold tracking-tight bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent truncate">
              Anusandhan
            </span>
          </div>
          {step > 0 && step < 5 && (
            <button
              type="button"
              onClick={() => persistAndGo({ skipped: true, toTutor: true })}
              disabled={saving}
              className="text-xs sm:text-sm font-semibold text-muted-foreground hover:text-foreground transition disabled:opacity-50"
            >
              Skip — I know my way around
            </button>
          )}
        </header>

        {step > 0 && (
          <div className="mb-4" aria-hidden>
            <div className="h-1 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-600 motion-safe:transition-all motion-safe:duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        <main className="flex-1">
          {isLoading ? (
            <div className="rounded-3xl border border-border/70 bg-card/85 backdrop-blur-xl shadow-xl shadow-indigo-500/5 p-5 sm:p-7 space-y-4" aria-busy="true" aria-live="polite">
              <SkeletonHero />
              <SkeletonList rows={3} />
            </div>
          ) : (
            <div className="rounded-3xl border border-border/70 bg-card/85 backdrop-blur-xl shadow-xl shadow-indigo-500/5 p-5 sm:p-7">
              {step === 0 && (
                <StepWelcome firstName={firstName} onNext={() => setStep(1)} />
              )}
              {step === 1 && (
                <StepExam
                  picked={ans.examPicked}
                  onPick={(picked) =>
                    setAns((a) => ({ ...a, examPicked: picked, examId: examIdFor(picked) }))
                  }
                  onBack={() => setStep(0)}
                  onNext={() => setStep(2)}
                />
              )}
              {step === 2 && (
                <StepLevel
                  value={ans.levelId}
                  onChange={(levelId) => setAns((a) => ({ ...a, levelId }))}
                  onBack={() => setStep(1)}
                  onNext={() => setStep(3)}
                />
              )}
              {step === 3 && (
                <StepGoal
                  goalId={ans.goalId}
                  customGoal={ans.customGoal}
                  onChange={(patch) => setAns((a) => ({ ...a, ...patch }))}
                  onBack={() => setStep(2)}
                  onNext={() => setStep(4)}
                />
              )}
              {step === 4 && (
                <StepTime
                  value={ans.timeId}
                  onChange={(timeId) => setAns((a) => ({ ...a, timeId }))}
                  onBack={() => setStep(3)}
                  onNext={() => setStep(5)}
                />
              )}
              {step === 5 && (
                <StepMission
                  firstName={firstName}
                  ans={ans}
                  mission={mission}
                  saving={saving}
                  onBack={() => setStep(4)}
                  onStart={() => persistAndGo({ toTutor: true })}
                />
              )}
            </div>
          )}
        </main>

        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          You can update any of this later from your Profile.
        </p>
      </div>
    </div>
  );
}

/* ─────────────────── steps ─────────────────── */

function StepWelcome({ firstName, onNext }: { firstName: string; onNext: () => void }) {
  return (
    <div className="text-center py-4 sm:py-8">
      <div className="mx-auto size-16 rounded-3xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white grid place-items-center shadow-xl shadow-indigo-500/30 mb-5">
        <Sparkles className="size-8" aria-hidden />
      </div>
      <h1 className="font-heading text-3xl sm:text-4xl font-extrabold leading-tight">
        Hi {firstName}, I'm Raman.
      </h1>
      <p className="mt-3 text-base sm:text-lg text-muted-foreground max-w-md mx-auto leading-relaxed">
        I'll help you learn smarter, stay consistent, and prepare for your exams. Let's set up
        your learning journey — it only takes about 2 minutes.
      </p>

      <button
        type="button"
        onClick={onNext}
        autoFocus
        className="mt-8 inline-flex items-center gap-2 px-7 h-12 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white font-bold shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 motion-safe:hover:-translate-y-0.5 motion-safe:transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        Let's begin <ArrowRight className="size-4" aria-hidden />
      </button>
    </div>
  );
}

// Heuristic: map a picked exam (from the DB catalog) to one of the small
// mission-topic buckets so the "first mission" suggestion still makes sense.
function examIdFor(picked: PickedExam): string {
  const t = `${picked.name} ${picked.short_name ?? ""}`.toLowerCase();
  if (/\b(jee|neet|gate|cat|xat)\b/.test(t)) {
    if (t.includes("neet")) return "neet";
    if (t.includes("gate")) return "gate";
    if (t.includes("cat") || t.includes("xat")) return "cat";
    return "jee";
  }
  if (t.includes("upsc") || t.includes("cds") || t.includes("nda") || t.includes("capf") || t.includes("ifs")) return "upsc";
  if (t.includes("ssc") || t.includes("rrb") || t.includes("railway")) return "ssc";
  if (/\b(ibps|sbi|rbi|nabard|bank)\b/.test(t)) return "banking";
  if (/(psc|pcs|tnpsc|bpsc|mpsc|wbpsc|rpsc|state)/.test(t)) return "psc";
  return "other";
}

function StepExam({
  picked, onPick, onBack, onNext,
}: {
  picked?: PickedExam;
  onPick: (picked: PickedExam) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div>
      <Bubble>Which exam are you preparing for?</Bubble>
      <p className="mt-2 text-xs text-muted-foreground pl-12">
        We'll personalize your study experience, AI recommendations, notifications,
        and Exam Hub around your primary exam.
      </p>
      <div className="mt-4">
        <ExamPicker value={picked ?? null} onChange={onPick} />
      </div>
      <StepNav onBack={onBack} onNext={onNext} disabled={!picked} />
    </div>
  );
}


function StepLevel({
  value, onChange, onBack, onNext,
}: {
  value?: LevelOption["id"];
  onChange: (id: LevelOption["id"]) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div>
      <Bubble>What is your current level?</Bubble>
      <div role="radiogroup" aria-label="Current level" className="mt-4 grid grid-cols-2 gap-2">
        {LEVEL_OPTIONS.map((l) => (
          <ChoiceChip
            key={l.id}
            active={value === l.id}
            emoji={l.emoji}
            label={l.label}
            onClick={() => onChange(l.id)}
            large
          />
        ))}
      </div>
      <StepNav onBack={onBack} onNext={onNext} disabled={!value} />
    </div>
  );
}

function StepGoal({
  goalId, customGoal, onChange, onBack, onNext,
}: {
  goalId?: string;
  customGoal?: string;
  onChange: (patch: Partial<Answers>) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const custom = goalId === "custom";
  return (
    <div>
      <Bubble>What is your biggest goal right now?</Bubble>
      <div role="radiogroup" aria-label="Primary goal" className="mt-4 grid grid-cols-2 gap-2">
        {GOAL_OPTIONS.map((g) => (
          <ChoiceChip
            key={g.id}
            active={goalId === g.id}
            emoji={g.emoji}
            label={g.label}
            onClick={() => onChange({ goalId: g.id })}
          />
        ))}
        <ChoiceChip
          active={custom}
          emoji="✍️"
          label="Something else"
          onClick={() => onChange({ goalId: "custom" })}
        />
      </div>
      {custom && (
        <input
          autoFocus
          type="text"
          value={customGoal ?? ""}
          onChange={(e) => onChange({ customGoal: e.target.value })}
          placeholder="Tell Raman in a sentence…"
          aria-label="Your goal"
          className="mt-3 w-full h-11 px-3 rounded-xl border border-border bg-background text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      )}
      <StepNav onBack={onBack} onNext={onNext} disabled={!goalId || (custom && !customGoal?.trim())} />
    </div>
  );
}

function StepTime({
  value, onChange, onBack, onNext,
}: {
  value?: string;
  onChange: (id: string) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div>
      <Bubble>How much time can you study on most days?</Bubble>
      <div role="radiogroup" aria-label="Daily study time" className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2">
        {TIME_OPTIONS.map((t) => (
          <ChoiceChip
            key={t.id}
            active={value === t.id}
            emoji={t.id === "flex" ? "🌀" : "⏱"}
            label={t.label}
            onClick={() => onChange(t.id)}
          />
        ))}
      </div>
      <StepNav onBack={onBack} onNext={onNext} disabled={!value} nextLabel="See my plan" />
    </div>
  );
}

function StepMission({
  firstName, ans, mission, saving, onBack, onStart,
}: {
  firstName: string;
  ans: Answers;
  mission: Mission;
  saving: boolean;
  onBack: () => void;
  onStart: () => void;
}) {
  const exam = EXAM_OPTIONS.find((e) => e.id === ans.examId);
  const time = TIME_OPTIONS.find((t) => t.id === ans.timeId);
  const goal = GOAL_OPTIONS.find((g) => g.id === ans.goalId);

  const summary = useMemo(() => {
    const parts: string[] = [];
    parts.push(`Great, ${firstName}.`);
    if (exam && time) {
      const t = time.hours === null ? "a flexible daily schedule" : `about ${time.label} each day`;
      parts.push(
        `Since you're focused on ${exam.label} and have ${t}, I'll balance concept learning, practice, and revision so nothing feels overwhelming.`,
      );
    }
    if (goal?.mapped === "revision") parts.push("We'll lean into short revision sprints early on.");
    if (goal?.mapped === "exam_prep") parts.push("We'll steadily build exam-style muscle without rushing basics.");
    if (ans.goalId === "custom" && ans.customGoal) parts.push(`I've noted: "${ans.customGoal.trim()}".`);
    return parts.join(" ");
  }, [firstName, exam, time, goal, ans.customGoal, ans.goalId]);

  return (
    <div>
      <div className="flex items-start gap-3">
        <Avatar />
        <div className="flex-1 min-w-0">
          <div className="rounded-2xl rounded-tl-sm border border-border bg-muted/40 px-4 py-3">
            <p className="text-sm sm:text-base leading-relaxed">{summary}</p>
          </div>
        </div>
      </div>

      <section
        aria-labelledby="first-mission-title"
        className="mt-5 rounded-2xl border border-indigo-200/70 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50 via-white to-violet-50 dark:from-indigo-950/40 dark:via-slate-900/40 dark:to-violet-950/40 p-5 shadow-sm"
      >
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-300">
          <Rocket className="size-3.5" aria-hidden /> Today's first mission
        </div>
        <h2 id="first-mission-title" className="mt-1 font-heading text-2xl sm:text-3xl font-extrabold leading-tight">
          {mission.topic}
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">{mission.subject}</p>

        <ol className="mt-4 space-y-2">
          {mission.steps.map((s, i) => (
            <li key={s} className="flex items-center gap-3 text-sm">
              <span className="size-6 shrink-0 rounded-full bg-white dark:bg-slate-900 border border-border grid place-items-center text-[11px] font-bold text-indigo-600 dark:text-indigo-300">
                {i + 1}
              </span>
              <span className="text-foreground/90">{s}</span>
            </li>
          ))}
        </ol>

        <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><Clock className="size-3.5" aria-hidden /> ~{mission.minutes} min</span>
          <span className="inline-flex items-center gap-1.5"><Target className="size-3.5" aria-hidden /> One quick win</span>
          <span className="inline-flex items-center gap-1.5"><BookOpen className="size-3.5" aria-hidden /> Notes auto-generated</span>
        </div>
      </section>

      <div className="mt-6 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 h-11 rounded-xl text-sm font-semibold text-muted-foreground hover:bg-muted transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-4" aria-hidden /> Back
        </button>
        <button
          type="button"
          onClick={onStart}
          disabled={saving}
          autoFocus
          className="inline-flex items-center gap-2 px-6 h-12 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white font-bold shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 motion-safe:hover:-translate-y-0.5 motion-safe:transition disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />}
          Start my first mission
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

/* ─────────────────── bits ─────────────────── */

function Avatar() {
  return (
    <div className="size-9 shrink-0 rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white grid place-items-center shadow-md" aria-hidden>
      <GraduationCap className="size-4" />
    </div>
  );
}

function Bubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <Avatar />
      <div className="flex-1 min-w-0">
        <div className="rounded-2xl rounded-tl-sm border border-border bg-muted/40 px-4 py-3">
          <p className="text-base sm:text-lg font-semibold leading-relaxed">{children}</p>
        </div>
      </div>
    </div>
  );
}

function ChoiceChip({
  active, emoji, label, onClick, large,
}: {
  active: boolean;
  emoji: string;
  label: string;
  onClick: () => void;
  large?: boolean;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`min-h-11 ${large ? "h-14" : "h-12"} px-3 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 motion-safe:transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        active
          ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200 dark:border-indigo-400 shadow-sm"
          : "border-border bg-card hover:bg-muted"
      }`}
    >
      <span className="text-lg leading-none" aria-hidden>{emoji}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function StepNav({
  onBack, onNext, disabled, nextLabel = "Continue",
}: {
  onBack: () => void;
  onNext: () => void;
  disabled?: boolean;
  nextLabel?: string;
}) {
  return (
    <div className="mt-7 flex items-center justify-between gap-3">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 px-4 h-11 rounded-xl text-sm font-semibold text-muted-foreground hover:bg-muted transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4" aria-hidden /> Back
      </button>
      <button
        type="button"
        onClick={onNext}
        disabled={disabled}
        className="inline-flex items-center gap-2 px-5 h-11 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white font-bold text-sm shadow-md hover:shadow-lg motion-safe:hover:-translate-y-0.5 motion-safe:transition disabled:opacity-50 disabled:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {nextLabel} <ArrowRight className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/* Bypass AppShell chrome — onboarding renders in a full-bleed layout. */
