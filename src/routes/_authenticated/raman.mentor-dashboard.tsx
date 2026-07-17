import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  buildInterventions,
  getMentorDashboard,
  getMentorProfile,
  getMentorSignals,
  ingestMentorSignals,
  rankWeakTopics,
  type InterventionPlaybook,
  type MentorDashboard,
} from "@/lib/raman-mentor";
import { PageCanvas, PageHero } from "@/components/canvas";

export const Route = createFileRoute(
  "/_authenticated/raman/mentor-dashboard",
)({
  head: () => ({
    meta: [
      { title: "Raman Mentor Dashboard — Anusandhan" },
      {
        name: "description",
        content:
          "Your personal AI mentor's live view: today's mission, momentum, weak topics, and readiness.",
      },
    ],
  }),
  component: MentorDashboardPage,
});

function pct(n: number): string {
  return `${Math.round(Math.max(0, Math.min(1, n)) * 100)}%`;
}

function MentorDashboardPage() {
  // Slice M1 uses the in-memory mentor state; real signal wiring lands in M6.
  const { dashboard, interventions } = useMemo(() => {
    ingestMentorSignals({ user_id: "me", signals: {} });
    const dash: MentorDashboard = getMentorDashboard("me");
    const topics = rankWeakTopics({
      signals: getMentorSignals("me"),
      profile: getMentorProfile("me").learning,
    });
    const pbs: InterventionPlaybook[] = buildInterventions(topics, {
      user_id: "me",
      limit: 3,
    });
    return { dashboard: dash, interventions: pbs };
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Raman Mentor
          </h1>
          <p className="text-sm text-muted-foreground">
            Live coaching view — {new Date(dashboard.generated_at).toLocaleString()}
          </p>
        </div>
        <Badge variant="secondary" className="uppercase">
          {dashboard.today.momentum} momentum
        </Badge>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Today's focus</CardTitle>
            <CardDescription>
              Target {dashboard.today.target_minutes} min
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm">{dashboard.today.focus}</p>
            <p className="text-xs text-muted-foreground">
              {dashboard.motivation.message}
            </p>
            {dashboard.motivation.celebrate ? (
              <Badge>{dashboard.motivation.celebrate}</Badge>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Readiness</CardTitle>
            <CardDescription>
              {dashboard.progress.countdown_days != null
                ? `${dashboard.progress.countdown_days} days to exam`
                : "No exam date set"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                <span>Exam readiness</span>
                <span>{pct(dashboard.progress.readiness)}</span>
              </div>
              <Progress value={dashboard.progress.readiness * 100} />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                <span>Confidence</span>
                <span>{pct(dashboard.progress.confidence)}</span>
              </div>
              <Progress value={dashboard.progress.confidence * 100} />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                <span>Retention</span>
                <span>{pct(dashboard.progress.retention)}</span>
              </div>
              <Progress value={dashboard.progress.retention * 100} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Streak & milestone</CardTitle>
            <CardDescription>Next: {dashboard.next_milestone}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-3xl font-bold">
              {dashboard.progress.streak_days}
              <span className="ml-1 text-sm font-normal text-muted-foreground">
                days
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
              <div>Productivity: {pct(dashboard.productivity_score)}</div>
              <div>Balance: {pct(dashboard.balance_score)}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top priorities</CardTitle>
            <CardDescription>
              Ranked by current learning signals
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {dashboard.priorities.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No priorities yet — study a bit and I'll rank them.
              </p>
            ) : (
              dashboard.priorities.map((a, i) => (
                <div
                  key={`${a.kind}-${i}`}
                  className="rounded-md border p-3"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">{a.title}</p>
                    <Badge variant="outline">{a.estimated_minutes} min</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {a.rationale}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Weak concepts</CardTitle>
            <CardDescription>Priority targets for intervention</CardDescription>
          </CardHeader>
          <CardContent>
            {dashboard.weak_concepts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No weak concepts detected in the current window.
              </p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {dashboard.weak_concepts.map((c) => (
                  <li key={c}>
                    <Badge variant="destructive">{c}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Insights</CardTitle>
            <CardDescription>
              Evidence-backed observations
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {dashboard.insights.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Not enough signal yet to draw insights.
              </p>
            ) : (
              dashboard.insights.map((i, idx) => (
                <div key={idx} className="rounded-md border p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">{i.title}</p>
                    <Badge variant="secondary">{i.kind}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {i.detail}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Burnout indicator</CardTitle>
            <CardDescription>
              Level: {dashboard.burnout.level}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm">{dashboard.burnout.suggestion}</p>
            {dashboard.burnout.reasons.length > 0 ? (
              <ul className="list-disc pl-5 text-xs text-muted-foreground">
                {dashboard.burnout.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Weak-topic interventions</CardTitle>
          <CardDescription>
            Ranked playbooks with explainability
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {interventions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No weak topics detected yet.
            </p>
          ) : (
            interventions.map((pb) => (
              <div key={pb.concept_id} className="rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">{pb.concept_id}</p>
                  <Badge variant="outline">
                    score {pct(pb.score)}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  <strong>Why:</strong> {pb.explain.why} •{" "}
                  <strong>Evidence:</strong> {pb.explain.evidence.join(", ")}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  <strong>Expected:</strong> {pb.explain.expected_gain} •{" "}
                  <strong>If ignored:</strong> {pb.explain.if_ignored}
                </p>
                <ul className="mt-2 grid gap-1 md:grid-cols-2">
                  {pb.actions.slice(0, 6).map((a, i) => (
                    <li
                      key={`${pb.concept_id}-${a.kind}-${i}`}
                      className="flex items-center justify-between rounded border px-2 py-1 text-xs"
                    >
                      <span>
                        <Badge variant="secondary" className="mr-2">
                          {a.kind}
                        </Badge>
                        {a.title}
                      </span>
                      <span className="text-muted-foreground">
                        {a.estimated_minutes}m
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
