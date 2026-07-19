import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { Sparkles, TrendingDown, ArrowRight, Lightbulb } from "lucide-react";
import type { LearningHubData } from "@/lib/learning-engine.functions";

/**
 * Derives Raman-style insights from raw hub data.
 * These are grounded observations, not generic marketing.
 */
export function deriveInsights(data: LearningHubData): Array<{
  kind: "warning" | "opportunity" | "win";
  title: string;
  body: string;
  cta?: { label: string; to: string };
}> {
  const o = data.overview;
  const insights: ReturnType<typeof deriveInsights> = [];

  if (data.confidence.hc_wrong >= 3) {
    insights.push({
      kind: "warning",
      title: `${data.confidence.hc_wrong} overconfident mistakes`,
      body: "You were sure of your answer but got it wrong. Revisit these to close the gap between belief and understanding.",
      cta: { label: "Review overconfident mistakes", to: "/mistake-book" },
    });
  }

  if (data.weak_topics[0]) {
    const w = data.weak_topics[0];
    insights.push({
      kind: "opportunity",
      title: `${w.topic ?? w.subject ?? "A topic"} needs attention`,
      body: `You've made ${w.mistakes} mistake${w.mistakes === 1 ? "" : "s"} here. A focused 20-minute revision session could move the needle fast.`,
      cta: { label: "Start revision", to: "/ai/revision-studio" },
    });
  }

  if (o.streak_days >= 7) {
    insights.push({
      kind: "win",
      title: `${o.streak_days}-day streak`,
      body: "Consistency compounds. Students who cross 14 days score meaningfully higher on mocks.",
    });
  }

  if (o.questions_attempted > 0 && o.correct / o.questions_attempted > 0.7) {
    insights.push({
      kind: "win",
      title: `${Math.round((o.correct / o.questions_attempted) * 100)}% accuracy`,
      body: "Your accuracy is strong. Push into harder question sets to keep growth accelerating.",
      cta: { label: "Take a harder mock", to: "/ai/mock-tests" },
    });
  }

  if (o.total_events > 0 && insights.length === 0) {
    insights.push({
      kind: "opportunity",
      title: "Keep building your memory",
      body: "Raman is watching every question, note, and mock. The more you learn, the sharper the recommendations get.",
    });
  }

  return insights.slice(0, 4);
}

export function RamanInsights({ data }: { data: LearningHubData }) {
  const insights = deriveInsights(data);
  if (insights.length === 0) return null;

  return (
    <Card className="border-border/60 bg-gradient-to-br from-primary/[0.04] to-transparent">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-primary" /> Raman noticed
        </CardTitle>
      </CardHeader>
      <CardContent className="grid sm:grid-cols-2 gap-3">
        {insights.map((it, i) => (
          <div
            key={i}
            className="rounded-xl border border-border/60 bg-card/60 p-4 hover:border-primary/40 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  it.kind === "warning"
                    ? "destructive"
                    : it.kind === "win"
                      ? "secondary"
                      : "outline"
                }
                className="text-[10px] uppercase tracking-wide"
              >
                {it.kind === "warning"
                  ? "Attention"
                  : it.kind === "win"
                    ? "Win"
                    : "Opportunity"}
              </Badge>
              {it.kind === "warning" && (
                <TrendingDown className="h-3.5 w-3.5 text-destructive" />
              )}
              {it.kind === "opportunity" && (
                <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
              )}
            </div>
            <div className="mt-2 text-sm font-semibold">{it.title}</div>
            <p className="text-sm text-muted-foreground mt-1">{it.body}</p>
            {it.cta && (
              <Link to={it.cta.to} className="inline-block mt-3">
                <Button size="sm" variant="ghost" className="h-8 px-2 gap-1 text-primary">
                  {it.cta.label} <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
