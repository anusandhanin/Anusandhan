import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import {
  readSession,
  readTimeline,
  type StudySession,
  type TimelineEntry,
} from "./study-session-bar";
import {
  STUDY_FEATURES,
  getStudyFeature,
  readStudyFeatureActivity,
  type StudyFeatureConfig,
} from "./study-feature-workspace";

type Suggestion = {
  feature: StudyFeatureConfig;
  headline: string;
  reason: string;
  cta: string;
};

function pickSuggestion(session: StudySession | null, timeline: TimelineEntry[]): Suggestion | null {
  if (session) {
    const slug = session.steps[session.currentIndex];
    const feature = getStudyFeature(slug);
    if (feature) {
      return {
        feature,
        headline: `Resume ${session.label}`,
        reason: `Step ${session.currentIndex + 1} of ${session.steps.length} · continue with ${feature.shortLabel}.`,
        cta: `Continue ${feature.shortLabel}`,
      };
    }
  }
  const last = timeline[0];
  if (last) {
    const feature = getStudyFeature(last.slug);
    if (feature) {
      return {
        feature,
        headline: `Pick up where you left off`,
        reason: `You were last active in ${feature.shortLabel} — jump right back in.`,
        cta: `Open ${feature.shortLabel}`,
      };
    }
  }
  const activity = readStudyFeatureActivity();
  const mostVisited = STUDY_FEATURES
    .map((entry) => ({ entry, visits: activity[entry.slug]?.visits ?? 0, pinned: !!activity[entry.slug]?.pinned }))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.visits - a.visits)[0];
  if (mostVisited && (mostVisited.visits > 0 || mostVisited.pinned)) {
    return {
      feature: mostVisited.entry,
      headline: `Continue with ${mostVisited.entry.shortLabel}`,
      reason: mostVisited.pinned
        ? `Pinned workspace — quick access to ${mostVisited.entry.shortLabel}.`
        : `Your most-used workspace this week.`,
      cta: `Open ${mostVisited.entry.shortLabel}`,
    };
  }
  return null;
}

export function ContinueLearningCard() {
  const [state, setState] = useState<{ session: StudySession | null; timeline: TimelineEntry[] }>(() => ({
    session: null,
    timeline: [],
  }));

  useEffect(() => {
    const sync = () => setState({ session: readSession(), timeline: readTimeline() });
    sync();
    window.addEventListener("anusandhan:study-session", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("anusandhan:study-session", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const suggestion = useMemo(() => pickSuggestion(state.session, state.timeline), [state]);
  if (!suggestion) return null;

  const { feature, headline, reason, cta } = suggestion;
  const Icon = feature.icon;

  return (
    <section
      aria-label="Continue learning"
      className="rounded-[28px] bg-white/80 backdrop-blur-sm ring-1 ring-canvas-hairline shadow-[0_1px_2px_oklch(0_0_0/0.04)] p-6 sm:p-8"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-6 sm:flex sm:flex-wrap sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-canvas-bg-alt text-canvas-ink">
            <Icon className="size-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-canvas-ink/60">
              Continue learning
            </div>
            <h2 className="mt-1 truncate font-heading text-lg font-semibold text-canvas-ink sm:text-xl">
              {headline}
            </h2>
            <p className="mt-1 line-clamp-2 text-sm text-canvas-ink/70">{reason}</p>
          </div>
        </div>
        <Link
          to={"/classroom/features/$feature" as any}
          params={{ feature: feature.slug } as any}
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-canvas-ink px-5 text-sm font-semibold text-canvas-bg transition hover:bg-canvas-ink/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink/30"
        >
          {cta} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
