import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Sparkles, Flame, Clock, Target, GraduationCap, RefreshCw, BookOpen,
  Trophy, TrendingUp, TrendingDown, Layers, CalendarCheck, PlayCircle,
  CheckCircle2,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas, PageHero, Section, Surface, PrimaryButton } from "@/components/canvas";
import { ListRow } from "@/components/ui/page-primitives";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useLearningEngine } from "@/lib/learning-engine";
import { useLearningTimeline, type ActivityEntry } from "@/lib/learning-continuity";
import { readLearningMemory, type MasteryLevel, type TopicMemory } from "@/lib/raman-memory";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Your progress — Anusandhan" },
      { name: "description", content: "A weekly learning progress report from Raman: what you improved, what still needs work, and what to study next." },
    ],
  }),
  component: ProgressReport,
});

/* ────────────────────────────── helpers ────────────────────────────── */

const MASTERY_ORDER: MasteryLevel[] = ["learning", "practicing", "confident", "mastered"];

const MASTERY_META: Record<MasteryLevel, { label: string; hint: string; tone: string }> = {
  new:        { label: "Just started",  hint: "Freshly introduced",              tone: "text-muted-foreground" },
  learning:   { label: "Learning",      hint: "Building understanding",          tone: "text-indigo-600 dark:text-indigo-300" },
  practicing: { label: "Practicing",    hint: "Getting comfortable",             tone: "text-blue-600 dark:text-blue-300" },
  confident:  { label: "Confident",     hint: "Ready for tougher problems",      tone: "text-emerald-600 dark:text-emerald-300" },
  mastered:   { label: "Mastered",      hint: "Solid — keep it warm with revision", tone: "text-amber-600 dark:text-amber-300" },
};

function startOfWeek(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - x.getDay()); // Sunday-start
  return x;
}

function daysAgo(n: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}

function humanizeMinutes(min: number) {
  if (min < 1) return "<1 min";
  if (min < 60) return `${Math.round(min)} min`;
  const h = Math.floor(min / 60);
  const m = Math.round(min - h * 60);
  return m ? `${h}h ${m}m` : `${h}h`;
}

function activityIcon(kind: ActivityEntry["kind"]) {
  switch (kind) {
    case "lesson":    return GraduationCap;
    case "notes":     return BookOpen;
    case "flashcards":return Layers;
    case "quiz":
    case "practice":  return Target;
    case "mistakes":  return RefreshCw;
    case "revision":  return RefreshCw;
    case "pdf":       return BookOpen;
    case "mission":   return Sparkles;
    case "mindmap":   return Sparkles;
    default:          return CheckCircle2;
  }
}

function narrativeFor(entry: ActivityEntry): string {
  const t = entry.context?.topic ?? entry.context?.subject ?? entry.title;
  switch (entry.kind) {
    case "lesson":     return `Learned ${t}`;
    case "notes":      return `Made notes on ${t}`;
    case "flashcards": return `Revised flashcards on ${t}`;
    case "quiz":       return `Practised a quiz on ${t}`;
    case "practice":   return `Practised ${t}`;
    case "mistakes":   return `Reviewed mistakes in ${t}`;
    case "revision":   return `Revised ${t}`;
    case "pdf":        return `Studied a PDF on ${t}`;
    case "mission":    return `Completed today's mission`;
    case "mindmap":    return `Sketched a mind map for ${t}`;
    default:           return entry.title;
  }
}

/* ────────────────────────────── page ────────────────────────────── */

export function ProgressReport() {
  const { user } = useAuth();
  const firstName = user?.user_metadata?.full_name
    ? String(user.user_metadata.full_name).split(" ")[0]
    : user?.email?.split("@")[0] || "there";

  const { stats, mission, recommendations } = useLearningEngine();
  const timeline = useLearningTimeline();

  const { data: streak } = useQuery({
    queryKey: ["user-streak", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_streaks")
        .select("current_streak, longest_streak")
        .eq("user_id", user!.id)
        .maybeSingle();
      return data ?? { current_streak: 0, longest_streak: 0 };
    },
  });

  const { data: recentAttempts = [] } = useQuery({
    queryKey: ["progress-attempts", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const since = daysAgo(14).toISOString();
      const { data } = await supabase
        .from("quiz_attempts")
        .select("correct_count, total_count, created_at")
        .eq("user_id", user!.id)
        .gte("created_at", since);
      return data ?? [];
    },
  });

  /* Mastery buckets from learning memory. */
  const memory = readLearningMemory(user?.id);
  const topics = Object.values(memory.topics);
  const mastery: Record<MasteryLevel, TopicMemory[]> = {
    new: [], learning: [], practicing: [], confident: [], mastered: [],
  };
  for (const t of topics) mastery[t.mastery].push(t);
  for (const level of MASTERY_ORDER) {
    mastery[level].sort((a, b) => b.lastSeen - a.lastSeen);
  }

  /* This-week narrative timeline. */
  const weekStart = startOfWeek().getTime();
  const weekEntries = timeline.filter((e) => e.at >= weekStart);
  // De-duplicate near-identical narratives (e.g. multiple flashcard sessions).
  const seen = new Set<string>();
  const journey = weekEntries
    .map((e) => ({ e, key: `${e.kind}:${e.context?.topic ?? e.title}` }))
    .filter(({ key }) => (seen.has(key) ? false : (seen.add(key), true)))
    .slice(0, 6);

  /* Week-over-week accuracy delta. */
  const thisWeekCutoff = daysAgo(6).getTime();
  const lastWeekCutoff = daysAgo(13).getTime();
  const thisWeek = recentAttempts.filter((a) => new Date(a.created_at as string).getTime() >= thisWeekCutoff);
  const lastWeek = recentAttempts.filter((a) => {
    const t = new Date(a.created_at as string).getTime();
    return t < thisWeekCutoff && t >= lastWeekCutoff;
  });
  const accOf = (rows: typeof recentAttempts) => {
    const q = rows.reduce((n, r) => n + (r.total_count ?? 0), 0);
    const c = rows.reduce((n, r) => n + (r.correct_count ?? 0), 0);
    return q ? Math.round((c / q) * 100) : null;
  };
  const thisAcc = accOf(thisWeek);
  const lastAcc = accOf(lastWeek);
  const accDelta = thisAcc !== null && lastAcc !== null ? thisAcc - lastAcc : null;

  /* Time investment by activity kind (this week). */
  const timeByKind = new Map<string, number>();
  for (const e of weekEntries) {
    const min = (e.durationMs ?? 0) / 60000;
    if (min <= 0) continue;
    timeByKind.set(e.kind, (timeByKind.get(e.kind) ?? 0) + min);
  }
  const timeBuckets = [
    { key: "lesson",     label: "Learning",   icon: GraduationCap },
    { key: "practice",   label: "Practice",   icon: Target },
    { key: "quiz",       label: "Quizzes",    icon: Target },
    { key: "revision",   label: "Revision",   icon: RefreshCw },
    { key: "flashcards", label: "Flashcards", icon: Layers },
    { key: "notes",      label: "Reading",    icon: BookOpen },
    { key: "pdf",        label: "Reading",    icon: BookOpen },
  ];
  const timeAgg = new Map<string, number>();
  for (const b of timeBuckets) {
    timeAgg.set(b.label, (timeAgg.get(b.label) ?? 0) + (timeByKind.get(b.key) ?? 0));
  }
  const totalMin = [...timeAgg.values()].reduce((a, b) => a + b, 0);
  const timeItems = [...timeAgg.entries()]
    .filter(([, m]) => m > 0)
    .sort((a, b) => b[1] - a[1]);

  /* Consistency. */
  const activeDays = new Set(
    weekEntries.map((e) => new Date(e.at).toDateString()),
  ).size;
  const avgSessionMin = weekEntries.length
    ? Math.round(weekEntries.reduce((n, e) => n + (e.durationMs ?? 0), 0) / weekEntries.length / 60000)
    : 0;
  const missionTasks = ((mission?.tasks as unknown as { done: boolean }[]) ?? []);
  const missionPct = missionTasks.length
    ? Math.round((missionTasks.filter((t) => t.done).length / missionTasks.length) * 100)
    : 0;
  const consistency = Math.round(Number(stats?.study_consistency ?? 0) * 100);

  /* Revision health. */
  const dueSoon = topics.filter((t) => t.mastery === "practicing" || t.mastery === "confident").filter((t) => Date.now() - t.lastSeen > 2 * 86400_000);
  const overdue = topics.filter((t) => Date.now() - t.lastSeen > 5 * 86400_000 && t.mastery !== "mastered");
  const masteredCount = mastery.mastered.length;
  const revisionCount = recommendations?.recommended_flashcards?.count
    ?? recommendations?.recommended_flashcards?.due
    ?? dueSoon.length;

  /* Improvement highlights. */
  const highlights: { title: string; sub: string; icon: React.ReactNode; positive: boolean }[] = [];
  if (accDelta !== null && accDelta > 0) {
    highlights.push({ title: `Accuracy up ${accDelta}%`, sub: "You're getting steadier on quizzes.", icon: <TrendingUp className="size-4" aria-hidden />, positive: true });
  } else if (accDelta !== null && accDelta < 0) {
    highlights.push({ title: `Accuracy dipped ${Math.abs(accDelta)}%`, sub: "A short revision this week will bring it back.", icon: <TrendingDown className="size-4" aria-hidden />, positive: false });
  }
  if ((streak?.current_streak ?? 0) >= 3) {
    highlights.push({ title: `${streak?.current_streak}-day streak`, sub: "You've shown up consistently — that's how mastery is built.", icon: <Flame className="size-4" aria-hidden />, positive: true });
  }
  if (mastery.confident.length + mastery.mastered.length > 0) {
    highlights.push({ title: `${mastery.confident.length + mastery.mastered.length} topics feeling solid`, sub: "Great sign — try harder problems on these next.", icon: <Trophy className="size-4" aria-hidden />, positive: true });
  }
  if (weekEntries.length >= 5) {
    highlights.push({ title: `${weekEntries.length} learning moments this week`, sub: "You've been actively engaged, not just browsing.", icon: <Sparkles className="size-4" aria-hidden />, positive: true });
  }
  if (highlights.length === 0) {
    highlights.push({ title: "A fresh start this week", sub: "Complete one session today and Raman will start tracking your growth.", icon: <Sparkles className="size-4" aria-hidden />, positive: true });
  }

  /* Raman's reflection — build a personal note. */
  const reflection = useMemo(() => {
    const parts: string[] = [];
    parts.push(`${firstName}, here's what I noticed this week.`);
    if (mastery.confident[0]) {
      parts.push(`You became noticeably more confident in ${mastery.confident[0].label}.`);
    } else if (mastery.practicing[0]) {
      parts.push(`You're making steady progress on ${mastery.practicing[0].label}.`);
    }
    if (dueSoon[0]) {
      parts.push(`Next, I'd like us to strengthen ${dueSoon[0].label} before we increase the difficulty.`);
    } else if (recommendations?.recommended_topic) {
      parts.push(`Next, I'd like us to focus on ${recommendations.recommended_topic}.`);
    }
    if (parts.length === 1) {
      parts.push("Complete one lesson and I'll have something more personal to say next week.");
    }
    return parts.join(" ");
  }, [firstName, mastery.confident, mastery.practicing, dueSoon, recommendations?.recommended_topic]);

  /* Single dominant recommendation. */
  const nextStep = useMemo(() => {
    if (missionTasks.length && missionPct < 100) {
      return { label: "Finish today's mission", to: "/dashboard" };
    }
    if (overdue[0]) return { label: `Revise ${overdue[0].label}`, to: "/ai/smart-flashcards" };
    if (dueSoon[0]) return { label: `Revise ${dueSoon[0].label}`, to: "/ai/smart-flashcards" };
    if (recommendations?.recommended_topic) return { label: `Continue ${recommendations.recommended_topic}`, to: "/ai/tutor" };
    return { label: "Start a new lesson with Raman", to: "/ai/tutor" };
  }, [missionTasks.length, missionPct, overdue, dueSoon, recommendations?.recommended_topic]);

  return (
    <AppShell>
      <PageShell>
        <div className="pt-1">
          <p className="text-xs uppercase tracking-widest text-muted-foreground font-medium">
            Weekly report
          </p>
          <h1 className="mt-1 font-heading text-2xl sm:text-3xl font-semibold text-foreground">
            Your progress this week
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            A note from Raman on what you improved, what still needs work, and what to try next.
          </p>
        </div>

        {/* 1. Learning Journey */}
        <Section title="Learning journey">
          {journey.length === 0 ? (
            <EmptyLine text="No sessions logged yet this week. One lesson is enough to start the story." />
          ) : (
            <ul className="space-y-1.5">
              {journey.map(({ e }) => {
                const Icon = activityIcon(e.kind);
                return (
                  <li key={e.id} className="flex items-start gap-3 text-sm">
                    <CheckCircle2 className="size-4 mt-0.5 shrink-0 text-emerald-500" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-foreground truncate">{narrativeFor(e)}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1.5">
                        <Icon className="size-3" aria-hidden />
                        {new Date(e.at).toLocaleDateString(undefined, { weekday: "long" })}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        {/* 2. Mastery Overview */}
        <Section title="Where each topic stands">
          {topics.length === 0 ? (
            <EmptyLine text="Raman will start placing your topics into these buckets after your first few lessons." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MASTERY_ORDER.map((level) => {
                const list = mastery[level];
                if (!list.length) return null;
                const meta = MASTERY_META[level];
                return (
                  <div key={level} className="rounded-2xl border border-border/60 bg-card p-4">
                    <div className={`text-[11px] uppercase tracking-widest font-bold ${meta.tone}`}>
                      {meta.label} · {list.length}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{meta.hint}</p>
                    <ul className="mt-2.5 flex flex-wrap gap-1.5">
                      {list.slice(0, 6).map((t) => (
                        <li key={t.topic} className="text-xs bg-muted/60 text-foreground/80 px-2.5 py-1 rounded-full">
                          {t.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </Section>

        {/* 3. Improvement Highlights */}
        <Section title="What improved">
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {highlights.map((h) => (
              <li
                key={h.title}
                className="rounded-2xl border border-border/60 bg-card p-4 flex gap-3"
              >
                <div className={`size-9 rounded-2xl grid place-items-center shrink-0 ${h.positive ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300"}`} aria-hidden>
                  {h.icon}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{h.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{h.sub}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        {/* 4. Revision Health */}
        <Section title="Revision health">
          <div className="grid grid-cols-3 gap-3">
            <MiniStat icon={<RefreshCw className="size-3.5" aria-hidden />} label="Due today" value={`${dueSoon.length}`} />
            <MiniStat icon={<Clock className="size-3.5" aria-hidden />} label="Overdue" value={`${overdue.length}`} />
            <MiniStat icon={<Trophy className="size-3.5" aria-hidden />} label="Mastered" value={`${masteredCount}`} />
          </div>
          <div className="mt-4 flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              {revisionCount > 0
                ? `About ${revisionCount} topics could use a quick review.`
                : "You're up to date. Keep it warm with a light session."}
            </p>
            <PrimaryActionLink to="/ai/smart-flashcards" icon={<RefreshCw className="size-4" aria-hidden />}>
              Start revision
            </PrimaryActionLink>
          </div>
        </Section>

        {/* 5. Learning Consistency */}
        <Section title="Learning consistency">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <MiniStat icon={<CalendarCheck className="size-3.5" aria-hidden />} label="Study days" value={`${activeDays}/7`} />
            <MiniStat icon={<Clock className="size-3.5" aria-hidden />} label="Avg session" value={avgSessionMin > 0 ? humanizeMinutes(avgSessionMin) : "—"} />
            <MiniStat icon={<Target className="size-3.5" aria-hidden />} label="Today's mission" value={`${missionPct}%`} />
            <MiniStat icon={<Flame className="size-3.5" aria-hidden />} label="Consistency" value={`${consistency}%`} />
          </div>
        </Section>

        {/* 6. Time Investment */}
        <Section title="Where your time went">
          {totalMin === 0 ? (
            <EmptyLine text="Once you finish a session, Raman will show how you split your time." />
          ) : (
            <ul className="space-y-2">
              {timeItems.map(([label, min]) => {
                const pct = totalMin > 0 ? Math.round((min / totalMin) * 100) : 0;
                return (
                  <li key={label}>
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                      <span className="font-medium text-foreground">{label}</span>
                      <span className="tabular-nums">{humanizeMinutes(min)} · {pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden" aria-hidden>
                      <div
                        className="h-full rounded-full bg-foreground motion-safe:transition-all motion-safe:duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        {/* 7. Raman Reflection */}
        <section
          aria-label="Raman's reflection"
          className="rounded-2xl border border-border/70 bg-gradient-to-br from-indigo-50 via-card to-violet-50/60 dark:from-indigo-950/40 dark:via-card dark:to-violet-950/30 p-4 sm:p-5 flex gap-3"
        >
          <div className="size-9 shrink-0 rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white grid place-items-center shadow-sm" aria-hidden>
            <GraduationCap className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
              Raman's reflection
            </div>
            <p className="mt-1 text-sm text-foreground leading-relaxed">{reflection}</p>
          </div>
        </section>

        {/* 8. Single Recommendation */}
        <Section title="What to do next">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground min-w-0">
              One focused step is better than five open tabs.
            </p>
            <PrimaryActionLink to={nextStep.to} size="lg" icon={<PlayCircle className="size-4" aria-hidden />}>
              {nextStep.label}
            </PrimaryActionLink>
          </div>
          {/* A quiet secondary path — never a competing CTA. */}
          <div className="mt-2">
            <ListRow
              to="/dashboard"
              icon={<Sparkles className="size-4" aria-hidden />}
              title="Back to today's desk"
              meta="Your dashboard"
            />
          </div>
        </Section>
      </PageShell>
    </AppShell>
  );
}

/* ────────────────────────────── bits ────────────────────────────── */

function MiniStat({
  icon, label, value,
}: {
  icon: React.ReactNode; label: string; value: string;
}) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}<span>{label}</span>
      </div>
      <div className="mt-1 font-heading text-lg font-semibold tabular-nums text-foreground">
        {value}
      </div>
    </div>
  );
}

function EmptyLine({ text }: { text: string }) {
  return <p className="text-sm text-muted-foreground py-2">{text}</p>;
}

// Kept as a hint for future retention charts if needed.
export const _linkNote: typeof Link = Link;
