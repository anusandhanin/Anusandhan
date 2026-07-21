import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, Sparkles, TrendingUp } from "lucide-react";
import {
  STUDY_FEATURES,
  readStudyFeatureActivity,
  type StudyFeatureActivityMap,
  type StudyFeatureSlug,
} from "./study-feature-workspace";

/**
 * Classroom V4 — Daily Reflection & Weekly Learning Story.
 *
 * Additive, presentation-only cards derived from the existing local
 * study-feature activity store. No new APIs, no analytics changes.
 * Renders as a compact end-of-day summary and a short weekly narrative;
 * each hides itself gracefully when there is no data yet.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

type Bucket = { slug: StudyFeatureSlug; visits: number };

function bucketize(activity: StudyFeatureActivityMap, sinceMs: number): {
  totalVisits: number;
  perFeature: Bucket[];
} {
  const now = Date.now();
  const perFeature: Bucket[] = [];
  let totalVisits = 0;
  for (const f of STUDY_FEATURES) {
    const a = activity[f.slug];
    if (!a?.lastOpenedAt || now - a.lastOpenedAt > sinceMs) continue;
    const visits = a.visits ?? 1;
    perFeature.push({ slug: f.slug, visits });
    totalVisits += visits;
  }
  perFeature.sort((x, y) => y.visits - x.visits);
  return { totalVisits, perFeature };
}

function label(slug: StudyFeatureSlug): string {
  return STUDY_FEATURES.find((f) => f.slug === slug)?.shortLabel ?? slug;
}

export function DailyReflection() {
  const [activity, setActivity] = useState<StudyFeatureActivityMap>({});
  useEffect(() => setActivity(readStudyFeatureActivity()), []);

  const { totalVisits, perFeature } = useMemo(() => bucketize(activity, DAY_MS), [activity]);
  const top = perFeature[0];

  if (totalVisits < 2 || !top) return null;

  const suggestionFeature = STUDY_FEATURES.find((f) => f.slug === (perFeature[1]?.slug ?? top.slug));

  return (
    <section
      aria-labelledby="daily-reflection-heading"
      className="rounded-[24px] bg-canvas-bg-alt/60 p-5 sm:p-6"
    >
      <header className="flex items-center gap-2">
        <Sparkles className="size-4 text-canvas-ink/60" aria-hidden />
        <div>
          <h2
            id="daily-reflection-heading"
            className="font-heading text-base font-semibold text-canvas-ink"
          >
            Today's reflection
          </h2>
          <p className="text-xs text-canvas-ink/60">
            A gentle recap of the workspaces you visited today.
          </p>
        </div>
      </header>

      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {perFeature.slice(0, 4).map((b) => (
          <li
            key={b.slug}
            className="flex items-center gap-2 rounded-2xl bg-canvas-bg px-3 py-2 text-sm text-canvas-ink"
          >
            <CheckCircle2 className="size-4 text-canvas-ink/50" aria-hidden />
            <span className="font-medium">{label(b.slug)}</span>
            <span className="ml-auto text-xs text-canvas-ink/50">
              {b.visits} {b.visits === 1 ? "visit" : "visits"}
            </span>
          </li>
        ))}
      </ul>

      {suggestionFeature && (
        <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-canvas-bg px-4 py-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-canvas-ink/60">
              Tomorrow, try
            </p>
            <p className="truncate text-sm font-medium text-canvas-ink">
              Continue with {suggestionFeature.shortLabel}
            </p>
          </div>
          <Link
            to="/classroom/features/$feature"
            params={{ feature: suggestionFeature.slug }}
            className="inline-flex h-9 items-center gap-1 rounded-full bg-canvas-ink px-3 text-xs font-semibold text-canvas-bg hover:bg-canvas-ink/90 transition"
          >
            Open <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      )}
    </section>
  );
}

export function WeeklyLearningStory() {
  const [activity, setActivity] = useState<StudyFeatureActivityMap>({});
  useEffect(() => setActivity(readStudyFeatureActivity()), []);

  const week = useMemo(() => bucketize(activity, WEEK_MS), [activity]);
  if (week.totalVisits < 5) return null;

  const focus = week.perFeature[0];
  const next = week.perFeature[1] ?? focus;
  const distinct = week.perFeature.length;

  const narrative =
    `This week you focused mostly on ${label(focus.slug)} — ${focus.visits} sessions across ${distinct} workspace${distinct === 1 ? "" : "s"}. ` +
    `Momentum is building; next week, spend a little more time on ${label(next.slug)} to round out your coverage.`;

  return (
    <section
      aria-labelledby="weekly-story-heading"
      className="rounded-[24px] bg-canvas-bg-alt/60 p-5 sm:p-6"
    >
      <header className="flex items-center gap-2">
        <TrendingUp className="size-4 text-canvas-ink/60" aria-hidden />
        <div>
          <h2
            id="weekly-story-heading"
            className="font-heading text-base font-semibold text-canvas-ink"
          >
            Your weekly learning story
          </h2>
          <p className="text-xs text-canvas-ink/60">A short narrative from your last 7 days.</p>
        </div>
      </header>
      <p className="mt-3 text-sm leading-relaxed text-canvas-ink/85">{narrative}</p>
    </section>
  );
}

/** Empty state shown when the learner has almost no data yet. */
export function ClassroomEmptyJourney({ hasAnyActivity }: { hasAnyActivity: boolean }) {
  if (hasAnyActivity) return null;
  return (
    <section className="rounded-[24px] bg-canvas-bg-alt/60 p-6 sm:p-8 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-canvas-ink/60">
        Welcome to your Classroom
      </p>
      <h2 className="mt-1 font-heading text-xl font-semibold text-canvas-ink">
        Let's build your learning workspace together
      </h2>
      <p className="mt-1 text-sm text-canvas-ink/70">
        Pick a first step — every action starts a personal learning journey.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Link
          to="/notes/workspace"
          className="inline-flex h-9 items-center gap-1 rounded-full bg-canvas-ink px-4 text-xs font-semibold text-canvas-bg hover:bg-canvas-ink/90 transition"
        >
          Generate notes
        </Link>
        <Link
          to="/ai/quiz-generator"
          className="inline-flex h-9 items-center gap-1 rounded-full px-4 text-xs font-medium text-canvas-ink hover:bg-canvas-bg-alt/70 transition"
        >
          Take a quiz
        </Link>
        <Link
          to="/ai/smart-flashcards"
          className="inline-flex h-9 items-center gap-1 rounded-full px-4 text-xs font-medium text-canvas-ink hover:bg-canvas-bg-alt/70 transition"
        >
          Create flashcards
        </Link>
        <Link
          to="/raman"
          className="inline-flex h-9 items-center gap-1 rounded-full px-4 text-xs font-medium text-canvas-ink hover:bg-canvas-bg-alt/70 transition"
        >
          Ask Raman
        </Link>
      </div>
    </section>
  );
}
