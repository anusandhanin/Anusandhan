import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  PenSquare, Sparkles, Loader2, ArrowRight, Zap, Target, Layers as LayersIcon,
  Wand2, Trophy, RefreshCw, Infinity as InfinityIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { generateQuiz } from "@/lib/ai.functions";
import { buildQuizPrompt, normalizeQuestions, extractTitle } from "@/lib/quiz-prompt";
import { retryWithTimeout } from "@/lib/retry";
import {
  DEFAULT_SETTINGS, FORMAT_LABELS, type Difficulty, type QuestionKind,
  type QuizPayload, type QuizSettings,
} from "@/lib/quiz-types";
import { AttemptRunner } from "@/components/quiz/attempt-runner";
import { ResultsView } from "@/components/quiz/results-view";
import type { StudyHub } from "@/lib/study-hubs";

type Phase =
  | { kind: "setup" }
  | { kind: "generating" }
  | { kind: "running"; quizId: string; payload: QuizPayload }
  | { kind: "results"; quizId: string; payload: QuizPayload; attemptId: string };

const COUNTS: { value: number; label: string; hint: string }[] = [
  { value: 5,  label: "5",  hint: "Warm-up" },
  { value: 10, label: "10", hint: "Standard" },
  { value: 20, label: "20", hint: "Deep dive" },
];
const DIFFICULTIES: { value: Difficulty | "adaptive"; label: string; hint: string }[] = [
  { value: "adaptive", label: "Adaptive", hint: "Auto-tunes to your level" },
  { value: "easy",     label: "Easy",     hint: "Build confidence" },
  { value: "medium",   label: "Medium",   hint: "Balanced practice" },
  { value: "hard",     label: "Hard",     hint: "Push your limits" },
];
const KINDS: { value: QuestionKind; label: string }[] = [
  { value: "mcq", label: "MCQ" },
  { value: "tf", label: "True/False" },
  { value: "ar", label: "Assertion & Reason" },
  { value: "fib", label: "Fill in the blanks" },
  { value: "short", label: "Short answer" },
  { value: "numerical", label: "Numerical" },
  { value: "match", label: "Match" },
  { value: "case", label: "Case study" },
];

export function ApplyStage({
  hub, slug, userId,
}: { hub: StudyHub; slug: string; userId: string }) {
  const [phase, setPhase] = useState<Phase>({ kind: "setup" });

  // Prior stats for adaptive difficulty + summary framing.
  const { data: priorAcc } = useQuery({
    queryKey: ["hub-apply-prior", userId, hub.title],
    queryFn: async () => {
      const { data } = await supabase
        .from("ai_generated_quizzes")
        .select("id, ai_quiz_attempts:ai_quiz_attempts(accuracy, status)")
        .ilike("title", `%${hub.title}%`)
        .limit(20);
      const accs: number[] = [];
      for (const q of data ?? []) {
        for (const a of (q as any).ai_quiz_attempts ?? []) {
          if (a?.status === "completed" && typeof a.accuracy === "number") accs.push(a.accuracy);
        }
      }
      if (!accs.length) return null;
      return accs.reduce((s, x) => s + x, 0) / accs.length;
    },
    enabled: !!userId,
  });

  const [count, setCount]           = useState<number | "unlimited">(10);
  const [difficulty, setDifficulty] = useState<Difficulty | "adaptive">("adaptive");
  const [kinds, setKinds]           = useState<QuestionKind[]>(["mcq"]);
  const toggleKind = (k: QuestionKind) =>
    setKinds((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));

  const resolveDifficulty = (): Difficulty => {
    if (difficulty !== "adaptive") return difficulty;
    if (priorAcc == null) return "medium";
    if (priorAcc > 0.8) return "hard";
    if (priorAcc < 0.5) return "easy";
    return "medium";
  };

  const generate = useMutation({
    mutationFn: async () => {
      if (kinds.length === 0) throw new Error("Pick at least one question type.");
      const resolved = resolveDifficulty();
      const settings: QuizSettings = {
        ...DEFAULT_SETTINGS,
        source: {
          kind: "topic",
          label: hub.title,
          topic: hub.title,
          subject: hub.subject,
          exam: (hub.exam as any) ?? undefined,
        },
        formats: kinds,
        count: count === "unlimited" ? 30 : count,
        difficulty: resolved,
        shuffle: true,
      };
      const prompt = buildQuizPrompt(settings);
      const raw: any = await retryWithTimeout(
        () => generateQuiz({ data: { system: prompt.system, prompt: prompt.user, settings } as any }),
        { timeoutMs: 60_000 },
      );
      const body = raw?.content ?? raw?.text ?? raw?.result ?? raw?.data ?? raw;
      const questions = normalizeQuestions(body, kinds);
      if (questions.length === 0) throw new Error("Raman couldn't build a valid quiz. Try fewer types.");
      const title = extractTitle(body, hub.title);
      const finalQuestions = [...questions].sort(() => Math.random() - 0.5);
      const inserted = await supabase.from("ai_generated_quizzes").insert({
        user_id: userId,
        title,
        source_type: "topic",
        source_content: hub.title,
        settings: settings as any,
        questions: finalQuestions as any,
        status: "ready",
      }).select("id").single();
      if (inserted.error || !inserted.data) throw inserted.error ?? new Error("Couldn't save quiz");
      return { id: inserted.data.id as string, payload: { title, questions: finalQuestions, settings } as QuizPayload };
    },
    onMutate: () => setPhase({ kind: "generating" }),
    onSuccess: ({ id, payload }) => setPhase({ kind: "running", quizId: id, payload }),
    onError: (e: Error) => {
      toast.error(e.message || "Couldn't start practice");
      setPhase({ kind: "setup" });
    },
  });

  // ── Runner ──
  if (phase.kind === "running") {
    return (
      <div>
        <AttemptRunner
          quizId={phase.quizId}
          payload={phase.payload}
          onComplete={(attemptId) => setPhase({ kind: "results", quizId: phase.quizId, payload: phase.payload, attemptId })}
          onExit={() => setPhase({ kind: "setup" })}
        />
      </div>
    );
  }

  // ── Results ──
  if (phase.kind === "results") {
    return (
      <ResultsPanel
        hub={hub}
        slug={slug}
        quizId={phase.quizId}
        payload={phase.payload}
        attemptId={phase.attemptId}
        onRetake={() => setPhase({ kind: "setup" })}
      />
    );
  }

  // ── Setup / Generating ──
  const generating = phase.kind === "generating";
  const adaptiveHint = priorAcc != null
    ? `Adaptive will start at ${resolveDifficulty()} based on ${(priorAcc * 100).toFixed(0)}% avg on this chapter.`
    : "Adaptive starts at medium and adjusts as you answer.";

  return (
    <div className="grid gap-6">
      {/* Context banner */}
      <Card className="p-5 bg-card border-border/60">
        <div className="flex items-start gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <PenSquare className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <div className="text-[11px] uppercase tracking-widest font-bold text-primary">Practice</div>
              {hub.subject && <Badge variant="secondary" className="text-[10px]">{hub.subject}</Badge>}
              {hub.exam    && <Badge variant="secondary" className="text-[10px]">{hub.exam}</Badge>}
            </div>
            <h2 className="mt-1 text-lg font-semibold">{hub.title}</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Every question is scored, explained, and saved to your Mistake Book automatically.
            </p>
          </div>
        </div>
      </Card>

      {/* Quick Practice */}
      <Card className="p-6">
        <SectionTitle icon={Zap} title="How much?" hint="Length of this session" />
        <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2">
          {COUNTS.map((c) => (
            <OptionButton
              key={c.value}
              active={count === c.value}
              onClick={() => setCount(c.value)}
              label={c.label}
              hint={c.hint}
              icon={<span className="font-bold tabular-nums">Q</span>}
            />
          ))}
          <OptionButton
            active={count === "unlimited"}
            onClick={() => setCount("unlimited")}
            label="Unlimited"
            hint="Practice non-stop"
            icon={<InfinityIcon className="w-4 h-4" />}
          />
        </div>
      </Card>

      {/* Question types */}
      <Card className="p-6">
        <SectionTitle icon={LayersIcon} title="Question types" hint="Pick one or many — mixed mode is great for exams." />
        <div className="mt-3 flex flex-wrap gap-2">
          {KINDS.map((k) => {
            const active = kinds.includes(k.value);
            return (
              <button
                key={k.value}
                type="button"
                onClick={() => toggleKind(k.value)}
                className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                {FORMAT_LABELS[k.value] ?? k.label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Difficulty */}
      <Card className="p-6">
        <SectionTitle icon={Target} title="Difficulty" hint={adaptiveHint} />
        <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2">
          {DIFFICULTIES.map((d) => (
            <OptionButton
              key={d.value}
              active={difficulty === d.value}
              onClick={() => setDifficulty(d.value)}
              label={d.label}
              hint={d.hint}
              icon={d.value === "adaptive" ? <Sparkles className="w-4 h-4" /> : null}
              recommended={d.value === "adaptive"}
            />
          ))}
        </div>
      </Card>

      {/* Start */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          {kinds.length === 0
            ? "Pick at least one question type to start."
            : `${count === "unlimited" ? "Unlimited" : count} questions · ${kinds.length} type${kinds.length === 1 ? "" : "s"} · ${difficulty}`}
        </div>
        <Button size="lg" onClick={() => generate.mutate()} disabled={generating || kinds.length === 0}>
          {generating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Wand2 className="w-4 h-4 mr-2" />}
          {generating ? "Building your practice…" : "Start practicing"}
        </Button>
      </div>
    </div>
  );
}

function SectionTitle({
  icon: Icon, title, hint,
}: { icon: any; title: string; hint?: string }) {
  return (
    <div>
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="w-4 h-4 text-primary" /> {title}
      </div>
      {hint && <div className="text-xs text-muted-foreground mt-1">{hint}</div>}
    </div>
  );
}

function OptionButton({
  active, onClick, label, hint, icon, recommended,
}: { active: boolean; onClick: () => void; label: string; hint?: string; icon?: React.ReactNode; recommended?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left rounded-2xl border p-3.5 transition-colors ${
        active
          ? "border-primary bg-primary/5"
          : "border-border hover:border-primary/40 hover:bg-muted/50"
      }`}
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        {icon}
        <span>{label}</span>
        {recommended && !active && (
          <span className="ml-auto text-[10px] font-bold uppercase tracking-wider text-primary">Recommended</span>
        )}
      </div>
      {hint && <div className="text-xs text-muted-foreground mt-1">{hint}</div>}
    </button>
  );
}

function ResultsPanel({
  hub, slug, quizId, payload, attemptId, onRetake,
}: {
  hub: StudyHub; slug: string; quizId: string; payload: QuizPayload;
  attemptId: string; onRetake: () => void;
}) {
  const { data: attempt } = useQuery({
    queryKey: ["hub-apply-attempt", attemptId],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_quiz_attempts")
        .select("id,answers,flagged,time_taken_seconds")
        .eq("id", attemptId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (!attempt) {
    return (
      <Card className="p-10 grid place-items-center text-sm text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin mb-2" /> Preparing your results…
      </Card>
    );
  }

  const answers   = (attempt.answers as any) || {};
  const flagged   = (attempt.flagged as any) || {};
  const timeTaken = (attempt as any).time_taken_seconds ?? 0;

  return (
    <div className="grid gap-6">
      <ResultsView payload={payload} answers={answers} flagged={flagged} timeTakenSeconds={timeTaken} onRetake={onRetake} />

      <Card className="p-5 flex flex-col md:flex-row md:items-center gap-4 justify-between">
        <div>
          <div className="font-semibold">See how well you truly understand this chapter</div>
          <p className="text-sm text-muted-foreground">
            Master turns these results into real mastery — not just a score.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onRetake}>
            <RefreshCw className="w-4 h-4 mr-2" /> Practice again
          </Button>
          <Link to="/study-hub/$topic" params={{ topic: slug }} search={{ stage: "master" }}>
            <Button size="lg"><Trophy className="w-4 h-4 mr-2" /> Continue to Master <ArrowRight className="w-4 h-4 ml-2" /></Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
