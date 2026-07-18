// V9 Classroom — a quiet study desk.
// The page answers one question in under five seconds: "what should I
// study right now?" Everything else is either collapsed, dropped, or
// pushed further down the page. No dashboard chrome, no cards where
// spacing will do, no duplicate CTAs.

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronDown, Camera, Upload, MessageCircleQuestion } from "lucide-react";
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
        <div className="mx-auto w-full max-w-[760px] px-5 sm:px-8 pb-24 pt-14 sm:pt-24">
          {/* Hero — one question, one answer, one action. */}
          {focus ? (
            <header>
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-canvas-ink/45">
                Today's Focus
              </div>
              <h1
                style={SERIF}
                className="mt-6 text-[46px] leading-[1.03] sm:text-[64px] text-canvas-ink text-balance"
              >
                {focus.title}
              </h1>
              <p className="mt-6 text-[16px] leading-[1.6] text-canvas-ink/70">
                {focus.reason}
              </p>
              <p className="mt-2 text-[14px] text-canvas-ink/45">
                {focus.meta}
              </p>
              <div className="mt-10">
                <Link
                  to={focus.to as any}
                  params={focus.params as any}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-canvas-ink px-7 text-[15px] font-semibold text-canvas-bg transition-colors duration-200 hover:bg-canvas-ink/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink/30 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas-bg"
                >
                  Continue Studying
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </header>
          ) : (
            <header>
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-canvas-ink/45">
                {COPY.terms.classroom}
              </div>
              <h1
                style={SERIF}
                className="mt-6 text-[46px] leading-[1.03] sm:text-[64px] text-canvas-ink text-balance"
              >
                Open your notebook.
              </h1>
              <p className="mt-6 max-w-[52ch] text-[16px] leading-[1.6] text-canvas-ink/70">
                Choose a chapter to begin. Your reading room, notebook, and
                practice desk will open with it.
              </p>
              <div className="mt-10">
                <Link
                  to="/exam-hub"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-canvas-ink px-7 text-[15px] font-semibold text-canvas-bg transition-colors duration-200 hover:bg-canvas-ink/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink/30 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas-bg"
                >
                  Choose a chapter
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </header>
          )}

          {/* Worth revisiting — quiet handwritten notes, no cards, no metrics. */}
          {weakTopics.length > 0 && (
            <section aria-label="Worth revisiting" className="mt-24">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-canvas-ink/45">
                Worth revisiting
              </h2>
              <ul className="mt-6">
                {weakTopics.map((t, i) => {
                  const when = relativeDay((t as any).lastStudiedAt);
                  const hint = when
                    ? `Last opened ${when}`
                    : i === 0
                      ? "Worth another pass"
                      : "Return when you're ready";
                  return (
                    <li key={t.key}>
                      <a
                        href={`/classroom/${encodeURIComponent(t.key)}`}
                        className="group -mx-2 block rounded-lg px-2 py-4 transition-colors duration-150 hover:bg-canvas-ink/[0.03] focus:outline-none focus-visible:bg-canvas-ink/[0.04]"
                      >
                        <span className="block text-[16px] text-canvas-ink group-hover:text-canvas-ink">
                          {t.label}
                        </span>
                        <span className="mt-1 block text-[13px] text-canvas-ink/50">
                          {hint}
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Need help? — Ask Raman entry inside the study desk. */}
          <section aria-labelledby="ask-raman-card" className="mt-20">
            <h2 id="ask-raman-card" className="text-[11px] font-semibold uppercase tracking-[0.18em] text-canvas-ink/45">
              Need help?
            </h2>
            <Link
              to="/ask-raman"
              aria-label="Open Ask Raman"
              className="group mt-4 -mx-2 flex items-start gap-4 rounded-xl px-3 py-4 transition-colors duration-150 hover:bg-canvas-ink/[0.03] focus:outline-none focus-visible:bg-canvas-ink/[0.04]"
            >
              <span className="mt-1 grid size-10 shrink-0 place-items-center rounded-full bg-canvas-ink/[0.04] text-canvas-ink/70">
                <MessageCircleQuestion className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] text-canvas-ink">Ask Raman</span>
                <span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-canvas-ink/55">
                  <span className="inline-flex items-center gap-1.5"><Camera className="size-3.5" aria-hidden /> Take a photo</span>
                  <span className="inline-flex items-center gap-1.5"><Upload className="size-3.5" aria-hidden /> Upload a worksheet</span>
                  <span>Ask anything</span>
                </span>
              </span>
              <ArrowRight className="mt-3 size-4 shrink-0 text-canvas-ink/35 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </section>

          {/* Empty state — only when there is truly nothing yet. */}
          {!hasActivity && !focus && (
            <div className="mt-20">
              <ClassroomEmptyJourney hasAnyActivity={false} />
            </div>
          )}

          {/* This week — a single sentence. Detail is a click away. */}
          {hasActivity && weeklySentence && (
            <details className="group mt-24 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-2 transition-colors duration-150 hover:text-canvas-ink">
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-canvas-ink/45">
                    This week
                  </span>
                  <span className="mt-2 block text-[15px] text-canvas-ink/75">
                    {weeklySentence}
                  </span>
                </span>
                <ChevronDown
                  className="size-4 shrink-0 text-canvas-ink/40 transition-transform duration-200 group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <div className="mt-8 grid gap-8 md:grid-cols-2">
                <DailyReflection />
                <WeeklyLearningStory />
              </div>
            </details>
          )}

          {/* Graceful ending — emotional closure. */}
          {hasActivity && (
            <p className="mt-32 text-center text-[13px] leading-[1.7] text-canvas-ink/40">
              You're all set for today.
              <br />
              Come back after your next study session to continue.
            </p>
          )}
        </div>
      </div>
      <CelebrationOverlay />
    </AppShell>
  );
}
