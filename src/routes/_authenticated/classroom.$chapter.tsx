// V3 Classroom chapter workspace — renders the six V3 stages
// (Learn/Understand/Practice/Master/Revise/Resources) inside the
// persistent ClassroomShell. Delegates rendering of stage bodies to
// the existing study-hub stage components so no functionality is
// duplicated or lost.

import { createFileRoute, Link, useRouter, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import {
  BookOpen, Layers, Wand2, Network, AlertTriangle, Sparkles, FileText,
  ArrowLeft, TrendingUp, PlayCircle, Plus, MessageCircle, ExternalLink,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LoadingState, EmptyState } from "@/components/ui/state";
import { PageShell, PageHeader, Section } from "@/components/ui/page-primitives";
import { useAuth } from "@/lib/auth";
import { loadTopicWorkspace, unslugifyTopic } from "@/lib/study-hub";
import {
  createLearningContext, getLearningContext, setActiveContextId,
} from "@/lib/learning-context";
import { getStudyHub, touchStudyHub, createStudyHub } from "@/lib/study-hubs";
import { setLastChapter } from "@/lib/classroom-context";
import {
  ClassroomShell, V3_STAGES, V3_TO_INTERNAL, type V3Stage,
} from "@/components/classroom/workspace-shell";
import { LearnStage } from "@/components/study-hub/learn-stage";
import { DiscussStage } from "@/components/study-hub/discuss-stage";
import { ApplyStage } from "@/components/study-hub/apply-stage";
import { MasterStage } from "@/components/study-hub/master-stage";
import { RevisionStage } from "@/components/study-hub/revise-stage";

const V3_STAGE_IDS: V3Stage[] = ["learn", "understand", "practice", "master", "revise", "resources"];
function isV3Stage(x: unknown): x is V3Stage {
  return typeof x === "string" && (V3_STAGE_IDS as string[]).includes(x);
}

export const Route = createFileRoute("/_authenticated/classroom/$chapter")({
  validateSearch: (raw: Record<string, unknown>): { stage: V3Stage } => ({
    stage: isV3Stage(raw.stage) ? raw.stage : "learn",
  }),
  head: ({ params }) => {
    const t = unslugifyTopic(params.chapter);
    return {
      meta: [
        { title: `${t} — Classroom` },
        { name: "description", content: `Learn, Understand, Practice, Master, Revise and manage Resources for ${t}.` },
      ],
    };
  },
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <PageShell>
          <Card className="p-6">
            <h2 className="text-lg font-semibold">Couldn't load this chapter</h2>
            <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
            <Button className="mt-4" onClick={() => { reset(); router.invalidate(); }}>Try again</Button>
          </Card>
        </PageShell>
      </AppShell>
    );
  },
  notFoundComponent: () => (
    <AppShell><PageShell><Card className="p-6">Chapter not found.</Card></PageShell></AppShell>
  ),
  component: ChapterWorkspacePage,
});

function ChapterWorkspacePage() {
  const { chapter: slug } = Route.useParams();
  const { stage } = Route.useSearch();
  const label = unslugifyTopic(slug);
  const { user } = useAuth();
  const uid = user?.id ?? "";
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ["classroom-chapter", uid, label],
    queryFn: () => loadTopicWorkspace(uid, label),
    enabled: !!uid,
  });

  // Persistent learning context per chapter.
  const contextId = useMemo(() => `hub_${slug}`, [slug]);
  useEffect(() => {
    const existing = getStudyHub(slug);
    if (!existing) {
      createStudyHub({ title: label, sourceType: "topic" });
    } else {
      touchStudyHub(slug, V3_TO_INTERNAL[stage as V3Stage]);
    }
    if (!getLearningContext(contextId)) {
      createLearningContext({ id: contextId, source: "raman", topic: label, status: "active" });
    }
    setActiveContextId(contextId);
    setLastChapter({ slug, label, stage, openedAt: Date.now() });
  }, [contextId, label, slug, stage]);

  if (isLoading || !data) {
    return (
      <AppShell>
        <PageShell>
          <ClassroomShell chapter={{ slug, label, stage }}>
            <LoadingState label={`Loading ${label}…`} />
          </ClassroomShell>
        </PageShell>
      </AppShell>
    );
  }

  const t = data.topic;
  const masteryPct = t.mastery != null ? Math.round(t.mastery * 100) : (t.avgAccuracy != null ? Math.round(t.avgAccuracy * 100) : null);
  const hub = getStudyHub(slug) ?? createStudyHub({ title: label, sourceType: "topic" });
  const stageMeta = V3_STAGES.find((s) => s.id === stage)!;
  const StageIcon = stageMeta.icon;

  return (
    <AppShell>
      <PageShell>
        <ClassroomShell chapter={{ slug, label, stage }}>
          <div className="mb-4">
            <Link to="/classroom">
              <Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" />Classroom</Button>
            </Link>
          </div>

          <PageHeader
            eyebrow={t.subject || "Chapter"}
            title={label}
            subtitle={t.lastActivityAt ? `Last studied ${new Date(t.lastActivityAt).toLocaleString()}` : "Fresh chapter — everything you do here stays connected."}
            actions={
              <Link to="/mentor" search={{ topic: label } as any}>
                <Button variant="secondary"><MessageCircle className="w-4 h-4 mr-2" />Ask Raman</Button>
              </Link>
            }
          />

          {/* Chapter vitals */}
          <Section>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
              <MetricCard icon={TrendingUp} label="Mastery" value={masteryPct != null ? `${masteryPct}%` : "—"} />
              <MetricCard icon={Wand2} label="Attempts" value={t.attempts} />
              <MetricCard icon={BookOpen} label="Notes" value={t.notes} />
              <MetricCard icon={Layers} label="Decks" value={t.decks} />
              <MetricCard icon={Network} label="Mind maps" value={t.mindMaps} />
              <MetricCard icon={AlertTriangle} label="Mistakes" value={t.mistakes} />
            </div>
            {masteryPct != null && (
              <div className="mt-4 h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-primary transition-all" style={{ width: `${masteryPct}%` }} />
              </div>
            )}
          </Section>

          {/* Stage header */}
          <div className="mb-4 flex items-start gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <StageIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-widest font-bold text-primary">{stageMeta.label}</div>
              <div className="text-sm text-muted-foreground">{stageMeta.blurb}</div>
            </div>
          </div>

          {/* Stage body — delegates to existing study-hub stage components */}
          {stage === "learn"      && <LearnStage   hub={hub} slug={slug} userId={uid} />}
          {stage === "understand" && <DiscussStage hub={hub} slug={slug} userId={uid} />}
          {stage === "practice"   && <ApplyStage   hub={hub} slug={slug} userId={uid} />}
          {stage === "master"     && <MasterStage  hub={hub} slug={slug} data={data} />}
          {stage === "revise"     && <RevisionStage hub={hub} slug={slug} data={data} />}
          {stage === "resources"  && <ResourcesStage slug={slug} label={label} data={data} />}
        </ClassroomShell>
      </PageShell>
    </AppShell>
  );
}

// Resources = the former "archive" stage, rebranded and expanded to
// present every chapter-scoped resource as one library view.
function ResourcesStage({
  slug: _slug, label, data,
}: { slug: string; label: string; data: Awaited<ReturnType<typeof loadTopicWorkspace>> }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <ResourceBlock
        icon={BookOpen}
        title="Notes"
        count={data.notes.length}
        emptyCta={{ label: "Generate notes with Raman", to: "/ai/notes", search: { topic: label } }}
        items={data.notes.map((n) => ({ id: n.id, label: n.title, to: "/notes", subtitle: n.updated_at ? new Date(n.updated_at).toLocaleDateString() : "" }))}
      />
      <ResourceBlock
        icon={Layers}
        title="Flashcard decks"
        count={data.decks.length}
        emptyCta={{ label: "Create a deck", to: "/ai/flashcards-studio", search: { topic: label } }}
        items={data.decks.map((d) => ({ id: d.id, label: d.title, to: "/flashcards", subtitle: d.updated_at ? new Date(d.updated_at).toLocaleDateString() : "" }))}
      />
      <ResourceBlock
        icon={Wand2}
        title="Quizzes"
        count={data.quizzes.length}
        emptyCta={{ label: "Generate a quiz", to: "/ai/quiz-studio", search: { topic: label } }}
        items={data.quizzes.map((q) => ({ id: q.id, label: q.title, to: "/ai/quiz-studio", subtitle: q.updated_at ? new Date(q.updated_at).toLocaleDateString() : "" }))}
      />
      <ResourceBlock
        icon={Network}
        title="Mind maps"
        count={data.mindMaps.length}
        emptyCta={{ label: "Generate a mind map", to: "/ai/mind-maps", search: { topic: label } }}
        items={data.mindMaps.map((m) => ({ id: m.id, label: m.title, to: "/ai/mind-maps", subtitle: m.updated_at ? new Date(m.updated_at).toLocaleDateString() : "" }))}
      />
      <ResourceBlock
        icon={AlertTriangle}
        title="Mistake book"
        count={data.mistakes.length}
        emptyCta={{ label: "Practice mistakes", to: "/mistake-book" }}
        items={data.mistakes.slice(0, 6).map((m) => ({ id: m.id, label: (m.question_text || "Question").slice(0, 90), to: "/mistake-book", subtitle: m.mastery != null ? `Mastery ${Math.round(m.mastery * 100)}%` : "" }))}
      />
      <ResourceBlock
        icon={PlayCircle}
        title="Recent attempts"
        count={data.attempts.length}
        emptyCta={{ label: "Take a quiz", to: "/ai/quiz-studio", search: { topic: label } }}
        items={data.attempts.slice(0, 6).map((a) => ({
          id: a.id,
          label: a.status === "completed" ? `Score ${a.accuracy != null ? Math.round(a.accuracy * 100) + "%" : "—"}` : "In progress",
          to: "/ai/quiz-studio",
          subtitle: a.completed_at ? new Date(a.completed_at).toLocaleDateString() : "",
        }))}
      />
    </div>
  );
}

function MetricCard({ icon: Icon, label, value }: { icon: any; label: string; value: any }) {
  return (
    <Card className="p-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="w-3.5 h-3.5" />{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
    </Card>
  );
}

type ResourceItem = { id: string; label: string; subtitle?: string; to: string };
function ResourceBlock({
  icon: Icon, title, count, items, emptyCta,
}: {
  icon: any; title: string; count: number; items: ResourceItem[];
  emptyCta: { label: string; to: string; search?: Record<string, any> };
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-muted-foreground" />
          <div className="font-semibold">{title}</div>
          {count > 0 && <Badge variant="secondary">{count}</Badge>}
        </div>
        <Link to={emptyCta.to} search={emptyCta.search as any}>
          <Button variant="ghost" size="sm"><Plus className="w-4 h-4 mr-1" />Generate</Button>
        </Link>
      </div>
      {items.length === 0 ? (
        <EmptyState
          compact
          icon={Icon}
          title={`No ${title.toLowerCase()} yet`}
          description="Generate with Raman to start building your knowledge base for this chapter."
          action={<Link to={emptyCta.to} search={emptyCta.search as any}><Button size="sm"><Sparkles className="w-4 h-4 mr-2" />{emptyCta.label}</Button></Link>}
        />
      ) : (
        <ul className="space-y-1">
          {items.map((it) => (
            <li key={it.id}>
              <Link to={it.to} className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-muted transition-colors">
                <span className="truncate text-sm">{it.label}</span>
                <span className="flex items-center gap-2 shrink-0 text-xs text-muted-foreground">
                  {it.subtitle}
                  <ExternalLink className="w-3 h-3" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
