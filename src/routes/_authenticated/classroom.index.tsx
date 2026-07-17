// V7 Classroom — canvas composition. Chrome/composition only; loaders
// and hooks preserved verbatim. Story order: Hero → Primary workspace →
// Supporting context → History → Reflection.

import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { loadTopicIndex } from "@/lib/study-hub";
import { useStudyHubs } from "@/lib/study-hubs";
import { getLastChapter } from "@/lib/classroom-context";
import { ContinueLearningCard } from "@/components/classroom/continue-learning-card";
import { CelebrationOverlay } from "@/components/classroom/classroom-intelligence";
import {
  DailyReflection,
  WeeklyLearningStory,
  ClassroomEmptyJourney,
} from "@/components/classroom/daily-reflection";
import { readStudyFeatureActivity } from "@/components/classroom/study-feature-workspace";
import { useRestoreScroll } from "@/hooks/use-restore-scroll";
import { COPY } from "@/lib/microcopy";
import {
  PageCanvas,
  PageHero,
  Section,
  PrimaryButton,
  GhostButton,
} from "@/components/canvas";

export const Route = createFileRoute("/_authenticated/classroom/")({
  head: () => ({
    meta: [
      { title: `${COPY.terms.classroom} — Anusandhan` },
      {
        name: "description",
        content:
          "Your daily learning notebook — pick up where you left off, then reflect on what you've built.",
      },
      { property: "og:title", content: `${COPY.terms.classroom} — Anusandhan` },
      {
        property: "og:description",
        content: "One continuous learning canvas — lesson first, always.",
      },
    ],
  }),
  component: ClassroomDashboard,
});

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
      .slice(0, 5);
  }, [subjects]);

  const name =
    (user?.user_metadata?.full_name as string | undefined) ??
    (user?.user_metadata?.name as string | undefined) ??
    null;

  const [hasActivity, setHasActivity] = useState<boolean>(true);
  useEffect(() => {
    const map = readStudyFeatureActivity();
    setHasActivity(Object.values(map).some((a) => (a?.visits ?? 0) > 0));
  }, []);

  const heroTitle = last?.label
    ? `Continue ${last.label}`
    : name
      ? `Welcome back, ${name.split(" ")[0]}`
      : "Open your notebook";
  const heroDescription = last?.label
    ? "Pick up exactly where you left off — your workspace is still open."
    : "Choose a chapter and this classroom becomes your reading room, notebook and practice desk all at once.";

  const primary = last?.slug ? (
    <PrimaryButton
      to="/classroom/$chapter"
      // @ts-expect-error — dynamic params for TanStack link typing
      params={{ chapter: last.slug }}
    >
      Continue {last.label}
    </PrimaryButton>
  ) : (
    <PrimaryButton to="/exam-hub">Choose a chapter</PrimaryButton>
  );

  return (
    <AppShell>
      <PageCanvas>
        <PageHero
          eyebrow="Classroom"
          title={heroTitle}
          description={heroDescription}
          primary={primary}
        />

        <div className="mt-8 space-y-12">
          <Section eyebrow="Today">
            <ContinueLearningCard />
            <ClassroomEmptyJourney hasAnyActivity={hasActivity} />
          </Section>

          {weakTopics.length > 0 && (
            <Section
              eyebrow="Needs attention"
              title="Chapters to revisit"
              aside={<GhostButton to="/exam-hub">See all</GhostButton>}
            >
              <ul className="grid gap-3 sm:grid-cols-2">
                {weakTopics.map((t) => (
                  <li key={t.id ?? t.slug ?? t.name}>
                    <a
                      href={`/classroom/${t.slug ?? ""}`}
                      className="mk-lift block rounded-2xl px-5 py-4 hover:bg-canvas-bg-alt/70 transition-colors"
                    >
                      <div className="font-medium text-canvas-ink">
                        {t.name ?? t.label ?? t.slug}
                      </div>
                      <div className="text-[12px] text-canvas-ink/60 mt-1">
                        {Math.round(((t.mastery ?? t.avgAccuracy ?? 0) as number) * 100)}
                        % mastery
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section eyebrow="This week" title="Your learning story">
            <div className="grid gap-6 md:grid-cols-2">
              <DailyReflection />
              <WeeklyLearningStory />
            </div>
          </Section>
        </div>
      </PageCanvas>
      <CelebrationOverlay />
    </AppShell>
  );
}
