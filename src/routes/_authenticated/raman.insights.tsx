import { createFileRoute, Link } from "@tanstack/react-router";
import { Lightbulb, TrendingUp, Target, AlertCircle } from "lucide-react";
import { useRamanContext } from "@/lib/raman-context";

export const Route = createFileRoute("/_authenticated/raman/insights")({
  head: () => ({ meta: [{ title: "Raman AI Insights — Anusandhan" }] }),
  component: InsightsPage,
});

function InsightsPage() {
  const { si } = useRamanContext();
  const recs = si?.recommendations?.slice(0, 5) ?? [];
  const weak = si?.mastery?.weak?.slice(0, 5) ?? [];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card p-5">
        <div className="flex items-center gap-2 mb-1">
          <Lightbulb className="size-4 text-amber-500" />
          <h2 className="text-lg font-semibold">AI Insights</h2>
        </div>
        <p className="text-sm text-muted-foreground">Personalized from your Learning Intelligence snapshot.</p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-2xl border border-border/60 bg-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="size-4 text-primary" />
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Top recommendations</h3>
          </div>
          {recs.length === 0 ? (
            <p className="text-sm text-muted-foreground">Practice a few questions and I'll surface personalized suggestions here.</p>
          ) : (
            <ul className="space-y-2">
              {recs.map((r) => (
                <li key={r.id} className="rounded-lg border border-border/60 p-3">
                  <div className="text-sm font-semibold">{r.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{r.reason}</div>
                  <Link to={r.cta.to as any} className="mt-1 inline-block text-xs text-primary hover:underline">{r.cta.label} →</Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-border/60 bg-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="size-4 text-rose-500" />
            <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Knowledge gaps</h3>
          </div>
          {weak.length === 0 ? (
            <p className="text-sm text-muted-foreground">No weak topics detected yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {weak.map((t) => (
                <li key={t.concept_id} className="flex items-center justify-between text-sm">
                  <span className="truncate">{t.title}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{Math.round((t.mastery ?? 0) * 100)}%</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card p-5 flex items-center gap-3">
        <Target className="size-4 text-primary" />
        <div className="flex-1">
          <div className="text-sm font-medium">Deeper analytics available in Performance Intelligence.</div>
        </div>
        <Link to="/performance" className="text-sm text-primary hover:underline">Open →</Link>
      </div>
    </div>
  );
}
