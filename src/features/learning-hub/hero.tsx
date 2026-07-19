import { Link } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowRight, Flame, Sparkles } from "lucide-react";
import type { LearningHubData } from "@/lib/learning-engine.functions";

export function LearningHero({
  name,
  data,
}: {
  name: string;
  data: LearningHubData;
}) {
  const o = data.overview;
  const accuracy = o.questions_attempted
    ? Math.round((o.correct / o.questions_attempted) * 100)
    : 0;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-primary/[0.06] via-background to-background p-6 sm:p-10">
      <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-8 items-end">
        <div>
          <div className="text-xs font-medium text-primary uppercase tracking-wider">
            Learning Hub
          </div>
          <h1 className="mt-2 text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-tight">
            Welcome back, {name} <span className="inline-block">👋</span>
          </h1>
          <p className="mt-3 text-base sm:text-lg text-muted-foreground max-w-xl">
            Everything you've learned, created, revised and mastered lives here.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <Link to="/classroom">
              <Button size="lg" className="gap-2 h-11">
                Continue learning <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/ask-raman">
              <Button size="lg" variant="outline" className="gap-2 h-11">
                <Sparkles className="h-4 w-4" /> Ask Raman
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <HeroStat
            label="Current streak"
            value={`${o.streak_days}d`}
            icon={<Flame className="h-4 w-4 text-orange-500" />}
            accent="border-orange-500/30"
          />
          <HeroStat
            label="Accuracy"
            value={o.questions_attempted ? `${accuracy}%` : "—"}
            accent="border-emerald-500/30"
          />
          <HeroStat
            label="Questions solved"
            value={o.questions_attempted.toLocaleString()}
            accent="border-primary/30"
          />
          <HeroStat
            label="Total events"
            value={o.total_events.toLocaleString()}
            accent="border-purple-500/30"
          />
        </div>
      </div>
    </div>
  );
}

function HeroStat({
  label,
  value,
  icon,
  accent = "border-border/60",
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
  accent?: string;
}) {
  return (
    <Card className={`bg-card/80 backdrop-blur ${accent}`}>
      <CardContent className="p-4">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {icon} {label}
        </div>
        <div className="text-2xl font-semibold tabular-nums mt-1">{value}</div>
      </CardContent>
    </Card>
  );
}

export function ContinueLearningCard({ data }: { data: LearningHubData }) {
  // Derive from the most recent event with a subject/topic.
  const last = data.recent.find((e) => e.subject || e.topic);
  if (!last) {
    return (
      <Card className="border-dashed">
        <CardContent className="p-6 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium">Pick a starting point</div>
            <div className="text-sm text-muted-foreground">
              Once you begin a chapter or take a mock, we'll surface it here so you can pick up in one click.
            </div>
          </div>
          <Link to="/classroom">
            <Button className="gap-2">
              Browse classroom <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }
  const relSec = Math.floor(
    (Date.now() - new Date(last.occurred_at).getTime()) / 1000,
  );
  const opened =
    relSec < 60
      ? "moments ago"
      : relSec < 3600
        ? `${Math.floor(relSec / 60)}m ago`
        : relSec < 86400
          ? `${Math.floor(relSec / 3600)}h ago`
          : `${Math.floor(relSec / 86400)}d ago`;

  return (
    <Card className="border-border/60 bg-gradient-to-br from-primary/[0.05] to-transparent">
      <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center gap-6">
        <div className="flex-1 min-w-0">
          <div className="text-xs text-primary font-medium uppercase tracking-wide">
            Continue learning
          </div>
          <div className="mt-1 text-xl font-semibold truncate">
            {last.topic ?? last.subject ?? "Recent session"}
          </div>
          <div className="text-sm text-muted-foreground truncate">
            {[last.subject, last.source].filter(Boolean).join(" · ")} · opened{" "}
            {opened}
          </div>
          {last.mock_name && (
            <div className="text-xs text-muted-foreground mt-1 truncate">
              {last.mock_name}
            </div>
          )}
        </div>
        <Link to="/classroom">
          <Button size="lg" className="gap-2 h-11 whitespace-nowrap">
            Resume <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
