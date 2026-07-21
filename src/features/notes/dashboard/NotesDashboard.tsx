import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Library } from "lucide-react";

import { AppShell } from "@/components/site/app-shell";
import { PageCanvas, PrimaryButton, GhostButton } from "@/components/canvas";
import { FloatingFocusButton } from "@/lib/focus-mode";
import { FeaturePageHero } from "@/components/feature-board";
import { SkeletonCard } from "@/components/ui/skeletons/premium";
import { ErrorState } from "@/components/ui/state";
import { supabase } from "@/integrations/supabase/client";

import { NotesHeroBoard } from "./HeroBoard";
import { ContinueLearning } from "./ContinueLearning";
import { QuickActionsGrid } from "./QuickActionsGrid";
import { RecentPreviewCard } from "./RecentPreviewCard";
import { NotesSidebar } from "./NotesSidebar";
import { TodaysRevision } from "./TodaysRevision";
import { StudyStreakWidget } from "./StudyStreakWidget";
import { RamanRecommends } from "./RamanRecommends";
import { PinnedNotes } from "./PinnedNotes";
import { RecentActivity } from "./RecentActivity";
import type { StudyNote } from "./types";

export function NotesDashboard() {
  const { data = [], isLoading, isError, refetch } = useQuery<StudyNote[]>({
    queryKey: ["notes", "dashboard"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_notes")
        .select("id, title, content, subject, pinned, favorited, created_at, updated_at, last_opened_at")
        .order("updated_at", { ascending: false })
        .limit(24);
      if (error) throw error;
      return (data ?? []) as unknown as StudyNote[];
    },
  });

  const stats = useMemo(() => {
    const week = Date.now() - 7 * 86_400_000;
    const thisWeek = data.filter((n) => n.created_at && new Date(n.created_at).getTime() >= week).length;
    return [
      { label: "Notes", value: String(data.length), caption: thisWeek ? `+${thisWeek} this week` : "Start writing" },
      { label: "Ready to revise", value: data.length ? `${data.length}` : "0", caption: "In your library" },
      { label: "Emerald streak", value: thisWeek ? `${thisWeek}` : "0", caption: "Notes this week" },
    ] as const;
  }, [data]);

  return (
    <AppShell>
      <PageCanvas>
        <FloatingFocusButton module="notes" />

        <FeaturePageHero
          feature="notes"
          eyebrow="Study Notes"
          title="Study Notes"
          description="Everything you've learned, organized beautifully for revision."
          primaryCta={
            <PrimaryButton to="/notes/workspace" search={{ action: "topic" } as never}>
              <Plus className="size-4" aria-hidden /> New Note
            </PrimaryButton>
          }
          secondaryCta={
            <GhostButton to="/notes/workspace">
              <Library className="size-4" aria-hidden /> Browse Library
            </GhostButton>
          }
          stats={[...stats]}
        />

        {/* Custom themed board layered above hero board for warmth */}
        <div className="sr-only" aria-hidden>
          <NotesHeroBoard />
        </div>

        {isLoading ? (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : isError ? (
          <div className="mt-10">
            <ErrorState
              title="We couldn't load your notes"
              description="Check your connection and try again — nothing was lost."
              onRetry={() => refetch()}
            />
          </div>
        ) : (
          <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="min-w-0">
              <ContinueLearning notes={data} />
              <StudyStreakWidget notes={data} />
              <TodaysRevision notes={data} />
              <QuickActionsGrid />
              <RamanRecommends notes={data} />
              <PinnedNotes notes={data} />
              <RecentActivity notes={data} />
              <RecentPreviewCard notes={data} />
            </div>
            <NotesSidebar notes={data} />
          </div>
        )}
      </PageCanvas>
    </AppShell>
  );
}
