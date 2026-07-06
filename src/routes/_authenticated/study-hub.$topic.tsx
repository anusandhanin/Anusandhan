import { createFileRoute, Link, useRouter, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import {
  BookOpen, Layers, Wand2, Network, AlertTriangle, Sparkles, FileText,
  ArrowLeft, TrendingUp, PlayCircle, Plus, ExternalLink, MessageCircle,
  Compass, GraduationCap, MessagesSquare, PenSquare, Trophy, Repeat, Archive,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LoadingState, EmptyState } from "@/components/ui/state";
import { PageShell, PageHeader, Section } from "@/components/ui/page-primitives";
import { useAuth } from "@/lib/auth";
import { loadTopicWorkspace, unslugifyTopic } from "@/lib/study-hub";
import { createLearningContext, getActiveContextId, getLearningContext, setActiveContextId } from "@/lib/learning-context";

type Stage = "explore" | "learn" | "discuss" | "apply" | "master" | "revise" | "archive";
const STAGE_ORDER: Stage[] = ["explore", "learn", "discuss", "apply", "master", "revise", "archive"];
const STAGE_META: Record<Stage, { label: string; icon: React.ComponentType<{ className?: string }>; blurb: string }> = {
  explore:  { label: "Explore",  icon: Compass,         blurb: "Understand what you're about to study." },
  learn:    { label: "Learn",    icon: GraduationCap,   blurb: "Build knowledge with smart notes." },
  discuss:  { label: "Discuss",  icon: MessagesSquare,  blurb: "Talk it through with Raman." },
  apply:    { label: "Apply",    icon: PenSquare,       blurb: "Turn understanding into practice." },
  master:   { label: "Master",   icon: Trophy,          blurb: "See your true mastery, not just scores." },
  revise:   { label: "Revise",   icon: Repeat,          blurb: "Fast revision — flashcards, mind maps, cheatsheets." },
  archive:  { label: "Archive",  icon: Archive,         blurb: "Everything you've generated for this chapter." },
};
function isStage(x: unknown): x is Stage {
  return typeof x === "string" && (STAGE_ORDER as string[]).includes(x);
}


export const Route = createFileRoute("/_authenticated/study-hub/$topic")({
  validateSearch: (raw: Record<string, unknown>): { stage: Stage } => ({
    stage: isStage(raw.stage) ? raw.stage : "explore",
  }),
  head: ({ params }) => {
    const t = unslugifyTopic(params.topic);
    return {
      meta: [
        { title: `${t} — Study Hub` },
        { name: "description", content: `Notes, flashcards, quizzes, mind maps, mistakes and mastery for ${t}, powered by Raman AI.` },
        { property: "og:title", content: `${t} — Study Hub` },
      ],
    };
  },
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8"><Card className="p-6">
          <h2 className="text-lg font-semibold">Couldn't load this topic</h2>
          <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
          <Button className="mt-4" onClick={() => { reset(); router.invalidate(); }}>Try again</Button>
        </Card></div>
      </AppShell>
    );
  },
  notFoundComponent: () => (<AppShell><div className="p-8">Topic not found.</div></AppShell>),
  component: TopicWorkspacePage,
});

function TopicWorkspacePage() {
  const { topic: slug } = Route.useParams();
  const { stage } = Route.useSearch();
  const label = unslugifyTopic(slug);
  const { user } = useAuth();
  const uid = user?.id ?? "";
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ["study-hub-topic", uid, label],
    queryFn: () => loadTopicWorkspace(uid, label),
    enabled: !!uid,
  });

  // Persistent LearningContext for this Study Hub — one per topic slug.
  const hubContextId = useMemo(() => `hub_${slug}`, [slug]);
  useEffect(() => {
    if (!getLearningContext(hubContextId)) {
      createLearningContext({ id: hubContextId, source: "raman", topic: label, status: "active" });
    }
    setActiveContextId(hubContextId);
  }, [hubContextId, label]);

  const recs = useMemo(() => buildRecommendations(data), [data]);


  if (isLoading || !data) {
    return (
      <AppShell>
        <PageShell><LoadingState label={`Loading ${label}…`} /></PageShell>
      </AppShell>
    );
  }

  const t = data.topic;
  const masteryPct = t.mastery != null ? Math.round(t.mastery * 100) : (t.avgAccuracy != null ? Math.round(t.avgAccuracy * 100) : null);
  const encoded = encodeURIComponent(label);

  return (
    <AppShell>
      <PageShell>
        <div className="mb-4">
          <Link to="/study-hub"><Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" />Study Hub</Button></Link>
        </div>

        <PageHeader
          eyebrow={t.subject || "Topic"}
          title={label}
          subtitle={t.lastActivityAt ? `Last studied ${new Date(t.lastActivityAt).toLocaleString()}` : "Not studied yet"}
          actions={
            <Link to="/mentor" search={{ topic: label } as any}>
              <Button><MessageCircle className="w-4 h-4 mr-2" />Ask Raman</Button>
            </Link>
          }
        />

        <StageTabs slug={slug} current={stage} />

        {/* Dashboard — always visible above stages */}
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

        <StagePanel stage={stage} label={label} data={data} recs={recs} />

      </PageShell>
    </AppShell>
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
          description="Generate with Raman to start building your knowledge base for this topic."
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

type Rec = { label: string; icon: any; to: string; search?: Record<string, any>; params?: Record<string, any> };
function buildRecommendations(data: Awaited<ReturnType<typeof loadTopicWorkspace>> | undefined): Rec[] {
  if (!data) return [];
  const t = data.topic;
  const recs: Rec[] = [];
  const search = { topic: t.label };
  if (t.mistakes > 0) recs.push({ label: `Practice ${t.mistakes} mistake${t.mistakes === 1 ? "" : "s"}`, icon: <AlertTriangle className="w-4 h-4" />, to: "/mistake-book" });
  if (t.decks > 0) recs.push({ label: "Review flashcards", icon: <Layers className="w-4 h-4" />, to: "/flashcards" });
  if (t.attempts > 0 && (t.avgAccuracy ?? 1) < 0.7) recs.push({ label: "Retry quiz", icon: <Wand2 className="w-4 h-4" />, to: "/ai/quiz-studio", search });
  if (t.notes === 0) recs.push({ label: "Generate notes", icon: <FileText className="w-4 h-4" />, to: "/ai/notes", search });
  if (t.mindMaps === 0) recs.push({ label: "Generate mind map", icon: <Network className="w-4 h-4" />, to: "/ai/mind-maps", search });
  if (t.decks === 0) recs.push({ label: "Generate flashcards", icon: <Layers className="w-4 h-4" />, to: "/ai/flashcards-studio", search });
  return recs.slice(0, 5);
}
