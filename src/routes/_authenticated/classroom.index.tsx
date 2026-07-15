import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { loadTopicIndex } from "@/lib/study-hub";
import { useStudyHubs } from "@/lib/study-hubs";
import { getLastChapter } from "@/lib/classroom-context";
import { ClassroomCommandCenter } from "@/components/classroom/command-center";
import { StudyFeaturesShowcase } from "@/components/classroom/study-features-showcase";
import { ContinueLearningCard } from "@/components/classroom/continue-learning-card";
import { ClassroomIntelligence, CelebrationOverlay } from "@/components/classroom/classroom-intelligence";
import { LivingBackground } from "@/components/classroom/living-background";
import { DailyReflection, WeeklyLearningStory, ClassroomEmptyJourney } from "@/components/classroom/daily-reflection";
import { readStudyFeatureActivity } from "@/components/classroom/study-feature-workspace";
import { useEffect, useState } from "react";
import { useRestoreScroll } from "@/hooks/use-restore-scroll";
import { COPY } from "@/lib/microcopy";


export const Route = createFileRoute("/_authenticated/classroom/")({
  head: () => ({
    meta: [
      { title: `${COPY.terms.classroom} — Anusandhan` },
      { name: "description", content: "Your daily learning command center — what to study, where you left off, what to fix next." },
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
      .sort((a, b) => (a.mastery ?? a.avgAccuracy ?? 0) - (b.mastery ?? b.avgAccuracy ?? 0))
      .slice(0, 5);
  }, [subjects]);

  const name = (user?.user_metadata?.full_name as string | undefined)
    ?? (user?.user_metadata?.name as string | undefined)
    ?? null;

  const [hasActivity, setHasActivity] = useState<boolean>(true);
  useEffect(() => {
    const map = readStudyFeatureActivity();
    setHasActivity(Object.values(map).some((a) => (a?.visits ?? 0) > 0));
  }, []);

  return (
    <AppShell>
      <LivingBackground />
      <ClassroomCommandCenter
        name={name}
        email={user?.email ?? null}
        hubs={hubs}
        subjects={subjects}
        weakTopics={weakTopics}
        last={last}
      />
      <div className="max-w-6xl mx-auto px-4 pb-10 space-y-6">
        <ClassroomIntelligence name={name} />
        <ClassroomEmptyJourney hasAnyActivity={hasActivity} />
        <StudyFeaturesShowcase />
        <ContinueLearningCard />
        <div className="grid gap-4 md:grid-cols-2">
          <DailyReflection />
          <WeeklyLearningStory />
        </div>
      </div>
      <CelebrationOverlay />
    </AppShell>
  );
}

