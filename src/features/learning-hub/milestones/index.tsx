/**
 * Milestone insights — derived narratives for the Learning Hub.
 *
 * Most Improved Subject · Fastest Growing Topic · Longest Streak ·
 * Biggest Breakthrough · Learning Milestones.
 *
 * Pure derivation from LearningHubData — no schema changes.
 */
import { useMemo } from "react";
import {
  TrendingUp,
  Flame,
  Zap,
  Trophy,
  Sparkles,
  Award,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { LearningHubData } from "@/lib/learning-engine.functions";

interface MilestoneCard {
  id: string;
  label: string;
  value: string;
  detail: string;
  icon: typeof TrendingUp;
  tone: string;
}

function computeMilestones(data: LearningHubData): MilestoneCard[] {
  const cards: MilestoneCard[] = [];
  const events = data.recent;
  const now = Date.now();
  const WEEK = 7 * 86_400_000;

  // Split into recent-week vs prior-week per subject
  type Bucket = { correct: number; wrong: number; total: number };
  const recentBySubj = new Map<string, Bucket>();
  const priorBySubj = new Map<string, Bucket>();
  const recentByTopic = new Map<string, number>();

  for (const e of events) {
    const t = new Date(e.occurred_at).getTime();
    const age = now - t;
    const target =
      age <= WEEK ? recentBySubj : age <= 2 * WEEK ? priorBySubj : null;
    if (!target) continue;
    const key = e.subject ?? "General";
    const b = target.get(key) ?? { correct: 0, wrong: 0, total: 0 };
    if (e.outcome === "CORRECT") b.correct++;
    if (e.outcome === "WRONG") b.wrong++;
    if (e.outcome === "CORRECT" || e.outcome === "WRONG") b.total++;
    target.set(key, b);
    if (age <= WEEK && e.topic) {
      recentByTopic.set(e.topic, (recentByTopic.get(e.topic) ?? 0) + 1);
    }
  }

  // 1. Most Improved Subject — accuracy delta
  let best: { subject: string; delta: number; now: number } | null = null;
  for (const [subj, r] of recentBySubj) {
    if (r.total < 3) continue;
    const p = priorBySubj.get(subj);
    const rAcc = r.correct / r.total;
    const pAcc = p && p.total >= 3 ? p.correct / p.total : rAcc;
    const delta = Math.round((rAcc - pAcc) * 100);
    if (delta > 0 && (!best || delta > best.delta)) {
      best = { subject: subj, delta, now: Math.round(rAcc * 100) };
    }
  }
  if (best) {
    cards.push({
      id: "improved",
      label: "Most improved subject",
      value: best.subject,
      detail: `+${best.delta} pts accuracy this week · now ${best.now}%.`,
      icon: TrendingUp,
      tone: "text-emerald-500 bg-emerald-500/10",
    });
  }

  // 2. Fastest growing topic — highest activity in last 7 days
  const topTopic = [...recentByTopic.entries()].sort(
    (a, b) => b[1] - a[1],
  )[0];
  if (topTopic && topTopic[1] >= 3) {
    cards.push({
      id: "fastest",
      label: "Fastest growing topic",
      value: topTopic[0],
      detail: `${topTopic[1]} interactions this week — you keep coming back.`,
      icon: Zap,
      tone: "text-blue-500 bg-blue-500/10",
    });
  }

  // 3. Longest streak
  if (data.overview.streak_days > 0) {
    cards.push({
      id: "streak",
      label: "Longest active streak",
      value: `${data.overview.streak_days} day${data.overview.streak_days === 1 ? "" : "s"}`,
      detail:
        data.overview.streak_days >= 7
          ? "One full week — habit territory."
          : "Show up tomorrow to keep it alive.",
      icon: Flame,
      tone: "text-orange-500 bg-orange-500/10",
    });
  }

  // 4. Biggest breakthrough — first correct on a previously-wrong topic
  const wrongTopics = new Set<string>();
  let breakthrough: { topic: string; when: string } | null = null;
  const chronological = [...events].sort(
    (a, b) => +new Date(a.occurred_at) - +new Date(b.occurred_at),
  );
  for (const e of chronological) {
    if (!e.topic) continue;
    if (e.outcome === "WRONG") wrongTopics.add(e.topic);
    else if (e.outcome === "CORRECT" && wrongTopics.has(e.topic)) {
      breakthrough = { topic: e.topic, when: e.occurred_at };
      wrongTopics.delete(e.topic);
    }
  }
  if (breakthrough) {
    cards.push({
      id: "breakthrough",
      label: "Biggest breakthrough",
      value: breakthrough.topic,
      detail: `Missed it before — solved it on ${new Date(breakthrough.when).toLocaleDateString(undefined, { day: "numeric", month: "short" })}.`,
      icon: Sparkles,
      tone: "text-purple-500 bg-purple-500/10",
    });
  }

  // 5. Learning milestone (event count thresholds)
  const total = data.overview.total_events;
  const tiers: [number, string][] = [
    [1000, "1,000 learning events — power user"],
    [500, "500 learning events — serious grind"],
    [250, "250 learning events — consistency compounding"],
    [100, "100 learning events — habit formed"],
    [50, "50 learning events — momentum unlocked"],
    [10, "First 10 events — foundation laid"],
  ];
  const hit = tiers.find(([n]) => total >= n);
  if (hit) {
    cards.push({
      id: "milestone",
      label: "Milestone unlocked",
      value: hit[1],
      detail: `${total.toLocaleString()} total events recorded across Anusandhan.`,
      icon: Trophy,
      tone: "text-amber-500 bg-amber-500/10",
    });
  }

  return cards;
}

export function MilestoneInsightsSection({
  data,
}: {
  data: LearningHubData;
}) {
  const cards = useMemo(() => computeMilestones(data), [data]);
  if (!cards.length) return null;

  return (
    <section aria-labelledby="ms-title" className="space-y-3">
      <div>
        <h2
          id="ms-title"
          className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2"
        >
          <Award className="h-5 w-5 text-primary" aria-hidden="true" />
          Milestones & momentum
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          What you actually moved this week — no vanity metrics.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Card
              key={c.id}
              className="border-border/60 hover:shadow-sm transition-shadow"
            >
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${c.tone}`}
                  >
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                    {c.label}
                  </span>
                </div>
                <div className="text-lg font-semibold leading-tight line-clamp-2">
                  {c.value}
                </div>
                <div className="text-xs text-muted-foreground leading-relaxed">
                  {c.detail}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
