import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Flame, Trophy, Sparkles, Zap, FileText, Wand2, Layers,
  GraduationCap, CalendarRange, Bot, Target, Clock, BookOpenCheck,
  CheckCircle2, Circle, Brain, TrendingUp,
} from "lucide-react";
import { LineChart, Line, ResponsiveContainer, Tooltip } from "recharts";
import { AppShell } from "@/components/site/app-shell";
import { ContinueLearningCard } from "@/components/site/continue-learning-card";
import { NovaCompanion } from "@/components/nova/nova-companion";
import {
  PageShell, PageHeader, Section, PrimaryActionLink, SecondaryAction,
  Disclosure, ListRow,
} from "@/components/ui/page-primitives";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useLearningEngine, getChallengeDestination, type MissionTask } from "@/lib/learning-engine";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Anusandhan" }] }),
  component: Dashboard,
});

function xpForLevel(level: number) {
  return Math.max(0, (level - 1) ** 2 * 100);
}

type QuickAction = { to: string; label: string; subtitle: string; icon: any };

const QUICK_ACTIONS: QuickAction[] = [
  { to: "/ai/nova",              label: "AI Tutor",   subtitle: "Ask anything",   icon: Bot },
  { to: "/ai/notes",             label: "Notes",      subtitle: "Generate notes", icon: FileText },
  { to: "/ai/quiz-studio",       label: "Quiz",       subtitle: "Practice tests", icon: Wand2 },
  { to: "/ai/flashcards-studio", label: "Flashcards", subtitle: "Quick revision", icon: Layers },
  { to: "/ai/study-planner",     label: "Planner",    subtitle: "Study goals",    icon: CalendarRange },
  { to: "/ai/mock-tests",        label: "Mock Tests", subtitle: "Exam practice",  icon: GraduationCap },
];

function greetingFor(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return "Late night";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Good night";
}

function Dashboard() {
  const { user } = useAuth();
  const firstName = user?.user_metadata?.full_name
    ? String(user.user_metadata.full_name).split(" ")[0]
    : user?.email?.split("@")[0] || "there";

  const { stats, mission, challenges, recommendations } = useLearningEngine();

  const { data: attempts = [] } = useQuery({
    queryKey: ["my-attempts", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_attempts")
        .select("id, quiz_id, score, correct_count, total_count, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
  });

  const { data: xp } = useQuery({
    queryKey: ["user-xp", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_xp").select("total_xp, level").eq("user_id", user!.id).maybeSingle();
      return data ?? { total_xp: 0, level: 1 };
    },
  });

  const { data: streak } = useQuery({
    queryKey: ["user-streak", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_streaks").select("current_streak, longest_streak").eq("user_id", user!.id).maybeSingle();
      return data ?? { current_streak: 0, longest_streak: 0 };
    },
  });

  const { data: leaderboard = [] } = useQuery({
    queryKey: ["weekly-leaderboard-top5"],
    queryFn: async () => {
      const { data } = await supabase.rpc("weekly_leaderboard");
      return (data ?? []).slice(0, 5);
    },
  });

  const totalCorrect = attempts.reduce((a, x) => a + (x.correct_count ?? 0), 0);
  const totalQ = attempts.reduce((a, x) => a + (x.total_count ?? 0), 0);
  const accuracy = totalQ ? Math.round((totalCorrect / totalQ) * 100) : 0;
  const chartData = [...attempts].reverse().map((a, i) => ({ name: `#${i + 1}`, score: Number(a.score) || 0 }));

  const level = xp?.level ?? 1;
  const totalXp = xp?.total_xp ?? 0;
  const curLevelXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  const inLevel = totalXp - curLevelXp;
  const span = Math.max(1, nextLevelXp - curLevelXp);
  const pct = Math.min(100, Math.round((inLevel / span) * 100));
  const currentStreak = streak?.current_streak ?? 0;

  const missionTasks = ((mission?.tasks as unknown as MissionTask[]) ?? []);
  const missionProgress = missionTasks.length
    ? Math.round((missionTasks.filter((t) => t.done).length / missionTasks.length) * 100)
    : 0;

  const readiness = Math.round(Number(stats?.exam_readiness ?? 0) * 100);
  const momentum = Math.round(Number(stats?.learning_momentum ?? 0) * 100);
  const consistency = Math.round(Number(stats?.study_consistency ?? 0) * 100);
  const weak = (stats?.weak_topics as string[] | null) ?? [];
  const strong = (stats?.strong_topics as string[] | null) ?? [];

  // Ranked recommendations, capped at 3
  const recoItems: Array<{ key: string; to: string; icon: any; label: string; sub: string; rank: number }> = [];
  if (recommendations?.recommended_quiz) {
    const q = recommendations.recommended_quiz;
    recoItems.push({ key: "quiz", to: "/ai/quiz-studio", icon: Wand2, label: q.topic ? `Quiz: ${q.topic}` : "Practice quiz", sub: `${q.difficulty} difficulty`, rank: q.rank });
  }
  if (recommendations?.recommended_flashcards) {
    const f = recommendations.recommended_flashcards;
    recoItems.push({ key: "cards", to: "/ai/flashcards-studio", icon: Layers, label: f.topic ? `Flashcards: ${f.topic}` : "Flashcard warm-up", sub: `${f.count} cards`, rank: f.rank });
  }
  if (recommendations?.recommended_revision?.topic) {
    const r = recommendations.recommended_revision;
    recoItems.push({ key: "revise", to: "/ai/notes", icon: BookOpenCheck, label: `Revise ${r.topic}`, sub: r.reason, rank: r.rank });
  }
  recoItems.sort((a, b) => b.rank - a.rank);
  const topReco = recoItems[0];

  const completedCount = missionTasks.filter((t) => t.done).length;
  const missionCta = mission?.tasks?.length
    ? (missionProgress === 100 ? "Review today's mission" : missionProgress > 0 ? "Continue mission" : "Start today's mission")
    : "Ask Raman anything";
  const firstOpenTask = missionTasks.find((t) => !t.done);
  const missionDest = firstOpenTask ? (missionTaskDestination(firstOpenTask) ?? "/ai/nova") : "/ai/nova";

  return (
    <AppShell>
      <PageShell>
        {/* 1. Greeting — quiet, one-line mission summary */}
        <PageHeader
          eyebrow={`${greetingFor()}, ${firstName}`}
          title={<>What should I study next?</>}
          subtitle={
            mission?.summary ??
            recommendations?.mentor_advice ??
            (attempts.length > 0
              ? "One focused session moves you closer to your goal."
              : "Let's start your learning journey today.")
          }
        />

        {/* 2. Today's Mission — the ONE dominant panel */}
        <Section tone="surface">
          <div className="calm-in">
            <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium uppercase tracking-wide">
                <Target className="size-3.5" /> Today's mission
              </span>
              {mission?.estimated_minutes ? (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="size-3.5" /> ~{mission.estimated_minutes} min left
                </span>
              ) : null}
            </div>

            <h2 className="mt-3 font-heading text-2xl sm:text-3xl font-semibold text-foreground leading-tight text-balance">
              {mission?.title ?? "Warm up your day"}
            </h2>

            {missionTasks.length > 0 && (
              <>
                <div className="mt-5 flex items-center gap-3">
                  <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-foreground rounded-full transition-all duration-500"
                      style={{ width: `${missionProgress}%` }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                    {completedCount}/{missionTasks.length} · {missionProgress}%
                  </span>
                </div>

                <ul className="mt-5 space-y-2">
                  {missionTasks.slice(0, 4).map((t) => {
                    const dest = missionTaskDestination(t);
                    const inner = (
                      <>
                        {t.done ? (
                          <CheckCircle2 className="size-4 mt-0.5 shrink-0 text-success" />
                        ) : (
                          <Circle className="size-4 mt-0.5 shrink-0 text-muted-foreground/50" />
                        )}
                        <span className={t.done ? "line-through text-muted-foreground" : "text-foreground"}>
                          {t.label}
                          {t.target > 1 && (
                            <span className="text-muted-foreground"> ({t.progress}/{t.target})</span>
                          )}
                        </span>
                      </>
                    );
                    return (
                      <li key={t.id}>
                        {dest ? (
                          <Link
                            to={dest}
                            className="flex items-start gap-2.5 text-sm rounded-lg -mx-1 px-1 py-0.5 hover:bg-muted/60 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {inner}
                          </Link>
                        ) : (
                          <div className="flex items-start gap-2.5 text-sm">{inner}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            <div className="mt-6">
              <PrimaryActionLink
                to={missionDest}
                size="lg"
                icon={<Sparkles className="size-4" />}
              >
                {missionCta}
              </PrimaryActionLink>
            </div>
          </div>
        </Section>

        {/* 3. Continue Learning — resume where you stopped */}
        <ContinueLearningCard />

        {/* 4. Raman recommends — one high-signal pick with a reason */}
        {topReco && (
          <Section title="Raman recommends">
            <div className="flex items-start gap-3">
              <div className="size-9 rounded-xl bg-muted grid place-items-center shrink-0 text-muted-foreground">
                <topReco.icon className="size-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-heading text-base font-semibold text-foreground leading-snug text-balance">
                  {topReco.label}
                </div>
                <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
                  Based on your recent activity, this is the fastest way to move today's readiness forward. {topReco.sub}
                </p>
                <div className="mt-3">
                  <PrimaryActionLink to={topReco.to} size="sm">
                    Review now
                  </PrimaryActionLink>
                </div>
              </div>
            </div>
          </Section>
        )}

        {/* 5. Recent activity — compact timeline */}
        {attempts.length > 0 && (
          <Section
            title="Recent activity"
            action={<Link to="/quizzes" className="hover:text-foreground transition-colors">All</Link>}
          >
            <ul className="divide-y divide-border/60">
              {attempts.slice(0, 4).map((a, i) => {
                const when = new Date(a.created_at as string);
                const relative = timeAgo(when);
                return (
                  <li key={a.id ?? i}>
                    <ListRow
                      to={a.quiz_id ? "/quiz/$id" : "/quizzes"}
                      {...(a.quiz_id ? ({ params: { id: String(a.quiz_id) } } as any) : {})}
                      icon={<BookOpenCheck className="size-4" />}
                      title={`Quiz attempt · ${a.correct_count}/${a.total_count}`}
                      meta={relative}
                      trailing={<span className="tabular-nums">{Math.round(Number(a.score) || 0)}%</span>}
                    />
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        {/* Progressive disclosure — everything else lives here */}
        <Disclosure label="More" hint="Streak, challenges, insights, tools">
          <div className="space-y-8 pt-2">
            {/* Streak + Daily Goal */}
            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/achievements"
                className="rounded-2xl border border-border/60 bg-card p-4 hover:border-border transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Flame className="size-5 text-muted-foreground" />
                  <div>
                    <div className="font-heading text-xl font-semibold leading-none tabular-nums">{currentStreak}</div>
                    <div className="text-xs text-muted-foreground mt-1.5">Day streak</div>
                  </div>
                </div>
              </Link>
              <Link
                to="/ai/study-planner"
                className="rounded-2xl border border-border/60 bg-card p-4 hover:border-border transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Target className="size-5 text-muted-foreground" />
                  <div>
                    <div className="font-heading text-xl font-semibold leading-none tabular-nums">{missionProgress}%</div>
                    <div className="text-xs text-muted-foreground mt-1.5">Today's mission</div>
                  </div>
                </div>
              </Link>
            </div>

            {/* AI Challenges */}
            {challenges.length > 0 && (
              <Section
                title="AI challenges"
                action={
                  <span className="tabular-nums">
                    {challenges.filter((c) => c.completed_at).length}/{challenges.length}
                  </span>
                }
              >
                <ul className="divide-y divide-border/60">
                  {challenges.slice(0, 3).map((c) => {
                    const done = !!c.completed_at;
                    const dest = getChallengeDestination(
                      c.challenge_type,
                      recommendations?.recommended_topic ?? null,
                    );
                    return (
                      <li key={c.id}>
                        <ListRow
                          to={dest.to}
                          icon={done ? <CheckCircle2 className="size-4 text-success" /> : <Sparkles className="size-4" />}
                          title={c.title}
                          meta={`${c.progress}/${c.target_value} · +${c.xp_reward} XP`}
                        />
                      </li>
                    );
                  })}
                </ul>
              </Section>
            )}

            {/* Learner insights */}
            {(readiness > 0 || momentum > 0 || weak.length > 0) && (
              <Section
                title="Your learning"
                action={<Link to="/analytics" className="hover:text-foreground transition-colors">Details</Link>}
              >
                <div className="grid grid-cols-3 gap-3">
                  <StatCell icon={<TrendingUp className="size-3.5" />} label="Readiness" value={`${readiness}%`} />
                  <StatCell icon={<Brain className="size-3.5" />} label="Momentum" value={`${momentum}%`} />
                  <StatCell icon={<Clock className="size-3.5" />} label="Consistency" value={`${consistency}%`} />
                </div>
                {weak.length > 0 && (
                  <div className="pt-2">
                    <div className="text-xs text-muted-foreground mb-2">Focus on</div>
                    <div className="flex flex-wrap gap-1.5">
                      {weak.slice(0, 4).map((t) => (
                        <TagPill key={t} to="/analytics">{t}</TagPill>
                      ))}
                    </div>
                  </div>
                )}
                {strong.length > 0 && (
                  <div>
                    <div className="text-xs text-muted-foreground mb-2">Confident in</div>
                    <div className="flex flex-wrap gap-1.5">
                      {strong.slice(0, 4).map((t) => (
                        <TagPill key={t} to="/analytics">{t}</TagPill>
                      ))}
                    </div>
                  </div>
                )}
              </Section>
            )}

            {/* Quick tools */}
            <Section title="Tools">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {QUICK_ACTIONS.map((a) => (
                  <Link
                    key={a.to}
                    to={a.to}
                    className="rounded-2xl border border-border/60 bg-card p-4 hover:border-border transition-colors"
                  >
                    <a.icon className="size-4 text-muted-foreground mb-3" />
                    <div className="text-sm font-medium text-foreground">{a.label}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{a.subtitle}</div>
                  </Link>
                ))}
              </div>
            </Section>

            {/* Progress */}
            <Section
              title="Your progress"
              action={<Link to="/analytics" className="hover:text-foreground transition-colors">Details</Link>}
            >
              <div className="flex items-center gap-4">
                <div className="size-12 rounded-2xl bg-muted grid place-items-center shrink-0">
                  <Zap className="size-5 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="font-heading text-lg font-semibold leading-none">Level {level}</div>
                    <div className="text-xs text-muted-foreground tabular-nums">{totalXp.toLocaleString()} XP</div>
                  </div>
                  <div className="mt-2.5 h-1 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-foreground rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                    {inLevel}/{span} XP to level {level + 1}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-2">
                <StatCell icon={<Trophy className="size-3.5" />} label="Best streak" value={`${streak?.longest_streak ?? 0}`} />
                <StatCell icon={<Target className="size-3.5" />} label="Accuracy" value={`${accuracy}%`} />
                <StatCell icon={<Sparkles className="size-3.5" />} label="Quizzes" value={`${attempts.length}`} />
              </div>
            </Section>

            {/* Score trend */}
            {chartData.length > 0 && (
              <Section
                title="Score trend"
                action={<Link to="/quizzes" className="hover:text-foreground transition-colors">View all</Link>}
              >
                <div className="h-32">
                  <ResponsiveContainer>
                    <LineChart data={chartData}>
                      <Tooltip
                        contentStyle={{
                          background: "var(--card)",
                          border: "1px solid var(--border)",
                          borderRadius: 12,
                          fontSize: 12,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="var(--foreground)"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Section>
            )}

            {/* Raman companion */}
            <Section title="Today with Raman">
              <NovaCompanion />
            </Section>

            {/* Leaderboard */}
            <Section
              title="Weekly leaderboard"
              action={<Link to="/leaderboard" className="hover:text-foreground transition-colors">Full</Link>}
            >
              {leaderboard.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">
                  No XP earned this week yet. Be the first.
                </p>
              ) : (
                <ul className="divide-y divide-border/60">
                  {leaderboard.map((row: any, i: number) => (
                    <li
                      key={row.user_id}
                      className={`flex items-center justify-between py-3 ${
                        row.user_id === user?.id ? "text-foreground" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-5 text-xs text-muted-foreground tabular-nums text-right">
                          {i + 1}
                        </div>
                        <div className="text-sm font-medium truncate">
                          {row.full_name}
                          {row.user_id === user?.id && (
                            <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                          )}
                        </div>
                      </div>
                      <div className="text-sm tabular-nums text-muted-foreground">
                        {row.weekly_xp.toLocaleString()} XP
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>
        </Disclosure>
      </PageShell>
    </AppShell>
  );
}

function StatCell({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-muted/40 p-3">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        {icon}
        <span className="text-xs">{label}</span>
      </div>
      <div className="font-heading text-lg font-semibold mt-1 tabular-nums text-foreground">
        {value}
      </div>
    </div>
  );
}

function TagPill({ children, to }: { children: React.ReactNode; to?: string }) {
  const className = "text-xs bg-muted/60 text-foreground/80 px-2.5 py-1 rounded-full hover:bg-muted transition-colors";
  if (to) {
    return (
      <Link to={to} className={className}>
        {children}
      </Link>
    );
  }
  return <span className={className}>{children}</span>;
}

function missionTaskDestination(t: MissionTask): string | null {
  switch (t.type) {
    case "quiz_attempted":
    case "quiz_scored":
      return "/quizzes";
    case "flashcard_reviewed":
      return "/flashcards";
    case "note_created":
    case "note_read":
      return "/ai/notes";
    case "pdf_uploaded":
      return "/ai/pdf";
    case "mindmap_created":
      return "/ai/mind-maps";
    case "infographic_created":
      return "/ai/infographics";
    case "planner_task_completed":
      return "/ai/study-planner";
    case "mock_test_attempted":
      return "/ai/mock-tests";
    case "raman_message":
    case "doubt_solved":
      return "/ai/nova";
    case "bookmark_added":
      return "/bookmarks";
    case "revision_session":
      return "/ai/smart-flashcards";
    default:
      return null;
  }
}

function timeAgo(d: Date) {
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return d.toLocaleDateString();
}
