import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import {
  buildMonthlyReview,
  buildWeeklyReview,
  getMentorSignals,
  ingestMentorSignals,
  type MonthlyReview,
  type WeeklyReview,
} from "@/lib/raman-mentor";
import { PageCanvas, PageHero } from "@/components/canvas";

export const Route = createFileRoute("/_authenticated/raman/mentor-review")({
  head: () => ({
    meta: [
      { title: "Raman Mentor Review — Anusandhan" },
      {
        name: "description",
        content: "Weekly and monthly AI mentor reviews of your preparation.",
      },
    ],
  }),
  component: MentorReviewPage,
});

function pct(n: number): string {
  return `${Math.round(Math.max(0, Math.min(1, n)) * 100)}%`;
}

function trendBadge(t: WeeklyReview["improvement_trend"]) {
  const variant = t === "up" ? "default" : t === "down" ? "destructive" : "secondary";
  return <Badge variant={variant}>{t}</Badge>;
}

function MentorReviewPage() {
  const { weekly, monthly } = useMemo(() => {
    ingestMentorSignals({ user_id: "me", signals: {} });
    const snap = getMentorSignals("me");
    const w: WeeklyReview = buildWeeklyReview({
      user_id: "me",
      snapshots: [snap],
    });
    const m: MonthlyReview = buildMonthlyReview({
      user_id: "me",
      weeks: [w, w, w, w],
    });
    return { weekly: w, monthly: m };
  }, []);

  const [tab, setTab] = useState<"weekly" | "monthly">("weekly");

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Mentor Review</h1>
        <p className="text-sm text-muted-foreground">
          Evidence-backed weekly and monthly summaries.
        </p>
      </header>

      <Tabs value={tab} onValueChange={(v) => setTab(v as "weekly" | "monthly")}>
        <TabsList>
          <TabsTrigger value="weekly">Weekly</TabsTrigger>
          <TabsTrigger value="monthly">Monthly</TabsTrigger>
        </TabsList>

        <TabsContent value="weekly" className="mt-4">
          <WeeklyView review={weekly} />
        </TabsContent>
        <TabsContent value="monthly" className="mt-4">
          <MonthlyView review={monthly} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function WeeklyView({ review }: { review: WeeklyReview }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Study output</CardTitle>
          <CardDescription>
            {review.window.days} days • trend {trendBadge(review.improvement_trend)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div>Study hours: <strong>{review.study_hours}</strong></div>
          <div>Consistency: {pct(review.consistency)}</div>
          <div>Chapters completed: {review.chapters_completed}</div>
          <div>Revision sessions: {review.revision_sessions}</div>
          <div>Flashcards reviewed: {review.flashcards_mastered}</div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Performance</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Metric label="Practice accuracy" value={review.practice_accuracy} />
          <Metric label="Mock average"      value={review.mock_avg_score} />
          <Metric label="Focus score"       value={review.focus_score} />
        </CardContent>
      </Card>

      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle>Recommendations</CardTitle>
        </CardHeader>
        <CardContent>
          {review.recommendations.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing to change — hold cadence.</p>
          ) : (
            <ul className="list-disc pl-5 text-sm">
              {review.recommendations.map((r) => <li key={r}>{r}</li>)}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Strengths</CardTitle></CardHeader>
        <CardContent>
          <BadgeList items={review.strengths} variant="secondary" empty="Not enough data." />
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Weaknesses</CardTitle></CardHeader>
        <CardContent>
          <BadgeList items={review.weaknesses} variant="destructive" empty="No weaknesses flagged." />
        </CardContent>
      </Card>
    </div>
  );
}

function MonthlyView({ review }: { review: MonthlyReview }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Month at a glance</CardTitle>
          <CardDescription>
            {review.window.weeks} weeks • productivity {trendBadge(review.productivity_trend)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div>Study hours: <strong>{review.study_hours}</strong></div>
          <div>Chapters completed: {review.chapters_completed}</div>
          <div>Revision sessions: {review.revision_sessions}</div>
          <div>Goal achievement: {pct(review.goal_achievement)}</div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Projected readiness</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Metric label="Avg practice accuracy" value={review.avg_practice_accuracy} />
          <Metric label="Avg mock score"        value={review.avg_mock_score} />
          <Metric label="Avg consistency"       value={review.avg_consistency} />
          <Metric label="Projected readiness"   value={review.projected_readiness} />
        </CardContent>
      </Card>
      <Card className="md:col-span-2">
        <CardHeader><CardTitle>Recommendations</CardTitle></CardHeader>
        <CardContent>
          {review.recommendations.length === 0 ? (
            <p className="text-sm text-muted-foreground">Continue the current plan.</p>
          ) : (
            <ul className="list-disc pl-5 text-sm">
              {review.recommendations.map((r) => <li key={r}>{r}</li>)}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span>{pct(value)}</span>
      </div>
      <Progress value={value * 100} />
    </div>
  );
}

function BadgeList({
  items, variant, empty,
}: { items: string[]; variant: "secondary" | "destructive"; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((i) => (
        <li key={i}><Badge variant={variant}>{i}</Badge></li>
      ))}
    </ul>
  );
}
