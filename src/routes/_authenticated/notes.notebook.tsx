import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { z } from "zod";
import { BookOpen, Compass, Network, AlarmClock, AlertTriangle, LineChart, Loader2 } from "lucide-react";
import { useNotebook } from "@/features/notes/notebook/hooks";
import { NotebookOverview } from "@/features/notes/notebook/NotebookOverview";
import { ConceptExplorer } from "@/features/notes/notebook/ConceptExplorer";
import { SmartRevision } from "@/features/notes/notebook/SmartRevision";
import { KnowledgeGaps } from "@/features/notes/notebook/KnowledgeGaps";
import { LearningInsights } from "@/features/notes/notebook/LearningInsights";

const KnowledgeGraphView = lazy(() => import("@/features/notes/notebook/KnowledgeGraphView").then((m) => ({ default: m.KnowledgeGraphView })));

const searchSchema = z.object({
  view: z.enum(["overview", "concepts", "graph", "revision", "gaps", "insights"]).optional(),
  concept: z.string().optional(),
});

export const Route = createFileRoute("/_authenticated/notes/notebook")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Notebook · Anusandhan" },
      { name: "description", content: "Your intelligent learning notebook — subjects, chapters, concepts, revision and gaps in one place." },
    ],
  }),
  component: NotebookPage,
});

const TABS: Array<{ key: NonNullable<z.infer<typeof searchSchema>["view"]>; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: "overview",  label: "Overview",  icon: BookOpen },
  { key: "concepts",  label: "Concepts",  icon: Compass },
  { key: "graph",     label: "Graph",     icon: Network },
  { key: "revision",  label: "Revision",  icon: AlarmClock },
  { key: "gaps",      label: "Gaps",      icon: AlertTriangle },
  { key: "insights",  label: "Insights",  icon: LineChart },
];

function NotebookPage() {
  const { view = "overview", concept } = Route.useSearch();
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useNotebook();

  const setView = (v: (typeof TABS)[number]["key"]) => navigate({ to: ".", search: { view: v } });
  const openConcept = (id: string) => navigate({ to: ".", search: { view: "concepts", concept: id } });
  const closeConcept = () => navigate({ to: ".", search: { view: "concepts" } });

  return (
    <div className="min-h-screen bg-canvas-cream">
      <div className="mx-auto max-w-7xl px-4 md:px-6 py-8 space-y-6">
        <header className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.14em] text-canvas-ink/50">Notes</div>
            <h1 className="mt-1 text-3xl md:text-4xl font-semibold text-canvas-ink">Notebook</h1>
            <p className="mt-1 max-w-2xl text-sm text-canvas-ink/70">
              Every note you generate flows into one connected notebook. Concepts, revisions, gaps and insights — all derived automatically.
            </p>
          </div>
          <Link to="/notes" className="text-sm text-canvas-ink/70 hover:text-canvas-ink">← Back to Notes</Link>
        </header>

        <nav className="flex flex-wrap gap-1.5 rounded-full border border-canvas-line bg-white p-1 w-max max-w-full overflow-x-auto">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = view === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setView(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition ${active ? "bg-canvas-ink text-white shadow-sm" : "text-canvas-ink/80 hover:bg-canvas-cream"}`}
              >
                <Icon className="size-4" /> {t.label}
              </button>
            );
          })}
        </nav>

        {isLoading && (
          <div className="rounded-2xl border border-canvas-line bg-white p-10 text-center text-sm text-canvas-ink/60">
            <Loader2 className="mx-auto size-5 animate-spin" />
            <div className="mt-2">Building your notebook…</div>
          </div>
        )}
        {isError && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
            Couldn't load your notes.{" "}
            <button onClick={() => refetch()} className="underline">Try again</button>.
          </div>
        )}

        {data && (
          <div className="min-h-[400px]">
            {view === "overview"  && <NotebookOverview idx={data.index} flashcardCount={data.flashcardCount} quizCount={data.quizCount} onOpenConcept={openConcept} />}
            {view === "concepts"  && <ConceptExplorer idx={data.index} activeConceptId={concept ?? null} onOpenConcept={openConcept} onBack={closeConcept} />}
            {view === "graph"     && (
              <Suspense fallback={<div className="h-[560px] rounded-3xl border border-canvas-line bg-white grid place-items-center text-sm text-canvas-ink/60"><Loader2 className="size-5 animate-spin" /></div>}>
                <KnowledgeGraphView idx={data.index} onOpenConcept={openConcept} />
              </Suspense>
            )}
            {view === "revision"  && <SmartRevision idx={data.index} />}
            {view === "gaps"      && <KnowledgeGaps idx={data.index} />}
            {view === "insights"  && <LearningInsights idx={data.index} />}
          </div>
        )}
      </div>
    </div>
  );
}
