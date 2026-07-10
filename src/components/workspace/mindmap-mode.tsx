/**
 * V7.3 Mind Map — interactive concept graph for the Study Workspace.
 *
 * React Flow (@xyflow/react) powers zoom/pan/mini-map/controls. Nodes are
 * typed learning objects (topic / concept / formula / example / question /
 * weak-topic / …) generated deterministically from the current chapter and
 * TopicWorkspace data. Layout is auto-computed as concentric rings, but any
 * manual dragging is remembered per-chapter in localStorage.
 *
 * Selecting a node broadcasts its context to Raman via a window CustomEvent
 * so no manual explanation is needed. Node actions (Explain, Flashcards,
 * Quiz, Ask Raman, Open Notes/PDF) run inline — students never leave the
 * mind map.
 *
 * Presentation only. When a real graph service ships, replace `buildGraph`
 * with a fetch call — the rendering surface does not need to change.
 */

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow, Background, Controls, MiniMap, ReactFlowProvider,
  useNodesState, useEdgesState, Handle, Position,
  type Node, type Edge, type NodeProps, type OnNodesChange,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Sparkles, MessageCircle, Layers, Target, BookOpen, FileText,
  Search, Wand2, X, Focus, Network,
} from "lucide-react";
import type { TopicWorkspace } from "@/lib/study-hub";
import type { WorkspaceTab } from "./study-workspace";

/* ────────── Types ────────── */

type MindMapNodeKind =
  | "topic" | "concept" | "subtopic" | "formula" | "definition"
  | "example" | "question" | "pyq" | "revision" | "weak";

type MindMapNodeData = {
  label: string;
  kind: MindMapNodeKind;
  detail?: string;
  [key: string]: unknown;
};

type FlowNode = Node<MindMapNodeData>;

/* ────────── Persistence ────────── */

const POS_KEY = "anusandhan.mindmap.positions";

function loadPositions(slug: string): Record<string, { x: number; y: number }> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(`${POS_KEY}:${slug}`);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}
function savePositions(slug: string, positions: Record<string, { x: number; y: number }>) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(`${POS_KEY}:${slug}`, JSON.stringify(positions)); } catch { /* ignore */ }
}

/* ────────── Graph builder (mock adapter) ────────── */

const KIND_STYLE: Record<MindMapNodeKind, { bg: string; ring: string; label: string }> = {
  topic:      { bg: "#1e1a17",             ring: "#1e1a17",             label: "Topic" },
  concept:    { bg: "#ffffff",             ring: "#e2d7c8",             label: "Concept" },
  subtopic:   { bg: "#fbf5ec",             ring: "#e7d9c3",             label: "Subtopic" },
  formula:    { bg: "#eef4ff",             ring: "#c7d7f5",             label: "Formula" },
  definition: { bg: "#f4f0ff",             ring: "#d5c7f5",             label: "Definition" },
  example:    { bg: "#f0faf1",             ring: "#c8e6cd",             label: "Example" },
  question:   { bg: "#fff8ec",             ring: "#f0d9a8",             label: "Question" },
  pyq:        { bg: "#fff1e6",             ring: "#f2c99a",             label: "PYQ" },
  revision:   { bg: "#f8f2fb",             ring: "#e2ccec",             label: "Revision" },
  weak:       { bg: "#fdecec",             ring: "#f2b8b8",             label: "Weak" },
};

type BuildInput = {
  chapter: { slug: string; label: string };
  subject?: string | null;
  data: TopicWorkspace | null;
};

function buildGraph({ chapter, subject, data }: BuildInput): { nodes: FlowNode[]; edges: Edge[] } {
  const nodes: FlowNode[] = [];
  const edges: Edge[] = [];
  const push = (id: string, kind: MindMapNodeKind, label: string, detail?: string) =>
    nodes.push({ id, position: { x: 0, y: 0 }, data: { label, kind, detail }, type: "mk" });
  const link = (source: string, target: string) =>
    edges.push({ id: `${source}->${target}`, source, target, animated: false, style: { stroke: "hsl(0 0% 60% / 0.55)", strokeWidth: 1.4 } });

  // Center.
  push("root", "topic", chapter.label, subject ?? undefined);

  // Major concept branches — deterministic scaffold covering the study cycle.
  const majors: Array<{ id: string; label: string; kind: MindMapNodeKind }> = [
    { id: "core",       label: "Core Concepts",     kind: "concept" },
    { id: "formulae",   label: "Key Formulae",      kind: "formula" },
    { id: "examples",   label: "Worked Examples",   kind: "example" },
    { id: "definitions",label: "Definitions",       kind: "definition" },
    { id: "questions",  label: "Practice",          kind: "question" },
    { id: "pyqs",       label: "PYQs",              kind: "pyq" },
    { id: "revision",   label: "Revision Plan",     kind: "revision" },
    { id: "weak",       label: "Weak Spots",        kind: "weak" },
  ];
  majors.forEach((m) => { push(m.id, m.kind, m.label); link("root", m.id); });

  // Subtopics under Core Concepts — reuse mistake chapters as approximate
  // concept labels, otherwise show scaffold placeholders.
  const mistakeConcepts = Array.from(
    new Set((data?.mistakes ?? []).map((m) => m.question_text.slice(0, 60)).filter(Boolean))
  ).slice(0, 6);
  const coreItems = mistakeConcepts.length
    ? mistakeConcepts
    : ["Fundamentals", "Definitions", "Applications", "Common pitfalls"];
  coreItems.forEach((label, i) => {
    const id = `core-${i}`;
    push(id, "subtopic", label);
    link("core", id);
  });

  // Formulae leaves — placeholders (real formulae land when a formula
  // service exists).
  ["Key relation 1", "Key relation 2", "Key relation 3"].forEach((l, i) => {
    const id = `formula-${i}`; push(id, "formula", l); link("formulae", id);
  });

  // Weak spots from real mistakes if any.
  (data?.mistakes ?? []).slice(0, 5).forEach((m, i) => {
    const id = `weak-${i}`;
    push(id, "weak", m.question_text.slice(0, 80), m.chapter ?? undefined);
    link("weak", id);
  });

  // Practice / PYQs from attempts count (approximate).
  const attempts = data?.attempts?.length ?? 0;
  push("practice-summary", "question", attempts ? `${attempts} attempts logged` : "Practice quiz", undefined);
  link("questions", "practice-summary");
  push("pyq-shelf", "pyq", "Curated PYQ shelf", undefined);
  link("pyqs", "pyq-shelf");

  // Revision cadence.
  push("rev-24h", "revision", "24-hour review"); link("revision", "rev-24h");
  push("rev-7d",  "revision", "7-day recall");   link("revision", "rev-7d");

  return { nodes, edges };
}

/* ────────── Layout (concentric rings) ────────── */

function radialLayout(nodes: FlowNode[], edges: Edge[]): FlowNode[] {
  const childrenOf = new Map<string, string[]>();
  edges.forEach((e) => {
    if (!childrenOf.has(e.source)) childrenOf.set(e.source, []);
    childrenOf.get(e.source)!.push(e.target);
  });
  const positioned = new Map<string, { x: number; y: number }>();
  positioned.set("root", { x: 0, y: 0 });

  const majors = childrenOf.get("root") ?? [];
  const RING = 320;
  majors.forEach((id, i) => {
    const a = (i / majors.length) * Math.PI * 2 - Math.PI / 2;
    positioned.set(id, { x: Math.cos(a) * RING, y: Math.sin(a) * RING });

    const leaves = childrenOf.get(id) ?? [];
    const parent = positioned.get(id)!;
    const spread = Math.PI / 3;
    leaves.forEach((leafId, j) => {
      const t = leaves.length === 1 ? 0 : (j / (leaves.length - 1) - 0.5) * spread;
      const angle = Math.atan2(parent.y, parent.x) + t;
      const r = RING + 260;
      positioned.set(leafId, { x: Math.cos(angle) * r, y: Math.sin(angle) * r });
    });
  });

  return nodes.map((n) => ({ ...n, position: positioned.get(n.id) ?? { x: 0, y: 0 } }));
}

/* ────────── Custom node ────────── */

const MK_NODE_WIDTH = 220;

function MKNode({ data, selected }: NodeProps) {
  const nodeData = data as MindMapNodeData;
  const style = KIND_STYLE[nodeData.kind];
  const isRoot = nodeData.kind === "topic";
  return (
    <div
      className={`mk-mm-node rounded-2xl px-4 py-3 transition ${selected ? "ring-2" : ""}`}
      style={{
        width: MK_NODE_WIDTH,
        background: style.bg,
        color: isRoot ? "#fff" : "var(--warm-ink)",
        border: `1px solid ${style.ring}`,
        boxShadow: selected
          ? "0 12px 32px -12px rgba(30,26,23,.35), 0 0 0 3px rgba(30,26,23,.12)"
          : "0 6px 16px -10px rgba(30,26,23,.25)",
      }}
    >
      <Handle type="target" position={Position.Top}   style={{ opacity: 0, pointerEvents: "none" }} />
      <div className="flex items-center justify-between gap-2">
        <span
          className="text-[10px] uppercase tracking-widest font-bold"
          style={{ color: isRoot ? "rgba(255,255,255,.7)" : "rgba(30,26,23,.55)" }}
        >
          {style.label}
        </span>
      </div>
      <div
        className="mt-1 font-heading text-[15px] font-semibold leading-tight"
        style={{ color: isRoot ? "#fff" : "var(--warm-ink)" }}
      >
        {nodeData.label}
      </div>
      {nodeData.detail && (
        <div
          className="mt-1 text-[11px] leading-snug line-clamp-2"
          style={{ color: isRoot ? "rgba(255,255,255,.7)" : "rgba(30,26,23,.6)" }}
        >
          {nodeData.detail}
        </div>
      )}
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0, pointerEvents: "none" }} />
    </div>
  );
}

const NODE_TYPES = { mk: MKNode };

/* ────────── Props ────────── */

export type MindMapModeProps = {
  chapter: { slug: string; label: string };
  data: TopicWorkspace | null;
  subject?: string | null;
  onSwitchTab?: (tab: WorkspaceTab) => void;
};

/* ────────── Root ────────── */

export const MindMapMode = memo(function MindMapMode(props: MindMapModeProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!mounted) {
    return (
      <div className="h-[70vh] rounded-3xl bg-white/50 border border-black/5 flex items-center justify-center text-[color:var(--warm-ink)]/50 text-sm">
        Loading mind map…
      </div>
    );
  }
  return (
    <ReactFlowProvider>
      <MindMapCanvas {...props} />
    </ReactFlowProvider>
  );
});

function MindMapCanvas({ chapter, data, subject, onSwitchTab }: MindMapModeProps) {
  const graph = useMemo(() => {
    const { nodes, edges } = buildGraph({ chapter, subject, data });
    const laid = radialLayout(nodes, edges);
    const stored = loadPositions(chapter.slug);
    return {
      nodes: laid.map((n) => stored[n.id] ? { ...n, position: stored[n.id] } : n),
      edges,
    };
  }, [chapter.slug, chapter.label, subject, data]);

  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>(graph.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(graph.edges);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const rf = useReactFlow();

  // Rebuild on chapter change.
  useEffect(() => {
    setNodes(graph.nodes);
    setEdges(graph.edges);
    setSelectedId(null);
  }, [graph.nodes, graph.edges, setNodes, setEdges]);

  // Persist manual positions (debounced via requestAnimationFrame batching).
  const persistTimer = useRef<number | null>(null);
  const handleNodesChange: OnNodesChange<FlowNode> = useCallback((changes) => {
    onNodesChange(changes);
    if (changes.some((c) => c.type === "position")) {
      if (persistTimer.current) window.clearTimeout(persistTimer.current);
      persistTimer.current = window.setTimeout(() => {
        setNodes((prev) => {
          const map: Record<string, { x: number; y: number }> = {};
          prev.forEach((n) => { map[n.id] = n.position; });
          savePositions(chapter.slug, map);
          return prev;
        });
      }, 250);
    }
  }, [chapter.slug, onNodesChange, setNodes]);

  // Search: highlight matches and jump to the first.
  useEffect(() => {
    const q = query.trim().toLowerCase();
    setNodes((prev) => prev.map((n) => {
      const match = q.length > 0 && (n.data.label ?? "").toLowerCase().includes(q);
      return {
        ...n,
        style: match ? { ...(n.style ?? {}), filter: "drop-shadow(0 0 0 rgba(0,0,0,0))" } : (n.style ?? {}),
        className: match ? "mk-mm-match" : "",
      };
    }));
    if (q) {
      const hit = nodes.find((n) => (n.data.label ?? "").toLowerCase().includes(q));
      if (hit) rf.setCenter(hit.position.x + MK_NODE_WIDTH / 2, hit.position.y + 40, { zoom: 1.1, duration: 400 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedId) ?? null,
    [nodes, selectedId],
  );

  // Broadcast the current node context to Raman.
  useEffect(() => {
    if (typeof window === "undefined" || !selectedNode) return;
    window.dispatchEvent(new CustomEvent("anusandhan:mindmap-focus", {
      detail: { label: selectedNode.data.label, kind: selectedNode.data.kind, chapter: chapter.label },
    }));
  }, [selectedNode, chapter.label]);

  const askRaman = useCallback((prompt: string) => {
    if (typeof window === "undefined") return;
    onSwitchTab?.("notes"); // ensure right panel is visible on narrow layouts
    window.dispatchEvent(new CustomEvent("anusandhan:ask-raman", { detail: { prompt } }));
  }, [onSwitchTab]);

  const fitAll = useCallback(() => rf.fitView({ duration: 500, padding: 0.2 }), [rf]);

  return (
    <div className="relative h-[calc(100vh-260px)] min-h-[520px] rounded-3xl overflow-hidden border border-black/5 bg-[color:var(--warm-bg)]"
      style={{ boxShadow: "var(--mk-shadow-1)" }}
    >
      {/* Toolbar */}
      <div className="absolute z-10 top-3 left-3 right-3 flex items-center gap-2 flex-wrap">
        <label className="flex-1 min-w-[220px] max-w-[380px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[color:var(--warm-ink)]/50" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search nodes…"
            className="w-full h-10 pl-10 pr-3 rounded-full bg-white border border-black/5 text-[13px] outline-none focus:ring-2 focus:ring-[color:var(--warm-ink)]/20"
            style={{ boxShadow: "var(--mk-shadow-1)" }}
            aria-label="Search mind map nodes"
          />
        </label>
        <button
          type="button"
          onClick={fitAll}
          className="mk-press h-10 px-4 rounded-full bg-white border border-black/5 text-[13px] font-semibold inline-flex items-center gap-2"
          style={{ boxShadow: "var(--mk-shadow-1)" }}
        >
          <Focus className="size-4" /> Fit view
        </button>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={handleNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={NODE_TYPES}
        onNodeClick={(_, n) => setSelectedId(n.id)}
        onPaneClick={() => setSelectedId(null)}
        fitView
        proOptions={{ hideAttribution: true }}
        minZoom={0.3}
        maxZoom={2}
        defaultEdgeOptions={{ type: "default" }}
      >
        <Background color="hsl(30 20% 70% / 0.35)" gap={28} size={1.4} />
        <Controls
          className="!bg-white !border !border-black/5 !rounded-2xl !shadow-md !overflow-hidden"
          showInteractive={false}
        />
        <MiniMap
          nodeColor={(n) => KIND_STYLE[(n.data as MindMapNodeData)?.kind ?? "concept"]?.bg ?? "#fff"}
          maskColor="rgba(30,26,23,0.08)"
          className="!bg-white/90 !border !border-black/5 !rounded-2xl"
          pannable
          zoomable
        />
      </ReactFlow>

      {/* Inspector */}
      {selectedNode && (
        <div
          role="dialog"
          aria-label={`Actions for ${selectedNode.data.label}`}
          className="absolute z-10 bottom-4 right-4 w-[320px] rounded-3xl bg-white border border-black/5 p-5"
          style={{ boxShadow: "var(--mk-shadow-2, 0 20px 60px -20px rgba(30,26,23,.35))" }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
                {KIND_STYLE[selectedNode.data.kind].label}
              </div>
              <div className="mt-1 font-heading text-[16px] font-bold text-[color:var(--warm-ink)] leading-tight">
                {selectedNode.data.label}
              </div>
              {selectedNode.data.detail && (
                <div className="mt-1 text-[12px] text-[color:var(--warm-ink)]/65 line-clamp-3">
                  {selectedNode.data.detail}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="mk-press size-8 grid place-items-center rounded-full text-[color:var(--warm-ink)]/60 hover:bg-black/5"
              aria-label="Close inspector"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <InspectorAction icon={Sparkles} label="Explain" onClick={() =>
              askRaman(`Explain "${selectedNode.data.label}" in the context of ${chapter.label}. Keep it clear and exam-focused.`)
            } />
            <InspectorAction icon={Wand2} label="Summary" onClick={() =>
              askRaman(`Give me a crisp 4-bullet summary of "${selectedNode.data.label}" for ${chapter.label}.`)
            } />
            <InspectorAction icon={Layers} label="Flashcards" onClick={() =>
              askRaman(`Create 5 Q/A flashcards for "${selectedNode.data.label}" from ${chapter.label}. Return a markdown table with columns Q and A.`)
            } />
            <InspectorAction icon={Target} label="Quiz" onClick={() =>
              askRaman(`Generate 5 exam-style MCQs on "${selectedNode.data.label}" from ${chapter.label}, with answers and one-line explanations.`)
            } />
            <InspectorAction icon={MessageCircle} label="Ask Raman" onClick={() =>
              askRaman(`I want to understand "${selectedNode.data.label}" better. Where should I start?`)
            } />
            <InspectorAction icon={BookOpen} label="Open Notes" onClick={() => onSwitchTab?.("notes")} />
            <InspectorAction icon={FileText} label="Open PDF"   onClick={() => onSwitchTab?.("pdf")} />
            <InspectorAction icon={Network}  label="Related"    onClick={fitAll} />
          </div>
        </div>
      )}

      {/* Component-local styles for search highlight. */}
      <style>{`
        .mk-mm-match .mk-mm-node {
          outline: 3px solid rgba(234, 179, 8, 0.55);
          outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          .react-flow__node, .react-flow__edge { transition: none !important; }
        }
      `}</style>
    </div>
  );
}

function InspectorAction({
  icon: Icon, label, onClick,
}: { icon: typeof Sparkles; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mk-press inline-flex items-center gap-2 h-9 px-3 rounded-full bg-[color:var(--warm-ink)]/6 hover:bg-[color:var(--warm-ink)]/12 text-[12px] font-semibold text-[color:var(--warm-ink)] transition"
    >
      <Icon className="size-3.5" strokeWidth={2.4} />
      {label}
    </button>
  );
}
