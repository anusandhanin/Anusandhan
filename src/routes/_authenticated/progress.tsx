// Phase 7.0 — Academic Progress dashboard (/progress)

import {
  createFileRoute,
  Link,
  useRouter,
} from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Trophy,
  Flame,
  Target,
  Award,
  BookOpen,
  Sparkles,
  CheckCircle2,
  TrendingUp,
  Calendar,
  GraduationCap,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LoadingState } from "@/components/ui/state";
import { getProgressOverview } from "@/lib/progress.functions";
import { FeaturePageHero, HERO_PRESETS } from "@/components/feature-board";

export const Route = createFileRoute("/_authenticated/progress")({
  head: () => ({
    meta: [
      { title: "Progress — Anusandhan" },
      {
        name: "description",
        content:
          "Your academic level, streaks, subject mastery, achievements, and study heatmap.",
      },
    ],
  }),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8">
          <Card className="p-6">
            <h2 className="text-lg font-semibold">Couldn't load progress</h2>
            <p className="text-sm text-muted-foreground mt-2">
              {error.message}
            </p>
            <Button
              className="mt-4"
              onClick={() => {
                reset();
                router.invalidate();
              }}
            >
              Try again
            </Button>
          </Card>
        </div>
      </AppShell>
    );
  },
  notFoundComponent: () => (
    <AppShell>
      <div className="p-8">Not found.</div>
    </AppShell>
  ),
  component: ProgressPage,
});

function ProgressPage() {
  const fn = useServerFn(getProgressOverview);
  const { data, isLoading } = useQuery({
    queryKey: ["progress-overview"],
    queryFn: () => fn(),
  });

  return (
    <AppShell>
      <PageCanvas>
      <div className="p-6 lg:p-10 max-w-6xl mx-auto space-y-8">
        <FeaturePageHero
          feature="analytics"
          eyebrow={HERO_PRESETS.analytics.eyebrow}
          title="Your journey"
          description="Real progress from your study events — no clicks, no games. Just what you've genuinely learned."
          stats={data ? [
            { label: "Academic level", value: `L${data.xp.level}`, caption: data.xp.tier },
            { label: "Study streak", value: `${data.streak.current}`, caption: `Best ${data.streak.longest} days` },
            { label: "Exam readiness", value: data.readiness != null ? `${data.readiness}%` : "—", caption: data.consistency != null ? `${data.consistency}% consistency` : "" },
          ] : [...HERO_PRESETS.analytics.defaultStats]}
        />


        {isLoading || !data ? (
          <LoadingState label="Loading your progress…" />
        ) : (
          <>
            {/* Level + XP + streak */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <Card className="p-6 lg:col-span-2 bg-gradient-to-br from-brand/10 to-transparent border-brand/20">
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <Trophy className="size-3.5" /> Academic Level
                </div>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="font-heading text-5xl font-bold">
                    L{data.xp.level}
                  </span>
                  <span className="text-lg font-medium text-brand">
                    {data.xp.tier}
                  </span>
                </div>
                <div className="mt-4">
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-brand transition-all"
                      style={{ width: `${data.xp.progress_pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-muted-foreground mt-1.5">
                    <span>{data.xp.total.toLocaleString()} XP</span>
                    <span>
                      {(
                        data.xp.next_level_xp - data.xp.total
                      ).toLocaleString()}{" "}
                      XP to L{data.xp.level + 1}
                    </span>
                  </div>
                </div>
              </Card>

              <Card className="p-6">
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <Flame className="size-3.5" /> Study Streak
                </div>
                <div className="mt-2 font-heading text-5xl font-bold">
                  {data.streak.current}
                  <span className="text-lg text-muted-foreground ml-1">
                    days
                  </span>
                </div>
                <div className="text-[11px] text-muted-foreground mt-1">
                  Longest: {data.streak.longest} days
                </div>
              </Card>
            </section>

            {/* Health stats */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <MiniStat
                label="Exam Readiness"
                value={data.readiness != null ? `${data.readiness}%` : "—"}
                icon={<Target className="size-3.5" />}
              />
              <MiniStat
                label="Consistency"
                value={data.consistency != null ? `${data.consistency}%` : "—"}
                icon={<TrendingUp className="size-3.5" />}
              />
              <MiniStat
                label="Achievements"
                value={data.achievements.filter((a) => a.completed_at).length}
                icon={<Award className="size-3.5" />}
              />
              <MiniStat
                label="Badges"
                value={data.badges.filter((b) => b.earned_at).length}
                icon={<Sparkles className="size-3.5" />}
              />
            </section>

            {/* Heatmap */}
            <Section
              icon={<Calendar className="size-3.5" />}
              title="Study Heatmap"
            >
              <Card className="p-4 overflow-x-auto">
                <Heatmap data={data.heatmap} />
                <div className="flex items-center justify-end gap-2 mt-3 text-[10px] text-muted-foreground">
                  <span>Less</span>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="size-3 rounded-sm"
                      style={{ background: heatColor(i * 2) }}
                    />
                  ))}
                  <span>More</span>
                </div>
              </Card>
            </Section>

            {/* Subject levels */}
            {data.subjects.length > 0 && (
              <Section
                icon={<BookOpen className="size-3.5" />}
                title="Subject Mastery"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {data.subjects.map((s) => (
                    <Card key={s.subject} className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-medium truncate">
                          {s.subject}
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          L{s.level}
                        </Badge>
                      </div>
                      <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-brand"
                          style={{ width: `${Math.round(s.mastery * 100)}%` }}
                        />
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-1">
                        {Math.round(s.mastery * 100)}% mastery
                      </div>
                    </Card>
                  ))}
                </div>
              </Section>
            )}

            {/* Weekly challenges */}
            <Section
              icon={<Target className="size-3.5" />}
              title="This Week"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.weekly_challenges.map((c) => {
                  const pct = Math.min(
                    100,
                    Math.round((c.done / c.target) * 100),
                  );
                  return (
                    <Card key={c.id} className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-medium">{c.label}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {c.done}/{c.target}
                        </div>
                      </div>
                      <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full ${pct >= 100 ? "bg-emerald-500" : "bg-brand"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </Card>
                  );
                })}
              </div>
            </Section>

            {/* Achievements */}
            {data.achievements.length > 0 && (
              <Section
                icon={<Award className="size-3.5" />}
                title="Achievements"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {data.achievements.map((a) => {
                    const earned = !!a.completed_at;
                    const pct = a.target_value
                      ? Math.min(
                          100,
                          Math.round(((a.progress ?? 0) / a.target_value) * 100),
                        )
                      : earned
                        ? 100
                        : 0;
                    return (
                      <Card
                        key={a.id}
                        className={`p-4 ${earned ? "border-brand/40" : "opacity-70"}`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`shrink-0 rounded-lg p-2 ${earned ? "bg-brand/10 text-brand" : "bg-muted text-muted-foreground"}`}
                          >
                            <Trophy className="size-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-medium text-sm truncate">
                                {a.name}
                              </div>
                              {earned && (
                                <CheckCircle2 className="size-4 text-brand shrink-0" />
                              )}
                            </div>
                            {a.description && (
                              <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                                {a.description}
                              </p>
                            )}
                            {a.target_value ? (
                              <div className="mt-2 h-1 rounded-full bg-muted overflow-hidden">
                                <div
                                  className="h-full bg-brand"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </Section>
            )}

            {/* Badges */}
            {data.badges.length > 0 && (
              <Section
                icon={<Sparkles className="size-3.5" />}
                title="Academic Badges"
              >
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                  {data.badges.map((b) => {
                    const earned = !!b.earned_at;
                    return (
                      <Card
                        key={b.id}
                        className={`p-4 text-center ${earned ? "border-brand/40" : "opacity-50"}`}
                      >
                        <div
                          className={`mx-auto rounded-full size-10 flex items-center justify-center ${
                            earned
                              ? "bg-brand/10 text-brand"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          <Award className="size-5" />
                        </div>
                        <div className="mt-2 text-xs font-medium truncate">
                          {b.name}
                        </div>
                        {b.tier && (
                          <Badge
                            variant="outline"
                            className="text-[9px] mt-1 capitalize"
                          >
                            {b.tier}
                          </Badge>
                        )}
                      </Card>
                    );
                  })}
                </div>
              </Section>
            )}

            <div className="pt-4 border-t flex items-center justify-between">
              <div className="text-xs text-muted-foreground">
                Progress reflects real study events — no XP for clicks.
              </div>
              <Link to="/journey">
                <Button variant="outline" size="sm">
                  View Learning Journey
                </Button>
              </Link>
            </div>
          </>
        )}
      </div>
          </PageCanvas>
    </AppShell>
  );
}

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
        {icon} {title}
      </div>
      {children}
    </section>
  );
}

function MiniStat({
  label,
  value,
  icon,
}: {
  label: string;
  value: number | string;
  icon: React.ReactNode;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
        {icon} {label}
      </div>
      <div className="mt-1 font-heading text-2xl font-bold">
        {typeof value === "number" ? value.toLocaleString() : value}
      </div>
    </Card>
  );
}

function heatColor(count: number): string {
  if (count <= 0) return "hsl(var(--muted))";
  if (count < 2) return "color-mix(in oklab, hsl(var(--brand)) 20%, transparent)";
  if (count < 5) return "color-mix(in oklab, hsl(var(--brand)) 40%, transparent)";
  if (count < 10) return "color-mix(in oklab, hsl(var(--brand)) 65%, transparent)";
  return "hsl(var(--brand))";
}

function Heatmap({ data }: { data: { date: string; count: number }[] }) {
  // Group into weeks (columns), 7 rows per column.
  const cols: { date: string; count: number }[][] = [];
  let cur: { date: string; count: number }[] = [];
  data.forEach((d, i) => {
    cur.push(d);
    if (cur.length === 7 || i === data.length - 1) {
      cols.push(cur);
      cur = [];
    }
  });

  return (
    <div className="flex gap-1">
      {cols.map((col, i) => (
        <div key={i} className="flex flex-col gap-1">
          {col.map((d) => (
            <div
              key={d.date}
              title={`${d.date}: ${d.count} event${d.count === 1 ? "" : "s"}`}
              className="size-3 rounded-sm"
              style={{ background: heatColor(d.count) }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
