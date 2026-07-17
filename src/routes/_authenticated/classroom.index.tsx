// V8 Classroom — the study desk.
// A single, focused reading column (~760px) with a notebook feel:
// serif hero → today's one thing → a small revisit list → a folded
// weekly story. No nested cards, no analytics-first surfaces, no
// duplicate CTAs. All existing loaders and hooks preserved; supporting
// features (weekly story, reflection, empty journey) are progressively
// revealed instead of stacked.

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { loadTopicIndex } from "@/lib/study-hub";
import { useStudyHubs } from "@/lib/study-hubs";
import { getLastChapter } from "@/lib/classroom-context";
import { CelebrationOverlay } from "@/components/classroom/classroom-intelligence";
import {
  DailyReflection,
  WeeklyLearningStory,
  ClassroomEmptyJourney,
} from "@/components/classroom/daily-reflection";
import {
  readStudyFeatureActivity,
  getStudyFeature,
} from "@/components/classroom/study-feature-workspace";
import {
  readSession,
  readTimeline,
  type StudySession,
  type TimelineEntry,
} from "@/components/classroom/study-session-bar";
import { useRestoreScroll } from "@/hooks/use-restore-scroll";
import { COPY } from "@/lib/microcopy";

export const Route = createFileRoute("/_authenticated/classroom/")({
  head: () => ({
    meta: [
      { title: `${COPY.terms.classroom} — Anusandhan` },
      {
        name: "description",
        content:
          "Your study desk. One quiet page that tells you what to study next.",
      },
      { property: "og:title", content: `${COPY.terms.classroom} — Anusandhan` },
      {
        property: "og:description",
        content: "One quiet page that tells you what to study next.",
      },
    ],
  }),
  component: ClassroomDashboard,
});

// Notebook typography — scoped to this page only, no global font change.
const SERIF: React.CSSProperties = {
  fontFamily:
    '"Instrument Serif", "Source Serif 4", ui-serif, Georgia, serif',
  fontWeight: 400,
  letterSpacing: "-0.01em",
};

function ClassroomDashboard() {
  const { user } = useAuth();
  useRestoreScroll("classroom.dashboard", { target: "window" });
  const uid = user?.id ?? "";

  const hubs = useStudyHubs();
  const last = useMemo(() => getLastChapter(), [hubs]);

  const { data: subjects } = useQuery({
    queryKey: ["classroom-subject-index", uid],
    queryFn: () => loadTopicIndex(uid),
    enabled: !!uid,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const weakTopics = useMemo(() => {
    const groups = subjects ?? [];
    return groups
      .flatMap((g) => g.topics)
      .filter((t) => (t.mastery ?? t.avgAccuracy ?? 1) < 0.6)
      .sort(
        (a, b) =>
          (a.mastery ?? a.avgAccuracy ?? 0) - (b.mastery ?? b.avgAccuracy ?? 0),
      )
      .slice(0, 3);
  }, [subjects]);

  const name =
    (user?.user_metadata?.full_name as string | undefined) ??
    (user?.user_metadata?.name as string | undefined) ??
    null;
  const firstName = name?.split(" ")[0] ?? null;

  const [hasActivity, setHasActivity] = useState<boolean>(true);
  const [session, setSession] = useState<StudySession | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  useEffect(() => {
    const sync = () => {
      const map = readStudyFeatureActivity();
      setHasActivity(Object.values(map).some((a) => (a?.visits ?? 0) > 0));
      setSession(readSession());
      setTimeline(readTimeline());
    };
    sync();
    window.addEventListener("anusandhan:study-session", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("anusandhan:study-session", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  // A single "what should I do right now?" answer — merges Continue + Mission.
  const focus = useMemo(() => {
    if (last?.slug) {
      const step = session
        ? getStudyFeature(session.steps[session.currentIndex])
        : null;
      return {
        eyebrow: session ? "Resume session" : "Continue where you left off",
        title: last.label,
        meta: step
          ? `${step.shortLabel} · step ${session!.currentIndex + 1} of ${session!.steps.length}`
          : "About 20 min to finish this pass",
        cta: session
          ? `Continue ${step?.shortLabel ?? "session"}`
          : `Open ${last.label}`,
        to: "/classroom/$chapter" as const,
        params: { chapter: last.slug },
      };
    }
    const recent = timeline[0];
    if (recent) {
      const f = getStudyFeature(recent.slug);
      if (f) {
        return {
          eyebrow: "Pick up where you left off",
          title: f.label,
          meta: "Your last workspace is still open.",
          cta: `Open ${f.shortLabel}`,
          to: "/classroom/features/$feature" as const,
          params: { feature: f.slug },
        };
      }
    }
    return null;
  }, [last, session, timeline]);

  const greeting = firstName ? `Good to see you, ${firstName}.` : "Open your notebook.";
  const subtitle = focus
    ? "Here is the one thing worth doing right now."
    : "Choose a chapter — the reading room, notebook and practice desk opens with it.";

  return (
    <AppShell>
      <div className="-mx-4 sm:-mx-6 lg:-mx-8 -my-4 sm:-my-6 min-h-[calc(100dvh-4rem)] bg-canvas-bg text-canvas-ink">
        <div className="mx-auto w-full max-w-[760px] px-5 sm:px-8 pb-32 pt-10 sm:pt-16">
          {/* Hero — greeting + one thing to do */}
          <header className="pb-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-canvas-ink/50">
              Classroom
            </div>
            <h1
              style={SERIF}
              className="mt-4 text-[42px] leading-[1.05] sm:text-[56px] text-canvas-ink"
            >
              {greeting}
            </h1>
            <p className="mt-4 max-w-[52ch] text-[15px] leading-relaxed text-canvas-ink/70">
              {subtitle}
            </p>
          </header>

          {/* The one action — no card, just a strong prompt with a single button */}
          {focus ? (
            <section aria-label="Today's focus" className="mt-10">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-canvas-ink/50">
                {focus.eyebrow}
              </div>
              <h2
                style={SERIF}
                className="mt-3 text-[28px] leading-[1.15] sm:text-[34px] text-canvas-ink"
              >
                {focus.title}
              </h2>
              <p className="mt-2 text-[14px] text-canvas-ink/60">{focus.meta}</p>
              <div className="mt-6">
                <Link
                  to={focus.to as any}
                  params={focus.params as any}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-canvas-ink px-6 text-[14px] font-semibold text-canvas-bg transition hover:bg-canvas-ink/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink/30"
                >
                  {focus.cta}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </section>
          ) : (
            <section aria-label="Start" className="mt-10">
              <Link
                to="/exam-hub"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-canvas-ink px-6 text-[14px] font-semibold text-canvas-bg transition hover:bg-canvas-ink/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink/30"
              >
                Choose a chapter
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </section>
          )}

          {/* A hairline of quiet — separation by whitespace + a soft rule */}
          {(weakTopics.length > 0 || focus || hasActivity) && (
            <div
              className="mt-16 h-px w-full"
              style={{ background: "color-mix(in oklab, currentColor 8%, transparent)" }}
            />
          )}

          {/* Chapters to revisit — compact list, max 3, no cards */}
          {weakTopics.length > 0 && (
            <section aria-label="Chapters to revisit" className="mt-12">
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-canvas-ink/50">
                    Needs attention
                  </div>
                  <h2
                    style={SERIF}
                    className="mt-2 text-[24px] leading-tight sm:text-[28px]"
                  >
                    Chapters to revisit
                  </h2>
                </div>
                <Link
                  to="/exam-hub"
                  className="text-[13px] font-medium text-canvas-ink/60 underline-offset-4 hover:text-canvas-ink hover:underline"
                >
                  See all
                </Link>
              </div>
              <ul className="mt-5 divide-y divide-canvas-ink/10">
                {weakTopics.map((t) => {
                  const pct = Math.round(
                    ((t.mastery ?? t.avgAccuracy ?? 0) as number) * 100,
                  );
                  return (
                    <li key={t.key}>
                      <a
                        href={`/classroom/${encodeURIComponent(t.key)}`}
                        className="group flex items-center justify-between gap-4 py-4 -mx-2 px-2 rounded-lg transition-colors hover:bg-canvas-ink/[0.03]"
                      >
                        <span className="min-w-0 truncate text-[15px] text-canvas-ink">
                          {t.label}
                        </span>
                        <span className="flex shrink-0 items-center gap-3 text-[13px] text-canvas-ink/50">
                          {pct}% mastery
                          <ArrowRight
                            className="size-4 text-canvas-ink/40 transition-transform group-hover:translate-x-0.5"
                            aria-hidden
                          />
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Empty state — only when there is truly nothing yet */}
          {!hasActivity && !focus && (
            <div className="mt-12">
              <ClassroomEmptyJourney hasAnyActivity={false} />
            </div>
          )}

          {/* Progressive reveal — the weekly story is available, not
              demanded. Fold it away by default. */}
          {hasActivity && (
            <details className="group mt-16 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3 text-[13px] font-medium text-canvas-ink/60 transition-colors hover:text-canvas-ink">
                <span className="uppercase tracking-[0.14em] text-[11px] font-semibold text-canvas-ink/50">
                  This week
                </span>
                <span className="inline-flex items-center gap-1.5">
                  Your learning story
                  <ChevronDown
                    className="size-4 transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </span>
              </summary>
              <div className="mt-6 grid gap-6 md:grid-cols-2">
                <DailyReflection />
                <WeeklyLearningStory />
              </div>
            </details>
          )}
        </div>
      </div>
      <CelebrationOverlay />
    </AppShell>
  );
}
