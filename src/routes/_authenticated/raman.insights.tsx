import { createFileRoute, Link } from "@tanstack/react-router";
import { TrendingUp, Target, AlertCircle } from "lucide-react";
import { useRamanContext } from "@/lib/raman-context";
import { PageCanvas, PageHero, Section, Surface, Eyebrow } from "@/components/canvas";

export const Route = createFileRoute("/_authenticated/raman/insights")({
  head: () => ({ meta: [{ title: "Raman Insights — Anusandhan" }] }),
  component: InsightsPage,
});

function InsightsPage() {
  const { si } = useRamanContext();
  const recs = si?.recommendations?.slice(0, 5) ?? [];
  const weak = si?.mastery?.weak?.slice(0, 5) ?? [];

  return (
    <PageCanvas>
      <PageHero
        eyebrow="Raman insights"
        title="What to focus on next"
        description="Personalized from your Learning Intelligence snapshot — quiet observations, not noise."
      />

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <Section eyebrow="Top recommendations">
          {recs.length === 0 ? (
            <Surface tone="tinted">
              <p className="text-sm text-canvas-ink/70">Practice a few questions and Raman will surface personalized suggestions here.</p>
            </Surface>
          ) : (
            <ul className="space-y-3">
              {recs.map((r) => (
                <li key={r.id} className="rounded-2xl bg-canvas-bg-alt/50 p-4">
                  <div className="text-sm font-semibold text-canvas-ink">{r.title}</div>
                  <div className="text-xs text-canvas-ink/60 mt-1">{r.reason}</div>
                  <Link to={r.cta.to as any} className="mt-2 inline-block text-xs font-medium text-canvas-ink hover:underline">
                    {r.cta.label} →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section eyebrow="Knowledge gaps">
          {weak.length === 0 ? (
            <Surface tone="tinted">
              <p className="text-sm text-canvas-ink/70">No weak topics detected yet.</p>
            </Surface>
          ) : (
            <ul className="space-y-2">
              {weak.map((t) => (
                <li key={t.concept_id} className="flex items-center justify-between rounded-xl bg-canvas-bg-alt/40 px-4 py-2.5 text-sm">
                  <span className="truncate text-canvas-ink">{t.title}</span>
                  <span className="ml-2 text-xs text-canvas-ink/50">{Math.round((t.mastery ?? 0) * 100)}%</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <Section className="mt-10">
        <Surface tone="tinted" className="flex items-center gap-4">
          <Target className="size-5 text-canvas-ink/60 shrink-0" />
          <div className="flex-1 min-w-0">
            <Eyebrow>Deeper analytics</Eyebrow>
            <p className="mt-1 text-sm text-canvas-ink">Full performance intelligence lives on its own canvas.</p>
          </div>
          <Link to="/performance" className="text-sm font-medium text-canvas-ink hover:underline shrink-0">Open →</Link>
        </Surface>
      </Section>

      {/* Silence unused imports if branches drop them */}
      <span className="sr-only"><TrendingUp /><AlertCircle /></span>
    </PageCanvas>
  );
}
