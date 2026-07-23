// V7.2 Study Workspace — three-panel adaptive learning surface.
// Reuses existing loaders/hooks; presentation layer only. Preserves
// deep links (/classroom/$chapter?stage=…) — the stage search param is
// still validated for backward compatibility and mapped to a workspace tab.

import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { loadTopicWorkspace, unslugifyTopic } from "@/lib/study-hub";
import {
  createLearningContext, getLearningContext, setActiveContextId,
} from "@/lib/learning-context";
import {
  getStudyHub, touchStudyHub, createStudyHub, useStudyHubs, type StudyHubStage,
} from "@/lib/study-hubs";
import { setLastChapter } from "@/lib/classroom-context";
import { StudyWorkspace, type WorkspaceTab } from "@/components/workspace/study-workspace";
import { ErrorState, classifyError } from "@/components/system/error-state";
import { ThemedEmptyState } from "@/components/system/themed-empty-state";
import { useRestoreScroll } from "@/hooks/use-restore-scroll";
import { COPY } from "@/lib/microcopy";
import { MindMapEntryPoint } from "@/components/mind-maps/integration";
import { ReaderChrome } from "@/components/reader/premium/reader-chrome";
import { ReaderIntelligenceCompanion } from "@/components/reader/companion";


const STAGES: StudyHubStage[] = ["explore", "learn", "discuss", "apply", "master", "revise", "archive"];
function isStage(x: unknown): x is StudyHubStage {
  return typeof x === "string" && (STAGES as string[]).includes(x);
}

// Backward-compat: map old ?stage= values to the new workspace tabs.
function stageToTab(stage: StudyHubStage): WorkspaceTab {
  switch (stage) {
    case "explore":  return "pdf";
    case "learn":    return "notes";
    case "discuss":  return "notes";
    case "apply":    return "quiz";
    case "master":   return "quiz";
    case "revise":   return "flashcards";
    case "archive":  return "history";
  }
}

export const Route = createFileRoute("/_authenticated/classroom/$chapter")({
  validateSearch: (raw: Record<string, unknown>): { stage: StudyHubStage } => ({
    stage: isStage(raw.stage) ? raw.stage : "learn",
  }),
  head: ({ params }) => {
    const t = unslugifyTopic(params.chapter);
    return {
      meta: [
        { title: `${t} — ${COPY.terms.workspace}` },
        { name: "description", content: `Read, write, practice and revise ${t} — all inside one ${COPY.terms.workspace.toLowerCase()}.` },
      ],
    };
  },
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    const kind = classifyError(error);
    return (
      <AppShell>
        <div className="max-w-2xl mx-auto p-6">
          <ErrorState
            kind={kind}
            title="Couldn't load this chapter"
            body={error.message}
            onRetry={() => { reset(); router.invalidate(); }}
          />
        </div>
      </AppShell>
    );
  },
  notFoundComponent: () => (
    <AppShell>
      <div className="max-w-2xl mx-auto p-6 space-y-4">
        <ThemedEmptyState
          kind="notes"
          title="Chapter not found"
          body="This chapter isn't in your library yet."
        />
        <div className="text-center">
          <Link to="/classroom" className="text-sm underline text-muted-foreground">Back to Classroom</Link>
        </div>
      </div>
    </AppShell>
  ),



  component: ChapterWorkspacePage,
});

function ChapterWorkspacePage() {
  const { chapter: slug } = Route.useParams();
  const { stage } = Route.useSearch();
  const label = unslugifyTopic(slug);
  const { user } = useAuth();
  const uid = user?.id ?? "";
  const initialTab = useMemo<WorkspaceTab>(() => stageToTab(stage), [stage]);
  const hubs = useStudyHubs();
  useRestoreScroll(`classroom.chapter.${slug}`, { target: "window" });


  const { data, isLoading } = useQuery({
    queryKey: ["workspace-chapter", uid, label],
    queryFn: () => loadTopicWorkspace(uid, label),
    enabled: !!uid,
    staleTime: 30_000,
  });

  const contextId = useMemo(() => `hub_${slug}`, [slug]);
  useEffect(() => {
    const existing = getStudyHub(slug);
    if (!existing) {
      createStudyHub({ title: label, sourceType: "topic" });
    } else {
      touchStudyHub(slug, stage);
    }
    if (!getLearningContext(contextId)) {
      createLearningContext({ id: contextId, source: "raman", topic: label, status: "active" });
    }
    setActiveContextId(contextId);
    setLastChapter({ slug, label, stage, openedAt: Date.now() });
  }, [contextId, label, slug, stage]);

  const hub = getStudyHub(slug) ?? null;

  return (
    <AppShell>
      <ReaderChrome slug={slug} label={label}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pt-3 pb-1">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Visual Learning
          </p>
          <MindMapEntryPoint
            context={{
              chapterId: slug,
              chapterTitle: label,
              sourceSurface: "classroom",
            }}
          />
        </div>
        <StudyWorkspace
          chapter={{ slug, label }}
          hub={hub}
          data={data ?? null}
          loading={isLoading}
          hubs={hubs}
          initialTab={initialTab}
        />
        <ReaderIntelligenceCompanion chapter={slug} label={label} />
      </ReaderChrome>
    </AppShell>
  );
}
