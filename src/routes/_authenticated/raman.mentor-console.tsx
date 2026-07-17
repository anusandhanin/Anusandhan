import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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
  getMentorProfile,
  getMentorSignals,
  runMentorCycle,
  type MentorCycleResult,
} from "@/lib/raman-mentor";
import { PageCanvas, PageHero } from "@/components/canvas";

export const Route = createFileRoute("/_authenticated/raman/mentor-console")({
  head: () => ({
    meta: [
      { title: "Raman Mentor Console — Anusandhan" },
      {
        name: "description",
        content:
          "Unified mentor console: readiness, weak topics, interventions, burnout, motivation, and today's calendar in one view.",
      },
    ],
  }),
  component: MentorConsolePage,
});

function pct(n: number): string {
  return `${Math.round(Math.max(0, Math.min(1, n)) * 100)}%`;
}

function fmtTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function MentorConsolePage() {
  const [cycle, setCycle] = useState<MentorCycleResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const profile = getMentorProfile("me");
        const signals = getMentorSignals("me");
        const result = await runMentorCycle({
          user_id: "me",
          signals,
          preferences: profile.preferences,
          coaching: profile.coaching,
          mission_args: {
            student: {
              id: "me",
              exam: signals.exam.exam ?? "General",
              weak_topics: profile.learning.weak_concepts,
              strong_topics: profile.learning.mastered_concepts,
            },
          },
          intervention_limit: 3,
        });
        if (!cancelled) setCycle(result);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (error) {
    return (
      <div className="p-6">
        <Card>
          <CardHeader>
            <CardTitle>Mentor cycle failed</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (!cycle) {
    return <div className="p-6 text-muted-foreground">Running mentor cycle…</div>;
  }

  const { readiness, weak_topics, interventions, burnout, motivation, calendar } = cycle;

  return (
    <div className="p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Raman Mentor Console</h1>
        <p className="text-sm text-muted-foreground">
          One-shot orchestration across every mentor subsystem.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Readiness</CardTitle>
            <CardDescription>
              Band: <Badge variant="secondary">{readiness.band}</Badge>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress value={readiness.score * 100} />
            <div className="text-sm text-muted-foreground">
              Score {pct(readiness.score)} · Marks {readiness.projected_marks} ·
              Percentile {readiness.projected_percentile} · Cutoff{" "}
              {pct(readiness.cutoff_probability)}
            </div>
            <div className="text-xs text-muted-foreground">
              Confidence {pct(readiness.confidence)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Burnout</CardTitle>
            <CardDescription>
              Level: <Badge variant={burnout.level === "none" ? "secondary" : "destructive"}>{burnout.level}</Badge>
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-1">
            <div>Score {pct(burnout.score)}</div>
            <div>{burnout.suggestion}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Motivation</CardTitle>
            <CardDescription>Tone: {motivation.tone}</CardDescription>
          </CardHeader>
          <CardContent className="text-sm space-y-1">
            <p>{motivation.message}</p>
            <p className="text-muted-foreground">{motivation.encouragement}</p>
            {motivation.celebrate && (
              <Badge variant="outline">🎉 {motivation.celebrate.label}</Badge>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top weak topics</CardTitle>
            <CardDescription>Ranked by mentor scoring</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {weak_topics.slice(0, 5).map((w) => (
              <div key={w.concept_id} className="text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{w.concept_id}</span>
                  <Badge variant="secondary">{pct(w.score)}</Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  {w.reasons.join(" · ") || "no highlighted reasons"}
                </div>
              </div>
            ))}
            {weak_topics.length === 0 && (
              <p className="text-sm text-muted-foreground">No weak topics detected.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Interventions</CardTitle>
            <CardDescription>Playbooks to run today</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {interventions.map((i) => (
              <div key={i.concept_id} className="text-sm">
                <div className="font-medium">{i.concept_id}</div>
                <div className="text-xs text-muted-foreground">{i.explain.why}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {i.actions.slice(0, 5).map((a) => (
                    <Badge key={a.kind} variant="outline">{a.kind}</Badge>
                  ))}
                </div>
              </div>
            ))}
            {interventions.length === 0 && (
              <p className="text-sm text-muted-foreground">No interventions queued.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Today's calendar</CardTitle>
          <CardDescription>
            {calendar.blocks.length} blocks · {calendar.scheduled_minutes}/{calendar.target_minutes} min
            · utilization {pct(calendar.utilization)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {calendar.blocks.map((b) => (
            <div key={b.id} className="flex items-center justify-between text-sm border rounded-md px-3 py-2">
              <div className="flex items-center gap-2">
                <Badge variant="outline">{b.kind}</Badge>
                <span className="font-medium">{b.title}</span>
              </div>
              <div className="text-xs text-muted-foreground">
                {fmtTime(b.start)} – {fmtTime(b.end)} · {b.duration_min}m
              </div>
            </div>
          ))}
          {calendar.warnings.length > 0 && (
            <ul className="mt-2 text-xs text-amber-600 list-disc pl-5">
              {calendar.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
