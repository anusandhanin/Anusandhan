// Today's Mission — the anchor of the intelligent dashboard.
//
// This is the hybrid mission surface described in Phase 2:
//   • Tasks come from the deterministic engine (`buildMissionBlueprint`),
//     already persisted to `daily_missions` and progressed automatically
//     via `syncMissionProgress`.
//   • The coaching narration is written by Raman (missionCoach kind),
//     generated once per (user, day) and cached in localStorage so we
//     don't spend credits on every render.
//
// The dashboard revolves around this panel — it replaces the old
// TodayFocus + MissionPanel split so the student sees ONE thing when
// they arrive: "here is what you are doing today, and why".

import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2, Circle, Clock, PlayCircle, Rocket, Sparkles, Loader2, TrendingUp,
  Zap, BookOpen, Target, RefreshCw, Moon,
} from "lucide-react";

import { PrimaryActionLink } from "@/components/ui/page-primitives";
import { useAuth } from "@/lib/auth";
import { generateMissionCoach } from "@/lib/ai.functions";
import type { DailyMission, MissionTask } from "@/lib/learning-engine";

type Focus = { topic: string | null; weakTopics: string[]; momentum: number; streak: number };

function greetingFor(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return "Late night";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Good night";
}

function missionTaskDestination(t: MissionTask): string {
  switch (t.type) {
    case "quiz_attempted":
    case "quiz_scored":       return "/quizzes";
    case "flashcard_reviewed":return "/flashcards";
    case "note_created":
    case "note_read":         return "/ai/notes";
    case "pdf_uploaded":      return "/ai/pdf";
    case "mindmap_created":   return "/ai/mind-maps";
    case "infographic_created":return "/ai/infographics";
    case "planner_task_completed": return "/ai/study-planner";
    case "mock_test_attempted":return "/ai/mock-tests";
    case "raman_message":
    case "doubt_solved":      return "/ai/tutor";
    case "bookmark_added":    return "/bookmarks";
    case "revision_session":  return "/ai/smart-flashcards";
    default:                  return "/ai/tutor";
  }
}

function coachingContext(mission: DailyMission, tasks: MissionTask[], focus: Focus): string {
  const lines = [
    `Learner mission for today (${mission.mission_date}):`,
    `Title: ${mission.title}`,
    mission.summary ? `Summary: ${mission.summary}` : "",
    `Difficulty: ${mission.difficulty ?? "medium"}. Estimated: ${mission.estimated_minutes ?? 20} min.`,
    focus.topic ? `Focus topic: ${focus.topic}.` : "No single focus topic yet — this is a warm-up.",
    focus.weakTopics.length ? `Weak areas: ${focus.weakTopics.slice(0, 3).join(", ")}.` : "",
    `Learning momentum: ${(focus.momentum * 100).toFixed(0)}%. Current streak: ${focus.streak} day(s).`,
    "Tasks:",
    ...tasks.map((t, i) => `  ${i + 1}. ${t.label} — progress ${t.progress}/${t.target}${t.done ? " (done)" : ""}`),
    "Write the coaching message now.",
  ];
  return lines.filter(Boolean).join("\n");
}

function useMissionCoaching(mission: DailyMission | null, tasks: MissionTask[], focus: Focus) {
  const { user } = useAuth();
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const inflight = useRef(false);

  const cacheKey = user && mission
    ? `anusandhan.mission-coach.${user.id}.${mission.mission_date}`
    : null;

  useEffect(() => {
    if (!mission || !cacheKey || !user) return;
    // Read cache
    try {
      const cached = window.localStorage.getItem(cacheKey);
      if (cached) { setText(cached); return; }
    } catch { /* ignore */ }

    if (inflight.current) return;
    inflight.current = true;
    setLoading(true);
    const ctx = coachingContext(mission, tasks, focus);
    generateMissionCoach({ data: { context: ctx } })
      .then((res) => {
        const content = (res as { content?: string })?.content?.trim();
        if (content) {
          setText(content);
          try { window.localStorage.setItem(cacheKey, content); } catch { /* ignore */ }
        }
      })
      .catch(() => { /* silent — fall back to mission.summary */ })
      .finally(() => { setLoading(false); inflight.current = false; });
    // We intentionally only re-run when the mission identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mission?.id, cacheKey]);

  return { text, loading };
}

export function TodaysMission({
  mission,
  focus,
  streak,
  firstName,
  onRefresh,
}: {
  mission: DailyMission | null;
  focus: { topic: string | null; weakTopics: string[]; momentum: number };
  streak: number;
  firstName?: string;
  onRefresh?: () => void;
}) {
  const tasks: MissionTask[] = useMemo(
    () => (mission?.tasks as unknown as MissionTask[]) ?? [],
    [mission?.tasks],
  );

  // Adaptive mission length. Persist per (user, day) so choice survives
  // reloads but resets each day. "full" = show everything the engine planned.
  type Budget = "quick" | "focused" | "deep";
  const budgetKey = mission ? `anusandhan.mission-budget.${mission.mission_date}` : null;
  const [budget, setBudget] = useState<Budget | null>(null);
  useEffect(() => {
    if (!budgetKey) return;
    try {
      const stored = window.localStorage.getItem(budgetKey) as Budget | null;
      if (stored === "quick" || stored === "focused" || stored === "deep") setBudget(stored);
    } catch { /* ignore */ }
  }, [budgetKey]);
  function chooseBudget(b: Budget) {
    setBudget(b);
    try { if (budgetKey) window.localStorage.setItem(budgetKey, b); } catch { /* ignore */ }
  }

  const budgetCap = budget === "quick" ? 1 : budget === "focused" ? 3 : Infinity;
  const budgetMinutes = budget === "quick" ? 5 : budget === "focused" ? 20 : (mission?.estimated_minutes ?? 60);

  // Preserve completed tasks; cap only the pending queue so students always
  // see their finished work reflected in progress.
  const visibleTasks = useMemo(() => {
    if (!budget || budgetCap === Infinity) return tasks;
    const pending = tasks.filter((t) => !t.done);
    const done = tasks.filter((t) => t.done);
    return [...done, ...pending.slice(0, Math.max(0, budgetCap - done.length))];
  }, [tasks, budget, budgetCap]);

  const completed = visibleTasks.filter((t) => t.done).length;
  const progress = visibleTasks.length ? Math.round((completed / visibleTasks.length) * 100) : 0;
  const remaining = visibleTasks.length - completed;
  const next = visibleTasks.find((t) => !t.done);
  const allDone = visibleTasks.length > 0 && completed === visibleTasks.length;

  const coaching = useMissionCoaching(mission, tasks, {
    topic: focus.topic,
    weakTopics: focus.weakTopics,
    momentum: focus.momentum,
    streak,
  });

  // Live sync: refresh mission when the tab regains focus so completed
  // quizzes, flashcards, and notes are reflected without a manual reload.
  useEffect(() => {
    if (!onRefresh) return;
    const handler = () => { if (document.visibilityState === "visible") onRefresh(); };
    window.addEventListener("focus", handler);
    document.addEventListener("visibilitychange", handler);
    return () => {
      window.removeEventListener("focus", handler);
      document.removeEventListener("visibilitychange", handler);
    };
  }, [onRefresh]);

  // Subtle celebration when the mission crosses into completion.
  const [celebrate, setCelebrate] = useState(false);
  const prevAllDone = useRef(allDone);
  useEffect(() => {
    if (allDone && !prevAllDone.current) {
      setCelebrate(true);
      const t = setTimeout(() => setCelebrate(false), 2400);
      prevAllDone.current = allDone;
      return () => clearTimeout(t);
    }
    prevAllDone.current = allDone;
  }, [allDone]);

  if (!mission) return null;

  const masteryImpact = focus.topic
    ? `Boosts mastery of ${focus.topic}`
    : focus.weakTopics[0]
      ? `Strengthens ${focus.weakTopics[0]}`
      : `Keeps your ${streak > 0 ? `${streak}-day streak` : "learning rhythm"} going`;

  return (
    <section
      aria-labelledby="todays-mission-heading"
      className={
        "relative rounded-3xl border border-border/70 bg-gradient-to-br from-indigo-50 via-card to-violet-50/60 dark:from-indigo-950/40 dark:via-card dark:to-violet-950/30 p-5 sm:p-7 shadow-sm calm-in overflow-hidden " +
        (celebrate ? "ring-2 ring-emerald-400/60 motion-safe:transition-all motion-safe:duration-500" : "")
      }
    >
      {celebrate && (
        <div
          aria-live="polite"
          className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500 text-white text-[11px] font-semibold px-2.5 py-1 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-2"
        >
          <CheckCircle2 className="size-3.5" aria-hidden /> Mission complete
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-300">
          <Rocket className="size-3.5" aria-hidden /> Today's mission
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-3.5" aria-hidden />
            ~{budgetMinutes} min
          </span>
          {mission.difficulty && (
            <span className="hidden sm:inline capitalize">{mission.difficulty}</span>
          )}
        </div>
      </div>

      {firstName && (
        <p className="mt-3 text-[11px] uppercase tracking-widest font-medium text-muted-foreground">
          {greetingFor()}, {firstName}
        </p>
      )}

      <h2
        id="todays-mission-heading"
        className="mt-1 font-heading text-2xl sm:text-3xl font-extrabold text-foreground leading-tight text-balance"
      >
        {mission.title}
      </h2>

      {/* Raman's coaching narration — hybrid engine's voice */}
      <div className="mt-3 flex items-start gap-2 text-sm text-foreground/85 leading-relaxed">
        <Sparkles className="size-4 mt-0.5 text-indigo-500 shrink-0" aria-hidden />
        {coaching.text ? (
          <p className="text-balance">{coaching.text}</p>
        ) : coaching.loading ? (
          <span className="inline-flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
            Raman is preparing today's note…
          </span>
        ) : (
          <p className="text-muted-foreground">
            {mission.summary ?? "A short, personal mission to keep your learning moving today."}
          </p>
        )}
      </div>

      {/* Impact chip */}
      <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-background/60 border border-border/50 px-2.5 py-1 text-[11px] text-foreground/80">
        <TrendingUp className="size-3 text-indigo-500" aria-hidden />
        {masteryImpact}
      </div>

      {/* Adaptive mission length — one-tap workload resize */}
      {!allDone && (
        <div className="mt-4">
          <div className="text-[11px] uppercase tracking-widest font-medium text-muted-foreground mb-1.5">
            {budget ? "Time today" : "How much time do you have today?"}
          </div>
          <div role="radiogroup" aria-label="Time budget" className="inline-flex flex-wrap gap-1.5">
            {([
              { id: "quick",    label: "5 min",  Icon: Zap },
              { id: "focused",  label: "20 min", Icon: BookOpen },
              { id: "deep",     label: "1 hour", Icon: Target },
            ] as const).map((opt) => {
              const active = budget === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => chooseBudget(opt.id)}
                  className={
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium motion-safe:transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
                    (active
                      ? "border-indigo-500 bg-indigo-500 text-white"
                      : "border-border/60 bg-background/60 text-foreground/80 hover:border-foreground/40")
                  }
                >
                  <opt.Icon className="size-3.5" aria-hidden />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Progress bar */}
      <div className="mt-5 flex items-center gap-3">
        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden" aria-hidden>
          <div
            className="h-full rounded-full bg-foreground motion-safe:transition-all motion-safe:duration-700"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="text-xs text-muted-foreground tabular-nums shrink-0">
          {completed}/{visibleTasks.length} · {progress}%
        </span>
      </div>

      {/* Tasks */}
      <ul className="mt-5 space-y-1.5" aria-label="Mission tasks">
        {visibleTasks.map((t) => {
          const Icon = t.done ? CheckCircle2 : Circle;
          return (
            <li key={t.id}>
              <Link
                to={missionTaskDestination(t)}
                className={
                  "group flex items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 -mx-1 " +
                  "hover:border-border/60 hover:bg-background/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-all motion-safe:duration-300"
                }
              >
                <Icon
                  className={
                    "size-4 shrink-0 motion-safe:transition-colors motion-safe:duration-300 " +
                    (t.done ? "text-emerald-500" : "text-muted-foreground group-hover:text-foreground")
                  }
                  aria-hidden
                />
                <span
                  className={
                    "flex-1 text-sm min-w-0 truncate motion-safe:transition-colors motion-safe:duration-300 " +
                    (t.done ? "line-through text-muted-foreground" : "text-foreground")
                  }
                >
                  {t.label}
                </span>
                {t.target > 1 && !t.done && (
                  <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                    {t.progress}/{t.target}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Primary CTA / completion "what's next" */}
      {allDone ? (
        <div className="mt-6 rounded-2xl border border-emerald-200/60 bg-emerald-50/70 dark:border-emerald-800/40 dark:bg-emerald-950/30 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="size-4" aria-hidden />
            Mission complete. Beautifully done.
          </div>
          <p className="mt-1 text-xs text-emerald-800/80 dark:text-emerald-200/70">
            What would you like to do next?
          </p>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <NextStep to="/study-hub" Icon={BookOpen} label="Continue a hub" />
            <NextStep to="/ai/smart-flashcards" Icon={RefreshCw} label="Revise" />
            <NextStep to="/ai/quiz-studio" Icon={Target} label="Practice more" />
            <NextStep to="/ai/mock-tests" Icon={Sparkles} label="Mock test" />
          </div>
          <div className="mt-2 text-[11px] text-emerald-800/70 dark:text-emerald-200/60 inline-flex items-center gap-1.5">
            <Moon className="size-3" aria-hidden /> Or rest for today — you've earned it.
          </div>
        </div>
      ) : (
        <div className="mt-6 flex items-center justify-between gap-3 flex-wrap">
          {next && (
            <PrimaryActionLink
              to={missionTaskDestination(next)}
              size="lg"
              icon={<PlayCircle className="size-4" aria-hidden />}
            >
              {completed === 0 ? "Start your mission" : `Continue: ${shortLabel(next.label)}`}
            </PrimaryActionLink>
          )}
          {remaining > 0 && (
            <span className="text-xs text-muted-foreground">
              {remaining} task{remaining === 1 ? "" : "s"} remaining
            </span>
          )}
        </div>
      )}
    </section>
  );
}

function NextStep({ to, Icon, label }: { to: string; Icon: typeof BookOpen; label: string }) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-2 rounded-xl border border-emerald-200/60 dark:border-emerald-800/40 bg-background/60 px-3 py-2 text-xs font-medium text-foreground hover:border-emerald-500/60 motion-safe:transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Icon className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden />
      <span className="truncate">{label}</span>
    </Link>
  );
}

function shortLabel(label: string, max = 42): string {
  if (label.length <= max) return label;
  return label.slice(0, max - 1).trimEnd() + "…";
}
