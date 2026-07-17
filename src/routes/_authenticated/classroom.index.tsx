// V9 Classroom — a quiet study desk.
// The page answers one question in under five seconds: "what should I
// study right now?" Everything else is either collapsed, dropped, or
// pushed further down the page. No dashboard chrome, no cards where
// spacing will do, no duplicate CTAs.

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

// Notebook typography — reserved for a few editorial moments only.
const SERIF: React.CSSProperties = {
  fontFamily:
    '"Instrument Serif", "Source Serif 4", ui-serif, Georgia, serif',
  fontWeight: 400,
  letterSpacing: "-0.01em",
};

// ── helpers ────────────────────────────────────────────────────────────────
function relativeDay(ts: number | undefined): string | null {
  if (!ts) return null;
  const days = Math.floor((Date.now() - ts) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  return weeks === 1 ? "a week ago" : `${weeks} weeks ago`;
}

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

  // The one question this page answers.
  const focus = useMemo(() => {
    if (last?.slug) {
      const step = session
        ? getStudyFeature(session.steps[session.currentIndex])
        : null;
      const remaining = session
        ? Math.max(1, session.steps.length - session.currentIndex) * 12
        : 20;
      return {
        reason: session
          ? "Picking up where you paused."
          : "Continue where you left off.",
        title: last.label,
        meta: `About ${remaining} minutes remaining`,
        to: "/classroom/$chapter" as const,
        params: { chapter: last.slug },
      };
    }
    const recent = timeline[0];
    if (recent) {
      const f = getStudyFeature(recent.slug);
      if (f) {
        return {
          reason: "Your last workspace is still open.",
          title: f.label,
          meta: "A few minutes to settle back in",
          to: "/classroom/features/$feature" as const,
          params: { feature: f.slug },
        };
      }
    }
    return null;
  }, [last, session, timeline]);

  // One-sentence weekly summary (expanded view holds the detail).
  const weeklySentence = useMemo(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 86_400_000;
    const week = timeline.filter((t) => (t.ts ?? 0) >= weekAgo);
    const sessions = week.length;
    const days = new Set(
      week.map((t) => new Date(t.ts ?? 0).toDateString()),
    ).size;
    if (sessions === 0) return null;
    return `This week you've completed ${sessions} learning session${sessions === 1 ? "" : "s"} across ${days} day${days === 1 ? "" : "s"}.`;
  }, [timeline]);

  return (
    <AppShell>
      <div className="-mx-4 sm:-mx-6 lg:-mx-8 -my-4 sm:-my-6 min-h-[calc(100dvh-4rem)] bg-canvas-bg text-canvas-ink">
        <div className="mx-auto w-full max-w-[720px] px-5 sm:px-8 pb-32 pt-12 sm:pt-20">
          {/* Hero — one question, one answer, one action. */}
          {focus ? (
            <header>
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-canvas-ink/45">
                Today's focus
              </div>
              <h1
                style={SERIF}
                className="mt-5 text-[44px] leading-[1.05] sm:text-[60px] text-canvas-ink"
              >
                {focus.title}
              </h1>
              <p className="mt-5 text-[15px] leading-relaxed text-canvas-ink/70">
                {focus.reason}
                <span className="block text-canvas-ink/45">{focus.meta}</span>
              </p>
              <div className="mt-8">
                <Link
                  to={focus.to as any}
                  params={focus.params as any}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-canvas-ink px-6 text-[14px] font-semibold text-canvas-bg transition hover:bg-canvas-ink/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink/30"
                >
                  Continue Learning
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </header>
          ) : (
            <header>
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-canvas-ink/45">
                {COPY.terms.classroom}
              </div>
              <h1
                style={SERIF}
                className="mt-5 text-[44px] leading-[1.05] sm:text-[60px] text-canvas-ink"
              >
                Open your notebook.
              </h1>
              <p className="mt-5 max-w-[52ch] text-[15px] leading-relaxed text-canvas-ink/70">
                Choose a chapter — the reading room, notebook and practice desk
                open with it.
              </p>
              <div className="mt-8">
                <Link
                  to="/exam-hub"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-canvas-ink px-6 text-[14px] font-semibold text-canvas-bg transition hover:bg-canvas-ink/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink/30"
                >
                  Choose a chapter
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </header>
          )}

          {/* Continue Learning — a quiet list. No cards, no metrics. */}
          {weakTopics.length > 0 && (
            <section aria-label="Continue Learning" className="mt-20">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-canvas-ink/55">
                  Continue Learning
                </h2>
                <Link
                  to="/exam-hub"
                  className="text-[13px] text-canvas-ink/55 underline-offset-4 hover:text-canvas-ink hover:underline"
                >
                  See all
                </Link>
              </div>
              <ul className="mt-4">
                {weakTopics.map((t, i) => {
                  const when = relativeDay((t as any).lastStudiedAt);
                  const hint = when
                    ? `Last opened ${when}`
                    : i === 0
                      ? "Worth another pass"
                      : "Return when you're ready";
                  return (
                    <li
                      key={t.key}
                      className={i > 0 ? "border-t border-canvas-ink/[0.07]" : ""}
                    >
                      <a
                        href={`/classroom/${encodeURIComponent(t.key)}`}
                        className="group -mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-4 transition-colors hover:bg-canvas-ink/[0.03]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[15px] text-canvas-ink">
                            {t.label}
                          </span>
                          <span className="mt-0.5 block text-[13px] text-canvas-ink/50">
                            {hint}
                          </span>
                        </span>
                        <ArrowRight
                          className="size-4 shrink-0 text-canvas-ink/30 transition-transform group-hover:translate-x-0.5 group-hover:text-canvas-ink/60"
                          aria-hidden
                        />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Empty state — only when there is truly nothing yet. */}
          {!hasActivity && !focus && (
            <div className="mt-16">
              <ClassroomEmptyJourney hasAnyActivity={false} />
            </div>
          )}

          {/* This week — a single sentence. Detail is a click away. */}
          {hasActivity && weeklySentence && (
            <details className="group mt-24 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-2 text-[14px] text-canvas-ink/70 transition-colors hover:text-canvas-ink">
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-canvas-ink/45">
                    This week
                  </span>
                  <span className="mt-1 block text-[15px] text-canvas-ink/75">
                    {weeklySentence}
                  </span>
                </span>
                <ChevronDown
                  className="size-4 shrink-0 text-canvas-ink/40 transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <div className="mt-8 grid gap-6 md:grid-cols-2">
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
