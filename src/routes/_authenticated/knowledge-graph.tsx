/**
 * V7.7 — Knowledge Graph Explorer.
 *
 * A visualization layer over Learning Memory + Adaptive Learning. Never
 * duplicates data; every node/edge comes from the existing services.
 *
 *   Left  — filters + search + legend
 *   Center — interactive @xyflow/react graph (pan/zoom/minimap/fit)
 *   Right — Inspector for the selected node
 */

import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ReactFlow, Background, Controls, MiniMap,
  useNodesState, useEdgesState,
  type Node as RFNode, type Edge as RFEdge, type NodeMouseHandler,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Search, Compass, Sparkles, ArrowRight, Filter, Layers,
  ArrowLeft, Network, RefreshCw,
} from "lucide-react";
import { learningMemory } from "@/lib/learning-memory/service";
import type { LearningEdge, LearningObject, LearningObjectKind, RelationType } from "@/lib/learning-memory/relationships";
import { LEARNING_OBJECT_KINDS } from "@/lib/learning-memory/relationships";
import { getTodayFocus } from "@/lib/adaptive/service";
import type { FocusItem, MasteryProfile } from "@/lib/adaptive/service";

export const Route = createFileRoute("/_authenticated/knowledge-graph")({
  head: () => ({
    meta: [
      { title: "Knowledge Graph — Anusandhan" },
      { name: "description", content: "See every concept, chapter and connection in your learning graph — mastery, risk and today's focus overlaid at a glance." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: KnowledgeGraphPage,
  errorComponent: GraphError,
  notFoundComponent: () => <div className="p-6">Graph unavailable.</div>,
});

/* ────────── Palette / visual encoding ────────── */

const RISK_COLOR: Record<MasteryProfile["risk"] | "unknown", string> = {
  fresh:    "#10b981", // mastered → green
  stable:   "#3b82f6", // blue
  review:   "#f59e0b", // yellow
  high:     "#f97316", // orange
  critical: "#ef4444", // red
  new:      "#94a3b8",
  unknown:  "#94a3b8",
};

const KIND_ICON: Record<string, string> = {
  concept: "◆", chapter: "▣", note: "✎", flashcard: "❐", flashcard_deck: "❐",
  quiz: "✓", quiz_question: "✓", quiz_attempt: "✓",
  mindmap: "❋", mindmap_node: "•", pdf: "▤", pdf_section: "▤", pdf_highlight: "▤",
  formula: "ƒ", definition: "≡", example: "◎", pyq: "★",
  raman_conversation: "❞", weak_topic: "!", // strong_topic not in enum
};

/* ────────── Page ────────── */

function KnowledgeGraphPage() {
  const router = useRouter();
  const [kindFilters, setKindFilters] = useState<Set<string>>(new Set());
  const [riskFilters, setRiskFilters] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const graphQ = useQuery({
    queryKey: ["knowledge-graph", "snapshot"],
    queryFn: () => learningMemory.loadGraph({ objectLimit: 800, edgeLimit: 4000 }),
    staleTime: 60_000,
  });
  const focusQ = useQuery({
    queryKey: ["knowledge-graph", "focus"],
    queryFn: () => getTodayFocus(20),
    staleTime: 60_000,
  });

  const objects = graphQ.data?.objects ?? [];
  const edges = graphQ.data?.edges ?? [];
  const focus = focusQ.data ?? [];
  const focusById = useMemo(() => new Map(focus.map((f) => [f.conceptId, f] as const)), [focus]);
  const objectById = useMemo(() => new Map(objects.map((o) => [o.id, o] as const)), [objects]);

  const { rfNodes, rfEdges } = useMemo(
    () => buildGraph({ objects, edges, focusById, kindFilters, riskFilters, query }),
    [objects, edges, focusById, kindFilters, riskFilters, query],
  );

  const selected = selectedId ? objectById.get(selectedId) ?? null : null;
  const selectedFocus = selectedId ? focusById.get(selectedId) ?? null : null;
  const selectedNeighbors = useMemo(() => {
    if (!selectedId) return [];
    return edges
      .filter((e) => e.sourceId === selectedId || e.targetId === selectedId)
      .map((e) => {
        const otherId = e.sourceId === selectedId ? e.targetId : e.sourceId;
        return { edge: e, other: objectById.get(otherId) ?? null, direction: e.sourceId === selectedId ? "out" as const : "in" as const };
      })
      .filter((x) => x.other);
  }, [selectedId, edges, objectById]);

  return (
    <div className="h-[calc(100dvh-3rem)] grid grid-cols-[280px_1fr_340px] bg-background text-foreground">
      {/* ── Left: filters + search + legend ── */}
      <aside className="border-r border-border/60 flex flex-col min-h-0">
        <div className="px-4 py-3 border-b border-border/60 flex items-center gap-2">
          <button
            type="button"
            onClick={() => router.history.back()}
            className="grid place-items-center size-8 rounded-full hover:bg-muted"
            aria-label="Back"
          >
            <ArrowLeft className="size-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-heading text-sm font-bold truncate flex items-center gap-1.5">
              <Network className="size-4" /> Knowledge Graph
            </h1>
            <p className="text-[11px] text-muted-foreground">
              {objects.length} nodes · {edges.length} edges
            </p>
          </div>
          <button
            type="button"
            onClick={() => graphQ.refetch()}
            className="ml-auto grid place-items-center size-7 rounded-full hover:bg-muted"
            aria-label="Refresh"
          >
            <RefreshCw className={`size-3.5 ${graphQ.isFetching ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="p-3 space-y-4 overflow-y-auto">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              type="search"
              placeholder="Search graph…"
              className="w-full h-9 rounded-full pl-9 pr-3 text-[13px] bg-muted/40 border border-border focus:outline-none focus:border-primary/60"
            />
          </label>

          <FilterGroup
            title="Node type"
            icon={Layers}
            options={LEARNING_OBJECT_KINDS.map((k) => ({ id: k, label: kindLabel(k) }))}
            selected={kindFilters}
            onToggle={(id) => toggle(setKindFilters, id)}
          />
          <FilterGroup
            title="Risk"
            icon={Filter}
            options={[
              { id: "critical", label: "Critical" },
              { id: "high",     label: "High risk" },
              { id: "review",   label: "Needs review" },
              { id: "stable",   label: "Stable" },
              { id: "fresh",    label: "Mastered" },
              { id: "new",      label: "New" },
            ]}
            selected={riskFilters}
            onToggle={(id) => toggle(setRiskFilters, id)}
            swatch={(id) => RISK_COLOR[id as MasteryProfile["risk"]]}
          />

          <Legend />
        </div>
      </aside>

      {/* ── Center: graph ── */}
      <section className="relative min-w-0">
        {graphQ.isLoading ? (
          <div className="h-full grid place-items-center text-muted-foreground text-sm">
            Loading your learning graph…
          </div>
        ) : rfNodes.length === 0 ? (
          <EmptyGraph />
        ) : (
          <GraphCanvas
            nodes={rfNodes}
            edges={rfEdges}
            onSelect={setSelectedId}
            selectedId={selectedId}
          />
        )}
      </section>

      {/* ── Right: inspector ── */}
      <aside className="border-l border-border/60 flex flex-col min-h-0">
        <Inspector
          object={selected}
          focus={selectedFocus}
          neighbors={selectedNeighbors}
          onOpenNeighbor={setSelectedId}
        />
      </aside>
    </div>
  );
}

/* ────────── Graph canvas ────────── */

function GraphCanvas({
  nodes, edges, onSelect, selectedId,
}: {
  nodes: RFNode[]; edges: RFEdge[];
  onSelect: (id: string | null) => void;
  selectedId: string | null;
}) {
  const [rfNodes, setNodes, onNodesChange] = useNodesState(nodes);
  const [rfEdges, setEdges, onEdgesChange] = useEdgesState(edges);

  // Reflect upstream changes (filters/search/data) while keeping user drags.
  useEffect(() => { setNodes(nodes); }, [nodes, setNodes]);
  useEffect(() => { setEdges(edges); }, [edges, setEdges]);

  const handleNodeClick = useCallback<NodeMouseHandler>((_, node) => {
    onSelect(node.id);
  }, [onSelect]);

  return (
    <ReactFlow
      nodes={rfNodes.map((n) => ({ ...n, selected: n.id === selectedId }))}
      edges={rfEdges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onNodeClick={handleNodeClick}
      onPaneClick={() => onSelect(null)}
      fitView
      minZoom={0.15}
      maxZoom={2.5}
      proOptions={{ hideAttribution: true }}
    >
      <Background gap={24} size={1} color="hsl(var(--border))" />
      <MiniMap pannable zoomable className="!bg-background/80" nodeColor={(n) => (n.data as { color?: string })?.color ?? "#94a3b8"} />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}

/* ────────── Inspector ────────── */

function Inspector({
  object, focus, neighbors, onOpenNeighbor,
}: {
  object: LearningObject | null;
  focus: FocusItem | null;
  neighbors: { edge: LearningEdge; other: LearningObject | null; direction: "in" | "out" }[];
  onOpenNeighbor: (id: string) => void;
}) {
  if (!object) {
    return (
      <div className="p-6 text-sm text-muted-foreground">
        <Compass className="size-5 mb-2" />
        <p className="font-semibold text-foreground">Select a node</p>
        <p className="mt-1 text-[12.5px]">
          Click any node in the graph to see its summary, relationships, mastery
          and quick actions here — without leaving the graph.
        </p>
      </div>
    );
  }
  const risk = focus?.profile.risk ?? "unknown";
  return (
    <div className="flex flex-col min-h-0">
      <header className="p-4 border-b border-border/60">
        <div className="text-[10.5px] uppercase tracking-widest font-bold text-muted-foreground">
          {kindLabel(object.kind)}
        </div>
        <h2 className="mt-0.5 font-heading text-base font-bold leading-snug">
          {object.title}
        </h2>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
          {object.subject && <Chip>{object.subject}</Chip>}
          {object.chapter && <Chip>{object.chapter}</Chip>}
          <Chip>
            <span
              className="inline-block size-2 rounded-full mr-1 align-middle"
              style={{ background: RISK_COLOR[risk] }}
            />
            {focus?.profile.riskLabel ?? "No mastery data"}
          </Chip>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        {focus && (
          <section>
            <h3 className="text-[10.5px] uppercase tracking-widest font-bold text-muted-foreground mb-1.5">Mastery</h3>
            <div className="grid grid-cols-3 gap-2 text-[12px]">
              <Metric label="Mastery" value={pct(focus.profile.mastery)} />
              <Metric label="Retention" value={pct(focus.profile.retention)} />
              <Metric label="Confidence" value={pct(focus.profile.confidence)} />
            </div>
            <p className="mt-2 text-[12.5px] text-muted-foreground leading-snug">
              {focus.reason}
            </p>
          </section>
        )}

        <section>
          <h3 className="text-[10.5px] uppercase tracking-widest font-bold text-muted-foreground mb-1.5">
            Relationships · {neighbors.length}
          </h3>
          {neighbors.length === 0 ? (
            <p className="text-[12.5px] text-muted-foreground">No links yet.</p>
          ) : (
            <ul className="space-y-1">
              {neighbors.slice(0, 40).map(({ edge, other, direction }) => (
                <li key={edge.id}>
                  <button
                    type="button"
                    onClick={() => other && onOpenNeighbor(other.id)}
                    className="w-full text-left rounded-lg px-2 py-1.5 hover:bg-muted text-[12.5px]"
                  >
                    <span className="text-muted-foreground text-[10.5px] uppercase tracking-wider">
                      {direction === "out" ? "→" : "←"} {relationLabel(edge.relationType)}
                    </span>
                    <div className="font-semibold truncate">{other?.title ?? "—"}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-2">
          <h3 className="text-[10.5px] uppercase tracking-widest font-bold text-muted-foreground">Quick actions</h3>
          {object.kind === "concept" ? (
            <Link
              to="/concepts/$conceptId"
              params={{ conceptId: object.id }}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-primary text-primary-foreground text-[12.5px] font-semibold hover:opacity-90"
            >
              Open concept page <ArrowRight className="size-4" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (typeof window === "undefined") return;
                window.dispatchEvent(new CustomEvent("anusandhan:open-object", { detail: object }));
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-primary text-primary-foreground text-[12.5px] font-semibold hover:opacity-90"
            >
              Open in workspace <ArrowRight className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (typeof window === "undefined") return;
              window.dispatchEvent(new CustomEvent("anusandhan:ask-raman", {
                detail: { prompt: `Explain "${object.title}" and how it connects to what I'm studying.` },
              }));
            }}
            className="ml-2 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-muted text-foreground text-[12.5px] font-semibold hover:bg-muted/70"
          >
            <Sparkles className="size-4" /> Ask Raman
          </button>
        </section>
      </div>
    </div>
  );
}

/* ────────── Build graph ────────── */

function buildGraph({
  objects, edges, focusById, kindFilters, riskFilters, query,
}: {
  objects: LearningObject[];
  edges: LearningEdge[];
  focusById: Map<string, FocusItem>;
  kindFilters: Set<string>;
  riskFilters: Set<string>;
  query: string;
}): { rfNodes: RFNode[]; rfEdges: RFEdge[] } {
  const q = query.trim().toLowerCase();
  const passesKind = (k: string) => kindFilters.size === 0 || kindFilters.has(k);
  const passesRisk = (r: string) => riskFilters.size === 0 || riskFilters.has(r);
  const passesQuery = (o: LearningObject) =>
    !q || o.title.toLowerCase().includes(q) || (o.chapter ?? "").toLowerCase().includes(q) || (o.subject ?? "").toLowerCase().includes(q);

  const kept = objects.filter((o) => {
    const risk = focusById.get(o.id)?.profile.risk ?? "unknown";
    return passesKind(o.kind) && passesRisk(risk) && passesQuery(o);
  });

  // Radial layout — cheap, deterministic, no external dep. Grouping by kind.
  const kinds = Array.from(new Set(kept.map((o) => o.kind)));
  const byKind = new Map<string, LearningObject[]>();
  for (const o of kept) {
    const arr = byKind.get(o.kind) ?? [];
    arr.push(o);
    byKind.set(o.kind, arr);
  }
  const rfNodes: RFNode[] = [];
  const ringRadius = 260;
  kinds.forEach((kind, ki) => {
    const group = byKind.get(kind) ?? [];
    const kAng = (ki / Math.max(1, kinds.length)) * Math.PI * 2;
    const kx = Math.cos(kAng) * ringRadius * 1.6;
    const ky = Math.sin(kAng) * ringRadius * 1.6;
    group.forEach((o, i) => {
      const focus = focusById.get(o.id);
      const risk = focus?.profile.risk ?? "unknown";
      const color = RISK_COLOR[risk];
      const mastery = focus?.profile.mastery ?? null;
      const size = 28 + Math.round((mastery ?? 0.3) * 20);
      const angle = (i / Math.max(1, group.length)) * Math.PI * 2;
      const r = ringRadius * (0.35 + 0.5 * Math.random());
      rfNodes.push({
        id: o.id,
        position: { x: kx + Math.cos(angle) * r, y: ky + Math.sin(angle) * r },
        data: {
          label: (
            <div className="flex items-center gap-1.5 max-w-[180px]">
              <span aria-hidden style={{ color }}>{KIND_ICON[o.kind] ?? "•"}</span>
              <span className="truncate text-[11px] font-semibold">{o.title}</span>
            </div>
          ),
          color,
        },
        style: {
          background: "hsl(var(--card))",
          border: `2px solid ${color}`,
          borderRadius: 12,
          padding: 6,
          width: 190,
          fontSize: 11,
          boxShadow: focus ? `0 0 0 3px ${color}22` : undefined,
        },
        // Keep the class hook available for future glow/pulse overlays.
        className: focus ? "kg-node kg-focus" : "kg-node",
      });
    });
  });

  const nodeIds = new Set(rfNodes.map((n) => n.id));
  const rfEdges: RFEdge[] = edges
    .filter((e) => nodeIds.has(e.sourceId) && nodeIds.has(e.targetId))
    .slice(0, 2000)
    .map((e) => ({
      id: e.id,
      source: e.sourceId,
      target: e.targetId,
      label: relationLabel(e.relationType),
      labelStyle: { fontSize: 10, fill: "hsl(var(--muted-foreground))" },
      labelBgStyle: { fill: "hsl(var(--background))" },
      style: { stroke: "hsl(var(--border))", strokeWidth: 1.2 },
      animated: false,
    }));

  return { rfNodes, rfEdges };
}

/* ────────── Small UI bits ────────── */

function FilterGroup({
  title, icon: Icon, options, selected, onToggle, swatch,
}: {
  title: string;
  icon: typeof Filter;
  options: { id: string; label: string }[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  swatch?: (id: string) => string;
}) {
  return (
    <section>
      <h3 className="mb-1.5 flex items-center gap-1.5 text-[10.5px] uppercase tracking-widest font-bold text-muted-foreground">
        <Icon className="size-3" /> {title}
      </h3>
      <ul className="flex flex-wrap gap-1">
        {options.map((o) => {
          const on = selected.has(o.id);
          return (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => onToggle(o.id)}
                aria-pressed={on}
                className={`inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11px] border transition ${
                  on ? "bg-primary text-primary-foreground border-primary" : "bg-muted/40 text-foreground/70 border-border hover:border-primary/50"
                }`}
              >
                {swatch && (
                  <span className="inline-block size-2 rounded-full" style={{ background: swatch(o.id) }} />
                )}
                {o.label}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Legend() {
  const entries: [MasteryProfile["risk"] | "unknown", string][] = [
    ["fresh", "Mastered"], ["stable", "Stable"], ["review", "Needs review"],
    ["high", "High risk"], ["critical", "Critical"], ["new", "New"],
  ];
  return (
    <section>
      <h3 className="mb-1.5 text-[10.5px] uppercase tracking-widest font-bold text-muted-foreground">Legend</h3>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
        {entries.map(([r, label]) => (
          <li key={r} className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-full" style={{ background: RISK_COLOR[r] }} />
            {label}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[10.5px] text-muted-foreground leading-snug">
        Node size = importance · border = mastery · color = risk.
      </p>
    </section>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex items-center h-5 px-2 rounded-full bg-muted text-foreground/80">{children}</span>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-muted/40 p-2">
      <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-heading text-[13px] font-bold">{value}</div>
    </div>
  );
}

function EmptyGraph() {
  return (
    <div className="h-full grid place-items-center text-center px-8">
      <div className="max-w-sm">
        <Network className="size-8 mx-auto text-muted-foreground" />
        <h2 className="mt-3 font-heading text-lg font-bold">Your graph is empty</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          As you take notes, generate flashcards and answer quizzes, every artifact
          becomes a node here — automatically linked into your learning graph.
        </p>
      </div>
    </div>
  );
}

function GraphError({ error }: { error: Error }) {
  return (
    <div className="p-8">
      <h1 className="font-heading text-lg font-bold">Graph failed to load</h1>
      <p className="mt-1 text-sm text-muted-foreground">{error.message}</p>
    </div>
  );
}

/* ────────── Utils ────────── */

function toggle(setter: (updater: (s: Set<string>) => Set<string>) => void, id: string) {
  setter((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
}

function pct(v: number | null | undefined): string {
  return v == null ? "—" : `${Math.round(v * 100)}%`;
}

function kindLabel(kind: LearningObjectKind | string): string {
  return String(kind).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function relationLabel(rel: RelationType | string): string {
  return String(rel).replace(/_/g, " ");
}
