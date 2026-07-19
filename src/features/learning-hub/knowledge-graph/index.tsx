import { useMemo, useState } from "react";
import type { LearningHubData } from "@/lib/learning-engine.functions";
import { buildGraphFromHub } from "./data";
import { useGraph } from "./use-graph";
import { computeInsights } from "./insights";
import { GraphCanvas } from "./graph-canvas";
import { GraphToolbar } from "./graph-toolbar";
import { GraphInsightsRow } from "./graph-insights";
import { NodeHoverCard } from "./node-hover-card";
import { NodeActions } from "./node-actions";
import type { GraphNode } from "./types";
import { Network } from "lucide-react";

export function KnowledgeGraphSection({ data }: { data: LearningHubData }) {
  const graph = useMemo(() => buildGraphFromHub(data), [data]);
  const insights = useMemo(() => computeInsights(graph), [graph]);
  const g = useGraph(graph);
  const [selected, setSelected] = useState<GraphNode | null>(null);

  const matchIds = useMemo(() => {
    if (!g.search.trim() && g.filter === "all") return undefined;
    const set = new Set<string>();
    for (const n of g.matches) {
      // include ancestors so context stays visible
      let cur: string | null = n.id;
      while (cur) {
        set.add(cur);
        cur = graph.byId.get(cur)?.parentId ?? null;
      }
    }
    return set;
  }, [g.matches, g.search, g.filter, graph]);

  if (graph.nodes.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2">
            <Network className="h-5 w-5 text-primary" /> Knowledge graph
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Every subject, chapter, topic and concept — coloured by mastery.
          </p>
        </div>
      </div>

      <GraphInsightsRow insights={insights} graph={graph} onFocus={g.focus} />

      <GraphToolbar
        search={g.search}
        onSearch={g.setSearch}
        filter={g.filter}
        onFilter={g.setFilter}
        onExpandAll={g.expandAll}
        onCollapseAll={g.collapseAll}
        focused={Boolean(g.focusId)}
        onExitFocus={() => g.focus(null)}
      />

      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-4">
        <GraphCanvas
          graph={graph}
          visibleNodeIds={g.visibleNodeIds}
          expanded={g.expanded}
          focusId={g.focusId}
          onToggle={g.toggle}
          onSelect={setSelected}
          selectedId={selected?.id ?? null}
          highlightIds={matchIds}
        />
        <aside className="space-y-3">
          {selected ? (
            <>
              <NodeHoverCard node={selected} />
              <NodeActions node={selected} onClose={() => setSelected(null)} />
              <button
                onClick={() => g.focus(selected.id)}
                className="w-full h-9 rounded-full border border-border/60 bg-background hover:bg-muted text-sm"
              >
                Focus on this subtree
              </button>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-border/60 bg-muted/30 p-6 text-sm text-muted-foreground">
              Click any node to see mastery, revision status and quick actions.
              Double-click a node to expand or collapse its children.
              Scroll to zoom, drag to pan.
            </div>
          )}
          <Legend />
        </aside>
      </div>
    </section>
  );
}

function Legend() {
  const items = [
    { label: "Mastered", dot: "bg-emerald-500" },
    { label: "Learning", dot: "bg-amber-500" },
    { label: "Weak", dot: "bg-red-500" },
    { label: "Not started", dot: "bg-slate-400" },
  ];
  return (
    <div className="rounded-xl border border-border/50 bg-card/40 p-3 text-xs">
      <div className="text-muted-foreground mb-2">Node states</div>
      <div className="grid grid-cols-2 gap-1.5">
        {items.map((i) => (
          <div key={i.label} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${i.dot}`} />
            <span>{i.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
