import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  Network, Plus, Search, Pin, Folder, Star, Trash2, Copy, Archive,
  Download, Share2, Maximize2, Minimize2, ZoomIn, ZoomOut, RotateCcw,
  Undo2, Redo2, Wand2, Sparkles, FileText, Layers, BookOpenCheck, CalendarRange,
  Upload, Image as ImageIcon, MessageSquare, Brain, GitBranch, Workflow,
  Network as RadialIcon, ListTree, BookOpen, Lightbulb, Map as MapIcon,
  ChevronRight, ChevronDown, Bookmark, CheckCircle2, RefreshCw, Tag,
  Palette, Eye, EyeOff, Filter, Printer, FileDown, Link2, MoreHorizontal,
  Edit3, X, Move, ZoomIn as ZoomInIcon, Flame,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { RamanRecommends } from "@/components/ai/shared/raman-recommends";
import { recordLearningEvent, syncMissionProgress } from "@/lib/learning-engine";
import { toast } from "sonner";
import { buildMindMapPDF } from "@/lib/pdf";
import { useStudioHandoff } from "@/components/ai/shared/use-studio-handoff";
import {
  MindMapsIntegration,
  useMindMapShortcuts,
  type AnyNode,
} from "@/components/mind-maps/v3/integration";
import { useMindMapSelection } from "@/hooks/mind-maps/use-mind-map-selection";
import { HEATMAP, tierFromMemory } from "@/lib/mind-maps/v3/heatmap";
import {
  seedMasteryIfEmpty, summariseMastery, type MasterySummary,
} from "@/lib/mind-maps/v3/mastery-store";
import { deriveAutoCrossLinks } from "@/lib/mind-maps/v3/cross-links-auto";
import type { CrossLink, MasteryTier } from "@/lib/mind-maps/v3/types";
import { HeatmapLegend } from "@/components/mind-maps/v3/heatmap-legend";
import { MindMapStatusPill } from "@/components/mind-maps/v3/status-pill";

import { FloatingFocusButton } from "@/lib/focus-mode";
import { LivingGraphHero } from "@/components/mind-maps/hero/LivingGraphHero";
import {
  StudioHeroShell,
  StudioStatChip,
  StudioContextLine,
  StudioRailSection,
  StudioRailItem,
} from "@/components/studio-hero";
import { totalMapsCreated, recentMaps, revisionDueMaps, weakestMap } from "@/lib/mind-maps/integration/registry";
import { Network as NetIcon, Flame as FlameIcon, RefreshCw as RefreshIcon, Sparkles as SparklesIcon } from "lucide-react";
export const Route = createFileRoute("/_authenticated/mind-maps")({
  head: () => ({
    meta: [
      { title: "Mind Maps — Anusandhan" },
      { name: "description", content: "Turn any topic into a beautiful, exam-focused network of connected ideas." },
    ],
  }),
  component: MindMapsStudio,
});

// ---------- Heatmap tint tables (colour-only, no layout impact) -----------
const HEATMAP_HALO: Record<MasteryTier, string> = {
  mastered:  "0 0 0 3px rgba(16,185,129,.28)",
  review:    "0 0 0 3px rgba(245,158,11,.28)",
  weak:      "0 0 0 3px rgba(249,115,22,.30)",
  forgotten: "0 0 0 3px rgba(244,63,94,.32)",
  unseen:    "0 0 0 1px rgba(148,163,184,.20)",
};
const HEATMAP_STROKE: Record<MasteryTier, string> = {
  mastered:  "rgb(16 185 129)",
  review:    "rgb(245 158 11)",
  weak:      "rgb(249 115 22)",
  forgotten: "rgb(244 63 94)",
  unseen:    "rgb(148 163 184)",
};
const HEATMAP_DOT: Record<MasteryTier, string> = {
  mastered:  "#10b981",
  review:    "#f59e0b",
  weak:      "#f97316",
  forgotten: "#f43f5e",
  unseen:    "#94a3b8",
};


// ---------- Types ----------
type NodeType =
  | "topic" | "subtopic" | "definition" | "formula" | "important"
  | "example" | "diagram" | "image" | "question" | "revision"
  | "trick" | "mistake";

type MapLayout =
  | "tree" | "radial" | "flowchart" | "process"
  | "concept" | "hierarchy" | "brainstorm" | "chapter";

type MindNode = {
  id: string;
  title: string;
  type: NodeType;
  color: string;
  icon?: string;
  children: MindNode[];
  collapsed?: boolean;
  learned?: boolean;
  bookmarked?: boolean;
  revise?: boolean;
  notes?: string;
  attachments?: { kind: "flashcard" | "quiz" | "note" | "plan" | "tutor"; label: string }[];
};

type MindMap = {
  id: string;
  title: string;
  layout: MapLayout;
  theme: string;
  root: MindNode;
  folderId?: string | null;
  pinned?: boolean;
  favorite?: boolean;
  archived?: boolean;
  createdAt: number;
  updatedAt: number;
  views: number;
  studyMinutes: number;
};

type FolderRec = { id: string; name: string };

// ---------- Constants ----------
const NODE_TYPES: { value: NodeType; label: string; icon: any; color: string }[] = [
  { value: "topic",      label: "Core Topic",       icon: Brain,       color: "#0f172a" },
  { value: "subtopic",   label: "Subtopic",         icon: GitBranch,   color: "#0ea5e9" },
  { value: "definition", label: "Definition",       icon: BookOpen,    color: "#2563eb" },
  { value: "formula",    label: "Formula",          icon: Sparkles,    color: "#10b981" },
  { value: "example",    label: "Example",          icon: Lightbulb,   color: "#eab308" },
  { value: "important",  label: "Important",        icon: Star,        color: "#ef4444" },
  { value: "question",   label: "PYQ",              icon: MessageSquare, color: "#f97316" },
  { value: "trick",      label: "Mnemonic",         icon: Lightbulb,   color: "#14b8a6" },
  { value: "mistake",    label: "Common Mistake",   icon: X,           color: "#f43f5e" },
  { value: "revision",   label: "Revision",         icon: RefreshCw,   color: "#06b6d4" },
  { value: "diagram",    label: "Diagram",          icon: MapIcon,     color: "#0d9488" },
  { value: "image",      label: "Image",            icon: ImageIcon,   color: "#0891b2" },
];

const LAYOUTS: { value: MapLayout; label: string; icon: any; emoji: string }[] = [
  { value: "tree", label: "Classic Tree", icon: ListTree, emoji: "🌳" },
  { value: "radial", label: "Radial", icon: RadialIcon, emoji: "🕸" },
  { value: "flowchart", label: "Flowchart", icon: Workflow, emoji: "📊" },
  { value: "process", label: "Process Flow", icon: GitBranch, emoji: "🔄" },
  { value: "concept", label: "Concept Map", icon: Network, emoji: "📚" },
  { value: "hierarchy", label: "Hierarchy", icon: ListTree, emoji: "🧬" },
  { value: "brainstorm", label: "Brainstorm", icon: Brain, emoji: "🧠" },
  { value: "chapter", label: "Chapter Summary", icon: BookOpen, emoji: "📖" },
];

const SOURCES = [
  { key: "topic", label: "Manual Topic", icon: Edit3 },
  { key: "pdf", label: "Upload PDF", icon: FileText },
  { key: "image", label: "Upload Image", icon: ImageIcon },
  { key: "notes", label: "Notes", icon: FileText },
  { key: "flashcards", label: "Flashcards", icon: Layers },
  { key: "quiz", label: "Quiz Results", icon: BookOpenCheck },
  { key: "tutor", label: "Raman Tutor Chat", icon: MessageSquare },
  { key: "subject", label: "Entire Subject", icon: BookOpen },
];

type ThemeStyle = {
  id: string;
  name: string;
  colors: string[];       // depth palette for edges + accents
  bg: string;             // canvas background (CSS)
  grid: "dots" | "grid" | "paper" | "none";
  gridColor: string;
  nodeBg: string;         // node card background
  nodeText: string;       // node text color
  nodeShadow: string;     // node card shadow
  edgeOpacity: number;
};

const THEMES: ThemeStyle[] = [
  { id: "classic",   name: "Classic",   colors: ["#0f172a", "#2563eb", "#0ea5e9", "#14b8a6", "#10b981"],
    bg: "linear-gradient(180deg, #fdfbf5 0%, #f7f3ea 100%)", grid: "dots", gridColor: "#d6cdb8",
    nodeBg: "#ffffff", nodeText: "#0f172a", nodeShadow: "0 6px 18px -8px rgba(15,23,42,.18)", edgeOpacity: 0.55 },
  { id: "notebook",  name: "Notebook",  colors: ["#0f172a", "#1e40af", "#0891b2", "#0d9488", "#059669"],
    bg: "linear-gradient(180deg, #fffef8 0%, #fff9e6 100%)", grid: "paper", gridColor: "#f0d78c",
    nodeBg: "#fffdf5", nodeText: "#1c1917", nodeShadow: "0 4px 14px -6px rgba(120,90,20,.22)", edgeOpacity: 0.6 },
  { id: "blueprint", name: "Blueprint", colors: ["#f8fafc", "#67e8f9", "#38bdf8", "#22d3ee", "#5eead4"],
    bg: "linear-gradient(180deg, #0b2242 0%, #0a1a34 100%)", grid: "grid", gridColor: "rgba(147,197,253,.18)",
    nodeBg: "rgba(15,42,80,.85)", nodeText: "#e0f2fe", nodeShadow: "0 8px 24px -8px rgba(56,189,248,.35)", edgeOpacity: 0.75 },
  { id: "minimal",   name: "Minimal",   colors: ["#0a0a0a", "#404040", "#737373", "#a3a3a3", "#d4d4d4"],
    bg: "#fafaf9", grid: "none", gridColor: "transparent",
    nodeBg: "#ffffff", nodeText: "#0a0a0a", nodeShadow: "0 2px 8px -2px rgba(0,0,0,.08)", edgeOpacity: 0.5 },
  { id: "exam",      name: "Exam",      colors: ["#7c2d12", "#dc2626", "#ea580c", "#f59e0b", "#eab308"],
    bg: "linear-gradient(180deg, #fefaf0 0%, #fef3c7 100%)", grid: "dots", gridColor: "#fcd34d",
    nodeBg: "#ffffff", nodeText: "#451a03", nodeShadow: "0 6px 18px -8px rgba(180,83,9,.25)", edgeOpacity: 0.65 },
  { id: "dark",      name: "Dark",      colors: ["#f1f5f9", "#60a5fa", "#34d399", "#fbbf24", "#fb7185"],
    bg: "linear-gradient(180deg, #0f172a 0%, #020617 100%)", grid: "dots", gridColor: "rgba(148,163,184,.2)",
    nodeBg: "rgba(30,41,59,.9)", nodeText: "#f1f5f9", nodeShadow: "0 8px 24px -6px rgba(0,0,0,.6)", edgeOpacity: 0.7 },
  { id: "sketch",    name: "Sketch",    colors: ["#1c1917", "#78716c", "#a8a29e", "#d6d3d1", "#e7e5e4"],
    bg: "#fdfcf9", grid: "paper", gridColor: "#e7e5e4",
    nodeBg: "#ffffff", nodeText: "#1c1917", nodeShadow: "0 3px 10px -3px rgba(28,25,23,.14)", edgeOpacity: 0.85 },
  { id: "glass",     name: "Glass",     colors: ["#0f172a", "#0369a1", "#0d9488", "#059669", "#65a30d"],
    bg: "linear-gradient(135deg, #ecfeff 0%, #ffffff 40%, #f0fdfa 100%)", grid: "none", gridColor: "transparent",
    nodeBg: "rgba(255,255,255,.72)", nodeText: "#0f172a", nodeShadow: "0 10px 30px -12px rgba(2,132,199,.25)", edgeOpacity: 0.5 },
];


const STORAGE_KEY = "anusandhan.mindmaps.v1";
const FOLDER_KEY = "anusandhan.mindmaps.folders.v1";

// ---------- Helpers ----------
const uid = () => Math.random().toString(36).slice(2, 10);

function makeNode(title: string, type: NodeType = "subtopic", color = "#0ea5e9"): MindNode {
  return { id: uid(), title, type, color, children: [] };
}

function seedMap(title: string, layout: MapLayout, theme: string): MindMap {
  const t = THEMES.find((x) => x.id === theme) ?? THEMES[0];
  const root: MindNode = {
    id: uid(),
    title,
    type: "topic",
    color: t.colors[0],
    children: [
      {
        id: uid(), title: "Key Concepts", type: "subtopic", color: t.colors[1], children: [
          { ...makeNode("Definition", "definition", t.colors[2]) },
          { ...makeNode("Core Principles", "important", t.colors[2]) },
        ],
      },
      {
        id: uid(), title: "Formulas", type: "subtopic", color: t.colors[1], children: [
          { ...makeNode("Main Formula", "formula", t.colors[3]) },
        ],
      },
      {
        id: uid(), title: "Examples", type: "subtopic", color: t.colors[1], children: [
          { ...makeNode("Worked Example", "example", t.colors[3]) },
        ],
      },
      {
        id: uid(), title: "Revision", type: "subtopic", color: t.colors[1], children: [
          { ...makeNode("Memory Trick", "trick", t.colors[2]) },
          { ...makeNode("Common Mistakes", "mistake", t.colors[3]) },
        ],
      },
    ],
  };
  return {
    id: uid(), title, layout, theme,
    root, createdAt: Date.now(), updatedAt: Date.now(),
    views: 0, studyMinutes: 0,
  };
}

function loadMaps(): MindMap[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
}
function saveMaps(m: MindMap[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(m));
}
function loadFolders(): FolderRec[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(FOLDER_KEY) || "[]"); } catch { return []; }
}
function saveFolders(f: FolderRec[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(FOLDER_KEY, JSON.stringify(f));
}

function walk(n: MindNode, fn: (n: MindNode, parent: MindNode | null) => void, parent: MindNode | null = null) {
  fn(n, parent);
  n.children.forEach((c) => walk(c, fn, n));
}
function countNodes(n: MindNode): number {
  return 1 + n.children.reduce((s, c) => s + countNodes(c), 0);
}
function updateNode(root: MindNode, id: string, fn: (n: MindNode) => MindNode): MindNode {
  if (root.id === id) return fn({ ...root });
  return { ...root, children: root.children.map((c) => updateNode(c, id, fn)) };
}
function removeNode(root: MindNode, id: string): MindNode {
  return {
    ...root,
    children: root.children.filter((c) => c.id !== id).map((c) => removeNode(c, id)),
  };
}
function duplicateNode(n: MindNode): MindNode {
  return { ...n, id: uid(), children: n.children.map(duplicateNode) };
}
function findNode(root: MindNode, id: string): MindNode | null {
  if (root.id === id) return root;
  for (const c of root.children) {
    const f = findNode(c, id);
    if (f) return f;
  }
  return null;
}

// ---------- Main ----------
// ---------- Living hero wrapper (uses shared studio-hero primitives) ----------
function MindMapsLivingHero({
  all,
  onCreate,
  onCreateWith,
}: {
  all: MindMap[];
  onCreate: () => void;
  onCreateWith: (title: string, layout: MapLayout) => void;
}) {
  const totalRegistered = totalMapsCreated();
  const localMapCount = all.length;
  const mapsCount = Math.max(totalRegistered, localMapCount);

  // Approximate mastered concepts from the local library (mastered flags on nodes).
  const masteredConcepts = useMemo(() => {
    let n = 0;
    all.forEach((m) => walk(m.root, (node) => { if (node.learned) n += 1; }));
    return n;
  }, [all]);

  const dueForRevision = useMemo(() => {
    // Prefer registry signal; fall back to local `revise` flags.
    const registry = revisionDueMaps(50).length;
    if (registry > 0) return registry;
    let n = 0;
    all.forEach((m) => walk(m.root, (node) => { if (node.revise) n += 1; }));
    return n;
  }, [all]);

  const weakest = weakestMap();
  const recents = recentMaps(4);
  const contextTitle = weakest?.title ?? recents[0]?.title ?? all[0]?.title ?? null;

  return (
    <StudioHeroShell
      kicker="Mind Maps · Studio"
      title="A living map of everything you're learning."
      subtitle="Turn any topic into a visual network of connected ideas — hierarchical, exam-focused, and ready to become notes, flashcards or a quiz in one tap."
      contextLine={
        contextTitle ? (
          <StudioContextLine
            prefix={weakest ? "Weakest map" : "Continue"}
            value={contextTitle}
            icon={weakest ? <FlameIcon className="h-3.5 w-3.5" /> : <SparklesIcon className="h-3.5 w-3.5" />}
          />
        ) : null
      }
      stats={
        <>
          <StudioStatChip icon={NetIcon} value={mapsCount} label={mapsCount === 1 ? "map" : "maps"} />
          <StudioStatChip icon={SparklesIcon} value={masteredConcepts} label="concepts mastered" tone="success" />
          <StudioStatChip icon={RefreshIcon} value={dueForRevision} label="due for revision" tone="warning" />
        </>
      }
      leftRail={
        <StudioRailSection title="Start from">
          {SOURCES.slice(0, 5).map((s) => (
            <StudioRailItem
              key={s.key}
              icon={<s.icon className="h-3.5 w-3.5" />}
              label={s.label}
              onClick={onCreate}
            />
          ))}
        </StudioRailSection>
      }
      rightRail={
        recents.length ? (
          <StudioRailSection title="Recent maps">
            {recents.map((r) => (
              <StudioRailItem
                key={r.mapId}
                label={r.title}
                meta={r.mastery != null ? `${Math.round(r.mastery * 100)}%` : undefined}
                onClick={onCreate}
              />
            ))}
          </StudioRailSection>
        ) : (
          <StudioRailSection title="Quick templates">
            <StudioRailItem label="Classic tree" onClick={() => onCreateWith("New topic", "tree")} />
            <StudioRailItem label="Radial map" onClick={() => onCreateWith("New topic", "radial")} />
            <StudioRailItem label="Flowchart" onClick={() => onCreateWith("New topic", "flowchart")} />
            <StudioRailItem label="Concept map" onClick={() => onCreateWith("New topic", "concept")} />
          </StudioRailSection>
        )
      }
      stage={
        <LivingGraphHero
          onGenerate={(topic) => onCreateWith(topic, "radial")}
          onOpenLibrary={onCreate}
        />
      }
    />
  );
}

function MindMapsStudio() {
  const [maps, setMaps] = useState<MindMap[]>([]);
  const [folders, setFolders] = useState<FolderRec[]>([]);
  const [view, setView] = useState<"library" | "create" | "editor">("library");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"recent" | "name" | "nodes">("recent");
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    setMaps(loadMaps());
    setFolders(loadFolders());
  }, []);
  useEffect(() => { saveMaps(maps); }, [maps]);
  useEffect(() => { saveFolders(folders); }, [folders]);

  // Phase 4.3 — consume PDF selection handoff: seed a new map with the topic.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { consumeSeed, seedTopic } = await import("@/lib/pdf-handoff");
      const seed = consumeSeed("mindmap");
      if (!seed || cancelled) return;
      const title = seedTopic(seed);
      const m = seedMap(title, "radial", "classic");
      setMaps((x) => [m, ...x]);
      setActiveId(m.id);
      setView("editor");
      toast.success(`Mind map seeded from "${seed.docTitle}".`);
    })();
    return () => { cancelled = true; };
  }, []);

  // Universal LearningContext handoff — auto-seed a new map from the topic.
  const handoff = useStudioHandoff({
    source: "mindmap",
    onContext: (ctx) => {
      const m = seedMap(ctx.topic, "radial", "classic");
      setMaps((x) => [m, ...x]);
      setActiveId(m.id);
      setView("editor");
    },
  });


  const active = maps.find((m) => m.id === activeId) ?? null;

  const filtered = useMemo(() => {
    let list = maps.filter((m) => !!m.archived === showArchived);
    if (activeFolderId) list = list.filter((m) => m.folderId === activeFolderId);
    if (query) list = list.filter((m) => m.title.toLowerCase().includes(query.toLowerCase()));
    list.sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      if (sort === "name") return a.title.localeCompare(b.title);
      if (sort === "nodes") return countNodes(b.root) - countNodes(a.root);
      return b.updatedAt - a.updatedAt;
    });
    return list;
  }, [maps, activeFolderId, query, sort, showArchived]);

  function createMap(title: string, layout: MapLayout, theme: string, preRoot?: MindNode) {
    const m = seedMap(title, layout, theme);
    if (preRoot) m.root = preRoot;
    if (activeFolderId) m.folderId = activeFolderId;
    setMaps((x) => [m, ...x]);
    setActiveId(m.id);
    setView("editor");
    toast.success("Mind map created");
  }

  function updateMap(id: string, patch: Partial<MindMap>) {
    setMaps((x) => x.map((m) => m.id === id ? { ...m, ...patch, updatedAt: Date.now() } : m));
  }
  function deleteMap(id: string) {
    setMaps((x) => x.filter((m) => m.id !== id));
    if (activeId === id) { setActiveId(null); setView("library"); }
    toast.success("Mind map deleted");
  }
  function duplicateMap(id: string) {
    const m = maps.find((x) => x.id === id);
    if (!m) return;
    const copy: MindMap = { ...m, id: uid(), title: m.title + " (copy)", root: duplicateNode(m.root), createdAt: Date.now(), updatedAt: Date.now(), pinned: false };
    setMaps((x) => [copy, ...x]);
    toast.success("Duplicated");
  }

  return (
    <AppShell>
      <PageCanvas>
      <FloatingFocusButton module="mindmap" />
      {handoff.banner}
      {view === "library" && (
        <LibraryView
          maps={filtered} all={maps} folders={folders}
          activeFolderId={activeFolderId} setActiveFolderId={setActiveFolderId}
          query={query} setQuery={setQuery}
          sort={sort} setSort={setSort}
          showArchived={showArchived} setShowArchived={setShowArchived}
          onOpen={(id: string) => { setActiveId(id); setView("editor"); updateMap(id, { views: (maps.find(m => m.id === id)?.views ?? 0) + 1 }); }}
          onCreate={() => setView("create")}
          onCreateWith={(title: string, layout: MapLayout) => createMap(title, layout, "classic")}
          updateMap={updateMap} deleteMap={deleteMap} duplicateMap={duplicateMap}
          onAddFolder={(name: string) => setFolders((f) => [...f, { id: uid(), name }])}
          onDeleteFolder={(id: string) => { setFolders((f) => f.filter(x => x.id !== id)); setMaps(m => m.map(x => x.folderId === id ? { ...x, folderId: null } : x)); }}
        />
      )}
      {view !== "library" && (
        <div className="mb-4">
          <button onClick={() => setView("library")} className="px-3 py-1.5 rounded-xl border border-border/70 text-sm font-medium hover:bg-muted/50">
            ← All mind maps
          </button>
        </div>
      )}
      {view === "create" && (
        <CreateView onCreate={createMap} onCancel={() => setView("library")} />
      )}
      {view === "editor" && active && (
        <EditorView
          map={active}
          onChange={(patch) => updateMap(active.id, patch)}
          onClose={() => setView("library")}
        />
      )}
      <RamanRecommends
        items={[
          { key: "notes", icon: "📝", label: "Generate notes", sub: "Turn the map into notes", to: "/notes/workspace" },
          { key: "quiz", icon: "🧠", label: "Quiz on this topic", sub: "Test the branches", to: "/ai/quiz-studio" },
          { key: "flash", icon: "🗂", label: "Flashcards", sub: "Memorize the nodes", to: "/ai/flashcards-studio" },
          { key: "tutor", icon: "💬", label: "Ask Raman", sub: "Explain a branch", to: "/ai/nova" },
        ]}
      />
          </PageCanvas>
    </AppShell>
  );
}



// ---------- Library ----------
const SOURCE_CARDS: { key: string; icon: string; label: string; sub: string; tint: string; ring: string }[] = [
  { key: "topic", icon: "✏️", label: "Any topic", sub: "Type a subject and go", tint: "bg-amber-50", ring: "ring-amber-200/70" },
  { key: "pdf", icon: "📘", label: "From PDF", sub: "Book, notes, past paper", tint: "bg-sky-50", ring: "ring-sky-200/70" },
  { key: "notes", icon: "📄", label: "From notes", sub: "Your own notes library", tint: "bg-emerald-50", ring: "ring-emerald-200/70" },
  { key: "quiz", icon: "🎯", label: "From quiz", sub: "Turn attempts into a map", tint: "bg-orange-50", ring: "ring-orange-200/70" },
  { key: "flashcards", icon: "🃏", label: "From flashcards", sub: "Visualise your deck", tint: "bg-rose-50", ring: "ring-rose-200/70" },
  { key: "subject", icon: "📚", label: "From chapter", sub: "Full chapter, one map", tint: "bg-cyan-50", ring: "ring-cyan-200/70" },
];

const CATEGORY_CHIPS = [
  { label: "Science", tint: "bg-sky-100 text-sky-800" },
  { label: "Math", tint: "bg-orange-100 text-orange-800" },
  { label: "History", tint: "bg-amber-100 text-amber-900" },
  { label: "Programming", tint: "bg-cyan-100 text-cyan-800" },
  { label: "Biology", tint: "bg-emerald-100 text-emerald-800" },
  { label: "UPSC", tint: "bg-rose-100 text-rose-800" },
  { label: "RPSC", tint: "bg-pink-100 text-pink-800" },
  { label: "Medical", tint: "bg-teal-100 text-teal-800" },
  { label: "Engineering", tint: "bg-indigo-100 text-indigo-800" },
  { label: "AI", tint: "bg-yellow-100 text-yellow-900" },
  { label: "Custom", tint: "bg-neutral-100 text-neutral-800" },
];

const TEMPLATES: { key: string; title: string; sub: string; layout: MapLayout; accent: string }[] = [
  { key: "concept", title: "Concept Map", sub: "Connect ideas naturally", layout: "concept", accent: "#0ea5e9" },
  { key: "chapter", title: "Chapter Summary", sub: "One chapter at a glance", layout: "chapter", accent: "#10b981" },
  { key: "cause", title: "Cause & Effect", sub: "Trace why things happen", layout: "flowchart", accent: "#f97316" },
  { key: "timeline", title: "Timeline", sub: "Events in order", layout: "process", accent: "#eab308" },
  { key: "compare", title: "Comparison", sub: "Side by side thinking", layout: "hierarchy", accent: "#14b8a6" },
  { key: "flow", title: "Flowchart", sub: "Step by step logic", layout: "flowchart", accent: "#06b6d4" },
  { key: "decision", title: "Decision Tree", sub: "If this, then that", layout: "hierarchy", accent: "#ef4444" },
  { key: "problem", title: "Problem Solving", sub: "Break it down", layout: "radial", accent: "#6366f1" },
  { key: "revision", title: "Exam Revision", sub: "Last-mile ready", layout: "radial", accent: "#ec4899" },
  { key: "palace", title: "Memory Palace", sub: "Anchors + associations", layout: "brainstorm", accent: "#84cc16" },
];

function KnowledgeTreeIllustration() {
  return (
    <svg viewBox="0 0 320 200" className="w-full h-full" aria-hidden>
      <defs>
        <radialGradient id="mm-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#fef3c7" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="160" cy="100" r="90" fill="url(#mm-glow)" />
      {/* branches */}
      {[
        { x: 70, y: 60, c: "#0ea5e9" },
        { x: 250, y: 55, c: "#10b981" },
        { x: 55, y: 140, c: "#f97316" },
        { x: 260, y: 145, c: "#ec4899" },
        { x: 160, y: 30, c: "#eab308" },
        { x: 160, y: 175, c: "#06b6d4" },
      ].map((n, i) => (
        <g key={i}>
          <path d={`M160 100 C ${(160 + n.x) / 2} 100, ${(160 + n.x) / 2} ${n.y}, ${n.x} ${n.y}`}
            stroke={n.c} strokeWidth="2" fill="none" opacity="0.55" />
          <circle cx={n.x} cy={n.y} r="10" fill="white" stroke={n.c} strokeWidth="2.5" />
        </g>
      ))}
      <circle cx="160" cy="100" r="16" fill="white" stroke="#0f172a" strokeWidth="2.5" />
      <circle cx="160" cy="100" r="6" fill="#0f172a" />
    </svg>
  );
}

function LibraryView({
  maps, all, folders, activeFolderId, setActiveFolderId, query, setQuery,
  sort, setSort, showArchived, setShowArchived,
  onOpen, onCreate, onCreateWith, updateMap, deleteMap, duplicateMap, onAddFolder, onDeleteFolder,
}: any) {
  const [category, setCategory] = useState<string | null>(null);
  const displayed = useMemo(() => {
    if (!category) return maps;
    return maps.filter((m: MindMap) => m.title.toLowerCase().includes(category.toLowerCase()));
  }, [maps, category]);

  return (
    <div className="space-y-10">
      {/* Hero */}
      <MindMapsLivingHero
        all={all}
        onCreate={onCreate}
        onCreateWith={onCreateWith}
      />

      {/* Quick sources */}
      <section>
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="font-heading text-xl font-semibold">Start from anywhere</h2>
          <span className="text-xs text-muted-foreground">Six ways to seed a map</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {SOURCE_CARDS.map((s) => (
            <button key={s.key} onClick={onCreate}
              className={`group text-left rounded-2xl border border-border/60 ${s.tint} p-4 hover:-translate-y-0.5 hover:shadow-md hover:ring-2 hover:${s.ring} transition`}>
              <div className="text-2xl mb-2 group-hover:scale-110 transition-transform inline-block">{s.icon}</div>
              <div className="font-semibold text-sm text-foreground">{s.label}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">{s.sub}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section>
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="font-heading text-xl font-semibold">Browse by subject</h2>
          {category && <button onClick={() => setCategory(null)} className="text-xs text-muted-foreground hover:text-foreground">Clear</button>}
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_CHIPS.map((c) => (
            <button key={c.label} onClick={() => setCategory(category === c.label ? null : c.label)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                category === c.label ? "border-foreground/60 " + c.tint : "border-transparent " + c.tint + " hover:brightness-95"
              }`}>{c.label}</button>
          ))}
        </div>
      </section>

      {/* Templates */}
      <section>
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="font-heading text-xl font-semibold">Start from a template</h2>
          <span className="text-xs text-muted-foreground">Never start blank</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {TEMPLATES.map((t) => (
            <button key={t.key} onClick={() => onCreateWith(t.title, t.layout)}
              className="group text-left rounded-2xl border border-border/60 bg-card p-4 hover:-translate-y-0.5 hover:shadow-md hover:border-foreground/20 transition">
              <div className="aspect-[16/9] rounded-lg mb-3 grid place-items-center"
                style={{ background: `linear-gradient(135deg, ${t.accent}14, ${t.accent}05)` }}>
                <svg viewBox="0 0 100 60" className="w-16 h-10">
                  <circle cx="50" cy="30" r="7" fill={t.accent} />
                  {[0, 1, 2, 3].map((i) => {
                    const a = (i / 4) * Math.PI * 2;
                    const x = 50 + Math.cos(a) * 22, y = 30 + Math.sin(a) * 14;
                    return (
                      <g key={i}>
                        <line x1="50" y1="30" x2={x} y2={y} stroke={t.accent} strokeWidth="1" opacity="0.6" />
                        <circle cx={x} cy={y} r="3" fill={t.accent} opacity="0.75" />
                      </g>
                    );
                  })}
                </svg>
              </div>
              <div className="font-semibold text-sm text-foreground">{t.title}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">{t.sub}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent maps */}
      <section>
        <div className="flex items-center justify-between mb-3 gap-3 flex-wrap">
          <h2 className="font-heading text-xl font-semibold">Your mind maps</h2>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Search…"
                className="pl-9 pr-3 py-2 rounded-xl bg-white/70 border border-border/60 text-sm focus:border-foreground/30 focus:outline-none w-56"
              />
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="px-3 py-2 rounded-xl bg-white/70 border border-border/60 text-sm">
              <option value="recent">Recent</option>
              <option value="name">Name</option>
              <option value="nodes">Most branches</option>
            </select>
            <button
              onClick={() => setShowArchived(!showArchived)}
              className={`px-3 py-2 rounded-xl text-sm font-medium border border-border/60 flex items-center gap-2 ${showArchived ? "bg-foreground text-background" : "bg-white/70 hover:bg-white"}`}
            >
              <Archive className="size-4" /> {showArchived ? "Archived" : "Active"}
            </button>
          </div>
        </div>

        {folders.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            <button onClick={() => setActiveFolderId(null)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border ${!activeFolderId ? "bg-foreground text-background border-foreground" : "bg-white/70 border-border/60 hover:bg-white"}`}>
              All ({all.filter((m: MindMap) => !m.archived).length})
            </button>
            {folders.map((f: FolderRec) => (
              <button key={f.id} onClick={() => setActiveFolderId(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border flex items-center gap-1.5 ${activeFolderId === f.id ? "bg-foreground text-background border-foreground" : "bg-white/70 border-border/60 hover:bg-white"}`}>
                <Folder className="size-3" /> {f.name}
                <span onClick={(e) => { e.stopPropagation(); onDeleteFolder(f.id); }} className="opacity-60 hover:opacity-100"><Trash2 className="size-3" /></span>
              </button>
            ))}
            <button
              onClick={() => { const name = prompt("Folder name?"); if (name) onAddFolder(name); }}
              className="px-3 py-1.5 rounded-full text-xs font-medium border border-dashed border-border/60 text-muted-foreground hover:text-foreground flex items-center gap-1">
              <Plus className="size-3" /> New folder
            </button>
          </div>
        )}

        {displayed.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border/60 bg-[color:var(--warm-bg,#fdfaf3)] p-10 md:p-14 text-center">
            <div className="mx-auto w-48 h-32 mb-4"><KnowledgeTreeIllustration /></div>
            <h3 className="font-heading text-xl font-semibold mb-1">Every great learner starts with one idea.</h3>
            <p className="text-sm text-muted-foreground mb-5 max-w-md mx-auto">
              Plant your first knowledge tree. Watch it branch into notes, flashcards, quizzes and more.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button onClick={onCreate} className="px-4 py-2 rounded-xl bg-foreground text-background text-sm font-semibold flex items-center gap-2">
                <Wand2 className="size-4" /> Generate automatically
              </button>
              <button onClick={onCreate} className="px-4 py-2 rounded-xl bg-white border border-border/60 text-sm font-medium hover:bg-muted/40 flex items-center gap-2">
                <Edit3 className="size-4" /> Create manually
              </button>
              <button onClick={onCreate} className="px-4 py-2 rounded-xl bg-white border border-border/60 text-sm font-medium hover:bg-muted/40 flex items-center gap-2">
                <Upload className="size-4" /> Import notes
              </button>
            </div>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {displayed.map((m: MindMap) => (
              <MapCard
                key={m.id} map={m}
                onOpen={() => onOpen(m.id)}
                onPin={() => updateMap(m.id, { pinned: !m.pinned })}
                onFavorite={() => updateMap(m.id, { favorite: !m.favorite })}
                onArchive={() => updateMap(m.id, { archived: !m.archived })}
                onRename={() => { const t = prompt("Rename map:", m.title); if (t) updateMap(m.id, { title: t }); }}
                onDuplicate={() => duplicateMap(m.id)}
                onDelete={() => { if (confirm("Delete this mind map?")) deleteMap(m.id); }}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}


function Stat({ label, value }: { label: string; value: any }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-heading font-bold text-foreground">{value}</span>
    </div>
  );
}

function MapCard({ map, onOpen, onPin, onFavorite, onArchive, onRename, onDuplicate, onDelete }: any) {
  const layout = LAYOUTS.find((l) => l.value === map.layout);
  const theme = THEMES.find((t) => t.id === map.theme) ?? THEMES[0];
  const nodes = countNodes(map.root);
  return (
    <div className="group bg-card border border-border rounded-2xl overflow-hidden hover:shadow-lg hover:border-brand/40 transition">
      <button onClick={onOpen} className="w-full text-left">
        <div className="aspect-[16/10] relative grid place-items-center"
          style={{ background: `linear-gradient(135deg, ${theme.colors[0]}22, ${theme.colors[2]}22)` }}>
          <svg viewBox="0 0 200 120" className="w-full h-full">
            <circle cx="100" cy="60" r="14" fill={theme.colors[0]} />
            {[0, 1, 2, 3, 4].map((i) => {
              const angle = (i / 5) * Math.PI * 2;
              const x = 100 + Math.cos(angle) * 50;
              const y = 60 + Math.sin(angle) * 32;
              return (
                <g key={i}>
                  <line x1="100" y1="60" x2={x} y2={y} stroke={theme.colors[1]} strokeWidth="1.5" opacity="0.7" />
                  <circle cx={x} cy={y} r="6" fill={theme.colors[i % theme.colors.length]} />
                </g>
              );
            })}
          </svg>
          <div className="absolute top-2 left-2 text-[10px] px-2 py-0.5 rounded-full bg-white/80 backdrop-blur text-foreground font-semibold">
            {layout?.emoji} {layout?.label}
          </div>
          {map.pinned && <Pin className="absolute top-2 right-2 size-4 text-brand fill-brand" />}
        </div>
        <div className="p-4">
          <h3 className="font-heading font-bold truncate">{map.title}</h3>
          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
            <span>{nodes} nodes</span>
            <span>•</span>
            <span>{new Date(map.updatedAt).toLocaleDateString()}</span>
          </div>
        </div>
      </button>
      <div className="px-4 pb-3 flex gap-1 opacity-0 group-hover:opacity-100 transition">
        <IconBtn icon={Pin} active={map.pinned} onClick={onPin} title="Pin" />
        <IconBtn icon={Star} active={map.favorite} onClick={onFavorite} title="Favorite" />
        <IconBtn icon={Edit3} onClick={onRename} title="Rename" />
        <IconBtn icon={Copy} onClick={onDuplicate} title="Duplicate" />
        <IconBtn icon={Archive} onClick={onArchive} title="Archive" />
        <IconBtn icon={Trash2} onClick={onDelete} title="Delete" danger />
      </div>
    </div>
  );
}

function IconBtn({ icon: Icon, active, onClick, title, danger }: any) {
  return (
    <button onClick={onClick} title={title}
      className={`p-2 rounded-lg transition ${active ? "bg-brand-soft text-brand" : danger ? "hover:bg-destructive/10 hover:text-destructive text-muted-foreground" : "hover:bg-muted text-muted-foreground"}`}>
      <Icon className="size-3.5" />
    </button>
  );
}

// ---------- Create ----------
function CreateView({ onCreate, onCancel }: { onCreate: (t: string, l: MapLayout, theme: string, preRoot?: MindNode) => void; onCancel: () => void }) {
  const [source, setSource] = useState("topic");
  const [topic, setTopic] = useState("");
  const [layout, setLayout] = useState<MapLayout>("radial");
  const [theme, setTheme] = useState("classic");
  const [files, setFiles] = useState<File[]>([]);
  const [generating, setGenerating] = useState(false);

  async function handleGenerate() {
    const title = topic.trim() || files[0]?.name?.replace(/\.[^.]+$/, "") || "Untitled Mind Map";
    setGenerating(true);
    try {
      // Upload files (if any) so AI can ground.
      const attachments: { bucket: string; path: string; name: string; mimeType: string }[] = [];
      const { supabase: sb } = await import("@/integrations/supabase/client");
      const { data: u } = await sb.auth.getUser();
      const uidUser = u.user?.id;
      if (uidUser) for (const f of files) {
        const path = `${uidUser}/mindmap-${Date.now()}-${f.name}`;
        const { error } = await sb.storage.from("tutor-uploads").upload(path, f);
        if (!error) attachments.push({ bucket: "tutor-uploads", path, name: f.name, mimeType: f.type || "application/octet-stream" });
      }
      const { generateMindMap } = await import("@/lib/ai.functions");
      const res: any = await generateMindMap({ data: { topic: title, attachments: attachments.length ? attachments : undefined } });
      const t = THEMES.find((x) => x.id === theme) ?? THEMES[0];
      const buildNode = (n: any, depth: number): MindNode => ({
        id: uid(), title: String(n.label ?? n.title ?? "Node"),
        type: depth === 0 ? "topic" : depth === 1 ? "subtopic" : "definition",
        color: t.colors[depth % t.colors.length],
        children: Array.isArray(n.children) ? n.children.map((c: any) => buildNode(c, depth + 1)) : [],
      });
      let preRoot: MindNode | undefined;
      if (res?.root) {
        preRoot = {
          id: uid(), title: String(res.root), type: "topic", color: t.colors[0],
          children: Array.isArray(res.children) ? res.children.map((c: any) => buildNode(c, 1)) : [],
        };
      }
      onCreate(title, layout, theme, preRoot);
      void (async () => {
        await recordLearningEvent({
          event_type: "mindmap_created",
          source: "mind-maps",
          topic: title,
          metadata: { layout, theme, attachments: files.length },
        });
        await syncMissionProgress();
      })();
    } catch (e: any) {
      toast.error(e?.message || "AI generation failed; using starter map");
      onCreate(title, layout, theme);
    } finally {
      setGenerating(false);
    }
  }


  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-6">
      <div className="space-y-6">
        <section className="bg-card border border-border rounded-2xl p-5">
          <h3 className="font-heading font-bold mb-1">1. Choose a source</h3>
          <p className="text-xs text-muted-foreground mb-4">Generate mind maps from any of your study materials.</p>
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-2">
            {SOURCES.map((s) => (
              <button key={s.key} onClick={() => setSource(s.key)}
                className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition ${source === s.key ? "border-brand bg-brand-soft" : "border-border hover:border-brand/40"}`}>
                <s.icon className="size-4 text-brand" />
                <span className="text-xs font-semibold">{s.label}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-3">
            {(source === "topic" || source === "subject") && (
              <input
                value={topic} onChange={(e) => setTopic(e.target.value)}
                placeholder={source === "subject" ? "e.g. Physics — Class 12" : "Type your topic..."}
                className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            )}
            {(source === "pdf" || source === "image") && (
              <label className="block border-2 border-dashed border-border rounded-xl p-6 text-center cursor-pointer hover:border-brand/40">
                <Upload className="size-6 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm font-medium">Drop {source === "pdf" ? "PDF" : "images"} here or click to browse</p>
                <input type="file" multiple hidden
                  accept={source === "pdf" ? ".pdf" : "image/*"}
                  onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
                {files.length > 0 && <p className="text-xs text-brand mt-2">{files.length} file(s) selected</p>}
              </label>
            )}
            {["notes", "flashcards", "quiz", "tutor"].includes(source) && (
              <div className="p-4 bg-muted/30 rounded-xl text-sm text-muted-foreground">
                Linked source: <strong className="text-foreground">{SOURCES.find(x => x.key === source)?.label}</strong> — pick an item from your library (coming with AI integration).
                <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Optional title..." className="mt-2 w-full px-3 py-2 rounded-lg bg-card border border-border text-sm" />
              </div>
            )}
          </div>
        </section>

        <section className="bg-card border border-border rounded-2xl p-5">
          <h3 className="font-heading font-bold mb-1">2. Pick a layout</h3>
          <p className="text-xs text-muted-foreground mb-4">Choose how your map is visualized.</p>
          <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-2">
            {LAYOUTS.map((l) => (
              <button key={l.value} onClick={() => setLayout(l.value)}
                className={`p-3 rounded-xl border text-center transition ${layout === l.value ? "border-brand bg-brand-soft" : "border-border hover:border-brand/40"}`}>
                <div className="text-2xl mb-1">{l.emoji}</div>
                <div className="text-xs font-semibold">{l.label}</div>
              </button>
            ))}
          </div>
        </section>

        <section className="bg-card border border-border rounded-2xl p-5">
          <h3 className="font-heading font-bold mb-1">3. Color theme</h3>
          <div className="grid sm:grid-cols-5 gap-2 mt-3">
            {THEMES.map((t) => (
              <button key={t.id} onClick={() => setTheme(t.id)}
                className={`p-3 rounded-xl border transition ${theme === t.id ? "border-brand ring-2 ring-brand/30" : "border-border"}`}>
                <div className="flex gap-1 mb-2">
                  {t.colors.map((c) => <div key={c} className="size-4 rounded-full" style={{ background: c }} />)}
                </div>
                <div className="text-xs font-semibold text-left">{t.name}</div>
              </button>
            ))}
          </div>
        </section>
      </div>

      <aside className="space-y-3">
        <div className="bg-[color:var(--warm-bg,#fdfaf3)] border border-border/60 rounded-2xl p-5 sticky top-20">
          <Sparkles className="size-6 text-brand mb-3" />
          <h3 className="font-heading font-bold mb-1">Ready to generate?</h3>
          <p className="text-xs text-muted-foreground mb-4">A starter map is created instantly. Connect OpenAI later to auto-fill rich nodes.</p>
          <button
            onClick={handleGenerate} disabled={generating}
            className="w-full px-4 py-3 rounded-xl bg-foreground text-background text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {generating ? (<><RefreshCw className="size-4 animate-spin" /> Generating...</>) : (<><Wand2 className="size-4" /> Generate Mind Map</>)}
          </button>
          <button onClick={onCancel} className="w-full mt-2 px-4 py-2 rounded-xl border border-border text-sm font-medium hover:bg-muted">Cancel</button>
          <div className="mt-4 p-3 bg-card rounded-xl border border-border/50 text-[11px] text-muted-foreground">
            <strong className="text-foreground">Placeholder mode:</strong> seed nodes are populated. AI generation activates after OpenAI is wired.
          </div>
        </div>
      </aside>
    </div>
  );
}

// ---------- Editor ----------
function EditorView({ map, onChange, onClose }: { map: MindMap; onChange: (p: Partial<MindMap>) => void; onClose: () => void }) {
  const [root, setRoot] = useState<MindNode>(map.root);
  const [layout, setLayout] = useState<MapLayout>(map.layout);
  const [theme, setTheme] = useState(map.theme);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const copilot = useMindMapSelection(null);
  // Keep the selection hook in sync with the primary selectedId.
  useEffect(() => { copilot.select(selectedId); /* eslint-disable-next-line */ }, [selectedId]);
  const [search, setSearch] = useState("");
  const [matches, setMatches] = useState<string[]>([]);
  const [fullscreen, setFullscreen] = useState(false);
  const [showMini, setShowMini] = useState(true);
  const [showInspector, setShowInspector] = useState(true);
  const [focusPathId, setFocusPathId] = useState<string | null>(null);
  const [hideLabels, setHideLabels] = useState(false);
  const [heatmapOn, setHeatmapOn] = useState(false);
  const [viewMode, setViewMode] = useState<"mindmap" | "graph">("mindmap");
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setEntered(true), 40);
    return () => clearTimeout(t);
  }, []);
  const [history, setHistory] = useState<MindNode[]>([map.root]);
  const [hIdx, setHIdx] = useState(0);
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(null);

  useEffect(() => { onChange({ root, layout, theme }); /* eslint-disable-next-line */ }, [root, layout, theme]);

  // ---- V3 Phase 2: Learning intelligence memos ------------------------------
  // Mastery per node (seeded deterministically the first time we see this map)
  // and a summary for the floating legend. All memoized so heatmap toggling
  // never triggers a re-layout.
  const masterySummary: MasterySummary = useMemo(() => {
    const nodes: { id: string; depth: number; isLeaf: boolean; isRoot: boolean }[] = [];
    const rec = (n: MindNode, d: number) => {
      nodes.push({ id: n.id, depth: d, isLeaf: n.children.length === 0, isRoot: n.id === root.id });
      n.children.forEach((c) => rec(c, d + 1));
    };
    rec(root, 0);
    const store = seedMasteryIfEmpty(map.id, nodes);
    return summariseMastery(store);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map.id, root]);

  // Cross-links, derived from title-keyword overlap. Only rendered in Graph
  // mode. Empty in Mind Map mode so nothing changes visually there.
  const crossLinks: CrossLink[] = useMemo(() => {
    if (viewMode !== "graph") return [];
    const items: { id: string; title: string; parentId: string | null }[] = [];
    const rec = (n: MindNode, parentId: string | null) => {
      items.push({ id: n.id, title: n.title, parentId });
      n.children.forEach((c) => rec(c, n.id));
    };
    rec(root, null);
    return deriveAutoCrossLinks(items);
  }, [root, viewMode]);

  function pushHistory(next: MindNode) {
    const cut = history.slice(0, hIdx + 1);
    cut.push(next);
    setHistory(cut.slice(-50));
    setHIdx(Math.min(cut.length - 1, 49));
    setRoot(next);
  }
  function undo() { if (hIdx > 0) { setHIdx(hIdx - 1); setRoot(history[hIdx - 1]); } }
  function redo() { if (hIdx < history.length - 1) { setHIdx(hIdx + 1); setRoot(history[hIdx + 1]); } }

  const themeObj = THEMES.find((t) => t.id === theme) ?? THEMES[0];
  const selected = selectedId ? findNode(root, selectedId) : null;

  // Search
  useEffect(() => {
    if (!search) { setMatches([]); return; }
    const m: string[] = [];
    walk(root, (n) => { if (n.title.toLowerCase().includes(search.toLowerCase())) m.push(n.id); });
    setMatches(m);
  }, [search, root]);

  // Pan with drag
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    function down(e: MouseEvent) {
      if ((e.target as HTMLElement).closest("[data-node]")) return;
      dragRef.current = { startX: e.clientX, startY: e.clientY, baseX: pan.x, baseY: pan.y };
    }
    function move(e: MouseEvent) {
      if (!dragRef.current) return;
      setPan({ x: dragRef.current.baseX + (e.clientX - dragRef.current.startX), y: dragRef.current.baseY + (e.clientY - dragRef.current.startY) });
    }
    function up() { dragRef.current = null; }
    el.addEventListener("mousedown", down);
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => { el.removeEventListener("mousedown", down); window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
  }, [pan]);

  // Node actions
  const addChild = useCallback((parentId: string) => {
    pushHistory(updateNode(root, parentId, (n) => ({ ...n, children: [...n.children, makeNode("New node", "subtopic", themeObj.colors[1])] })));
    // eslint-disable-next-line
  }, [root, themeObj]);
  const renameNode = useCallback((id: string, title: string) => {
    pushHistory(updateNode(root, id, (n) => ({ ...n, title })));
    // eslint-disable-next-line
  }, [root]);
  const deleteN = useCallback((id: string) => {
    if (id === root.id) return;
    pushHistory(removeNode(root, id));
    // eslint-disable-next-line
  }, [root]);
  const duplicateN = useCallback((id: string) => {
    const n = findNode(root, id); if (!n || id === root.id) return;
    pushHistory(updateNode(root, root.id, (r) => ({ ...r, children: dupInTree(r.children, id) })));
    // eslint-disable-next-line
  }, [root]);
  function dupInTree(list: MindNode[], id: string): MindNode[] {
    const out: MindNode[] = [];
    for (const c of list) {
      out.push({ ...c, children: dupInTree(c.children, id) });
      if (c.id === id) out.push(duplicateNode(c));
    }
    return out;
  }
  const toggleField = (id: string, field: keyof MindNode) => {
    pushHistory(updateNode(root, id, (n) => ({ ...n, [field]: !(n as any)[field] })));
  };
  const setField = (id: string, patch: Partial<MindNode>) => {
    pushHistory(updateNode(root, id, (n) => ({ ...n, ...patch })));
  };
  const toggleCollapse = (id: string) => {
    setRoot(updateNode(root, id, (n) => ({ ...n, collapsed: !n.collapsed })));
  };

  // Export
  function exportPNG() { exportImage("png"); }
  function exportSVG() { exportImage("svg"); }
  function exportImage(kind: "png" | "svg") {
    const svg = document.getElementById("mindmap-svg") as unknown as SVGSVGElement | null;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    if (kind === "svg") {
      const blob = new Blob([xml], { type: "image/svg+xml" });
      download(blob, `${map.title}.svg`);
      return;
    }
    const img = new Image();
    const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = svg.clientWidth * 2; c.height = svg.clientHeight * 2;
      const ctx = c.getContext("2d")!; ctx.scale(2, 2);
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0);
      c.toBlob((b) => { if (b) download(b, `${map.title}.png`); });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }
  async function exportPDF() {
    const nodes: { depth: number; label: string }[] = [];
    const walk = (n: MindNode, depth: number) => {
      nodes.push({ depth, label: n.title });
      n.children.forEach((c) => walk(c, depth + 1));
    };
    walk(root, 0);
    const { buildMindMapPDF } = await import("@/lib/pdf");
    const pdf = buildMindMapPDF({ title: map.title, outline: nodes });
    pdf.save(map.title);
  }
  function exportMD() {
    const md = `# ${map.title}\n\n` + outline(root, 0).map((l) => l).join("\n");
    download(new Blob([md], { type: "text/markdown" }), `${map.title}.md`);
  }
  function outline(n: MindNode, depth: number): string[] {
    const prefix = "  ".repeat(depth) + (depth === 0 ? "# " : "- ");
    const out = [prefix + n.title];
    n.children.forEach((c) => out.push(...outline(c, depth + 1)));
    return out;
  }
  function download(b: Blob, name: string) {
    const url = URL.createObjectURL(b);
    const a = document.createElement("a"); a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
  }
  function shareLink() {
    navigator.clipboard.writeText(`${window.location.origin}/mind-maps#${map.id}`);
    toast.success("Share link copied (placeholder)");
  }

  return (
    <div className={fullscreen ? "fixed inset-0 z-50 bg-background p-4 overflow-auto" : ""}>
      {/* Toolbar — grouped into Canvas / View / Study / Export sections.
          Group labels are visually subtle but announced to screen readers. */}
      <div className="bg-card border border-border rounded-2xl p-2 mb-3 flex flex-wrap items-center gap-1">
        <button onClick={onClose} className="px-3 py-1.5 rounded-lg hover:bg-muted text-sm font-medium">← Back</button>
        <input
          value={map.title}
          onChange={(e) => onChange({ title: e.target.value })}
          className="px-3 py-1.5 rounded-lg bg-transparent font-heading font-bold text-base focus:bg-muted/50 outline-none min-w-0 flex-1"
          aria-label="Map title"
        />

        <TGroup label="Canvas">
          <TBtn onClick={undo} title="Undo (⌘Z)" icon={Undo2} />
          <TBtn onClick={redo} title="Redo (⌘⇧Z)" icon={Redo2} />
          <TBtn onClick={() => setZoom((z) => Math.min(z + 0.1, 2.5))} title="Zoom in" icon={ZoomIn} />
          <TBtn onClick={() => setZoom((z) => Math.max(z - 0.1, 0.3))} title="Zoom out" icon={ZoomOut} />
          <TBtn onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} title="Fit / Reset (0)" icon={RotateCcw} />
          <span className="text-[10px] text-muted-foreground px-1 tabular-nums" aria-live="polite">
            {Math.round(zoom * 100)}%
          </span>
          <select
            value={layout}
            onChange={(e) => setLayout(e.target.value as MapLayout)}
            className="px-2 py-1.5 rounded-lg bg-muted/50 text-xs"
            aria-label="Layout"
          >
            {LAYOUTS.map((l) => <option key={l.value} value={l.value}>{l.emoji} {l.label}</option>)}
          </select>
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            className="px-2 py-1.5 rounded-lg bg-muted/50 text-xs"
            aria-label="Theme"
          >
            {THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </TGroup>

        <TGroup label="View">
          <TBtn
            onClick={() => setHeatmapOn((v) => !v)}
            title={heatmapOn ? "Learning heatmap (on) — H" : "Learning heatmap — H"}
            icon={Flame}
            active={heatmapOn}
          />
          <TBtn
            onClick={() => setViewMode((m) => (m === "graph" ? "mindmap" : "graph"))}
            title={viewMode === "graph" ? "Knowledge Graph (on) — G" : "Knowledge Graph — G"}
            icon={Network}
            active={viewMode === "graph"}
          />
          <TBtn onClick={() => setShowMini(!showMini)} title="Minimap" icon={MapIcon} active={showMini} />
          <TBtn
            onClick={() => setShowInspector(!showInspector)}
            title={showInspector ? "Hide inspector" : "Show inspector"}
            icon={showInspector ? EyeOff : Eye}
          />
          <TBtn onClick={() => setFullscreen(!fullscreen)} title="Fullscreen" icon={fullscreen ? Minimize2 : Maximize2} />
        </TGroup>

        <TGroup label="Study">
          <TBtn
            onClick={() => setFocusPathId(focusPathId ? null : selectedId)}
            title={focusPathId ? "Exit focus path (F)" : "Focus selected path (F)"}
            icon={Filter}
            active={!!focusPathId}
          />
          <TBtn
            onClick={() => setHideLabels(!hideLabels)}
            title={hideLabels ? "Show labels" : "Revision mode — hide labels (S)"}
            icon={hideLabels ? Eye : EyeOff}
            active={hideLabels}
          />
        </TGroup>

        <div className="relative flex items-center ml-1">
          <Search className="size-3.5 absolute left-2 text-muted-foreground" aria-hidden />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search nodes…"
            className="pl-7 pr-2 py-1.5 rounded-lg bg-muted/50 text-xs w-36 outline-none"
            aria-label="Search nodes"
          />
          {matches.length > 0 && <span className="text-[10px] text-brand ml-1">{matches.length}</span>}
        </div>

        <div className="ml-auto flex items-center">
          <TGroup label="Export">
            <TBtn onClick={exportPNG} title="Export PNG" icon={ImageIcon} />
            <TBtn onClick={exportSVG} title="Export SVG" icon={FileDown} />
            <TBtn onClick={exportPDF} title="Export PDF" icon={FileText} />
            <TBtn onClick={exportMD} title="Export Markdown" icon={Tag} />
            <TBtn onClick={() => window.print()} title="Print" icon={Printer} />
            <TBtn onClick={shareLink} title="Share" icon={Share2} />
          </TGroup>
        </div>
      </div>

      {/* AI quick actions */}
      <div className="bg-amber-50/60 border border-amber-200/60 rounded-2xl p-2 mb-3 flex flex-wrap gap-1.5 items-center">
        <Sparkles className="size-4 text-brand ml-2" />
        <span className="text-xs font-bold text-brand mr-1">Raman:</span>
        {["Regenerate Branch", "Expand Topic", "Simplify Map", "Make More Detailed", "Convert to Flashcards", "Convert to Notes", "Convert to Quiz", "Convert to Study Plan"].map((a) => (
          <button key={a} onClick={() => toast.info(`${a} — connects with OpenAI later`)}
            className="px-2.5 py-1 rounded-full bg-card border border-border text-[11px] font-medium hover:border-brand hover:text-brand transition">
            {a}
          </button>
        ))}
      </div>

      <div className={`grid gap-3 ${showInspector ? "lg:grid-cols-[1fr_280px]" : ""}`}>
        <div ref={canvasRef}
             className="relative rounded-2xl overflow-hidden cursor-grab active:cursor-grabbing ring-1 ring-border/60 transition-[background] duration-500"
             style={{ height: fullscreen ? "calc(100vh - 180px)" : "620px", background: themeObj.bg }}>
          <MindMapStatusPill
            viewMode={viewMode}
            heatmapOn={heatmapOn}
            focusOn={!!focusPathId}
            revisionOn={hideLabels}
          />
          <MapCanvas
            root={root} layout={layout} theme={themeObj}
            zoom={zoom} pan={pan} selectedId={selectedId}
            matches={matches} search={search}
            focusPathId={focusPathId}
            hideLabels={hideLabels}
            entered={entered}
            viewMode={viewMode}
            heatmapOn={heatmapOn}
            masteryTiers={masterySummary.tiers}
            crossLinks={crossLinks}
            onSelect={setSelectedId}
            onOpenCopilot={(id: string, anchor?: { x: number; y: number }) => copilot.openDock(id, anchor ?? null)}
            onToggleCollapse={toggleCollapse}
            onAddChild={addChild} onDelete={deleteN}
            onRename={renameNode}
          />
          {showMini && (
            <MiniMap
              root={root} pan={pan} zoom={zoom} theme={themeObj} selectedId={selectedId}
              viewMode={viewMode} crossLinks={crossLinks} focusPathId={focusPathId}
              masteryTiers={heatmapOn ? masterySummary.tiers : null}
              searchMatches={matches}
            />
          )}
          <HeatmapLegend
            open={heatmapOn}
            summary={masterySummary}
            onToggle={() => setHeatmapOn(false)}
          />
          <div className="absolute bottom-3 right-3 flex gap-2 text-[10px] text-muted-foreground pointer-events-none">
            <span className="bg-card/85 backdrop-blur px-2 py-1 rounded-lg ring-1 ring-border/60"><Move className="inline size-3" /> Drag to pan</span>
            <span className="bg-card/85 backdrop-blur px-2 py-1 rounded-lg ring-1 ring-border/60"><ZoomInIcon className="inline size-3" /> Click node to edit</span>
          </div>
        </div>

        {showInspector && (
          <Inspector
            node={selected} themeColors={themeObj.colors}
            onPatch={(p: Partial<MindNode>) => selected && setField(selected.id, p)}
            onToggle={(f: keyof MindNode) => selected && toggleField(selected.id, f)}
            onAddChild={() => selected && addChild(selected.id)}
            onDuplicate={() => selected && duplicateN(selected.id)}
            onDelete={() => selected && deleteN(selected.id)}
          />
        )}
      </div>

      {/* Mind Maps V3 — floating copilot + completion overlay + shortcuts */}
      <MindMapsV3Bridge
        root={root}
        selectedId={selectedId}
        dockOpen={copilot.state.dockOpen}
        onCloseDock={copilot.closeDock}
        onOpenDock={() => copilot.openDock(selectedId, null)}
        onMergeSubtree={(next) => pushHistory(next as MindNode)}
        onToggleFocus={() => setFocusPathId(focusPathId ? null : selectedId)}
        onToggleHideLabels={() => setHideLabels((v) => !v)}
        onToggleHeatmap={() => setHeatmapOn((v) => !v)}
        onToggleGraph={() => setViewMode((m) => (m === "graph" ? "mindmap" : "graph"))}
        themeColors={themeObj.colors}
      />
    </div>
  );
}

/** Bridges the V3 dock/overlay/shortcuts into the editor. Keeps the big
 *  EditorView return declarative and isolates all V3 concerns. */
function MindMapsV3Bridge({
  root, selectedId, dockOpen, onCloseDock, onOpenDock, onMergeSubtree,
  onToggleFocus, onToggleHideLabels, onToggleHeatmap, onToggleGraph, themeColors,
}: {
  root: MindNode;
  selectedId: string | null;
  dockOpen: boolean;
  onCloseDock: () => void;
  onOpenDock: () => void;
  onMergeSubtree: (next: MindNode) => void;
  onToggleFocus: () => void;
  onToggleHideLabels: () => void;
  onToggleHeatmap: () => void;
  onToggleGraph: () => void;
  themeColors: string[];
}) {
  const makeChild = useCallback(
    (title: string, _parent: AnyNode): AnyNode => {
      const type: NodeType = /^formula:/i.test(title) ? "formula"
        : /^pyq:/i.test(title) ? "question"
        : /^mnemonic:/i.test(title) ? "trick"
        : /^mistake:/i.test(title) ? "mistake"
        : /^ask:/i.test(title) ? "question"
        : "subtopic";
      const color = themeColors[1] ?? "#0ea5e9";
      return makeNode(title, type, color) as unknown as AnyNode;
    },
    [themeColors],
  );

  useMindMapShortcuts({
    hasSelection: !!selectedId,
    onOpenCopilot: onOpenDock,
    onFocus: onToggleFocus,
    onToggleHeatmap,
    onToggleGraph,
    onToggleStory: onToggleHideLabels,
  });

  return (
    <MindMapsIntegration
      root={root as unknown as AnyNode}
      selectedId={selectedId}
      dockOpen={dockOpen}
      onCloseDock={onCloseDock}
      onMergeSubtree={(next) => onMergeSubtree(next as unknown as MindNode)}
      makeChild={makeChild}
    />
  );
}

function TGroup({ label, children }: { label: string; children: any }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg border border-transparent hover:border-border/60 transition"
      title={label}
    >
      {children}
    </div>
  );
}

function TBtn({ onClick, title, icon: Icon, active }: any) {
  return (
    <button onClick={onClick} title={title}
      className={`p-1.5 rounded-lg transition ${active ? "bg-brand text-brand-foreground" : "hover:bg-muted text-foreground"}`}>
      <Icon className="size-4" />
    </button>
  );
}

// ---------- Canvas (renders tree, radial, etc.) ----------
function MapCanvas({
  root, layout, theme, zoom, pan, selectedId, matches, search,
  focusPathId, hideLabels, entered,
  viewMode = "mindmap", heatmapOn = false, masteryTiers = {}, crossLinks = [],
  onSelect, onOpenCopilot, onToggleCollapse, onAddChild, onDelete, onRename,
}: any) {
  const [hoveredEdge, setHoveredEdge] = useState<string | null>(null);
  const showEdgeLabels = zoom > 1.05;
  const positions = useMemo(() => computeLayout(root, layout), [root, layout]);

  // Depth map + parent map for edge color hierarchy and focus path
  const { depths, parents } = useMemo(() => {
    const d: Record<string, number> = {};
    const p: Record<string, string | null> = {};
    const rec = (n: MindNode, depth: number, parent: string | null) => {
      d[n.id] = depth; p[n.id] = parent;
      n.children.forEach((c) => rec(c, depth + 1, n.id));
    };
    rec(root, 0, null);
    return { depths: d, parents: p };
  }, [root]);

  // Focus path — set of ancestors + descendants of focused node
  const focusSet = useMemo(() => {
    if (!focusPathId) return null;
    const set = new Set<string>();
    let cur: string | null = focusPathId;
    while (cur) { set.add(cur); cur = parents[cur] ?? null; }
    const addDesc = (id: string) => {
      const n = findNode(root, id); if (!n) return;
      n.children.forEach((c) => { set.add(c.id); addDesc(c.id); });
    };
    addDesc(focusPathId);
    return set;
  }, [focusPathId, parents, root]);

  // Bounding box (memoized)
  const box = useMemo(() => {
    const xs = Object.values(positions).map((p: any) => p.x);
    const ys = Object.values(positions).map((p: any) => p.y);
    const minX = Math.min(...xs) - 260, maxX = Math.max(...xs) + 260;
    const minY = Math.min(...ys) - 140, maxY = Math.max(...ys) + 140;
    return { minX, minY, width: maxX - minX, height: maxY - minY };
  }, [positions]);

  const edges: { from: string; to: string }[] = useMemo(() => {
    const e: { from: string; to: string }[] = [];
    walk(root, (n) => {
      if (n.collapsed) return;
      n.children.forEach((c) => e.push({ from: n.id, to: c.id }));
    });
    return e;
  }, [root]);

  const visibleNodes: MindNode[] = useMemo(() => {
    const list: MindNode[] = [];
    const collect = (n: MindNode) => { list.push(n); if (!n.collapsed) n.children.forEach(collect); };
    collect(root);
    return list;
  }, [root]);

  const { minX, minY, width, height } = box;

  // Background pattern (paper / grid / dots) via SVG defs
  const patternId = `mm-pat-${theme.id}`;
  const bgPattern = theme.grid === "none" ? null : (() => {
    if (theme.grid === "dots") {
      return (
        <pattern id={patternId} width="28" height="28" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1.5" fill={theme.gridColor} />
        </pattern>
      );
    }
    if (theme.grid === "grid") {
      return (
        <pattern id={patternId} width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" fill="none" stroke={theme.gridColor} strokeWidth="1" />
        </pattern>
      );
    }
    // paper — horizontal ruled lines
    return (
      <pattern id={patternId} width="100" height="26" patternUnits="userSpaceOnUse">
        <line x1="0" y1="25.5" x2="100" y2="25.5" stroke={theme.gridColor} strokeWidth="1" />
      </pattern>
    );
  })();

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Full-canvas background pattern (behind transform, fills viewport) */}
      {bgPattern && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
          <defs>{bgPattern}</defs>
          <rect width="100%" height="100%" fill={`url(#${patternId})`} opacity="0.9" />
        </svg>
      )}
      <div
        className="absolute origin-center transition-transform duration-500 ease-out"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${entered ? zoom : zoom * 0.92})`,
          opacity: entered ? 1 : 0,
          left: "50%", top: "50%",
          marginLeft: -width / 2, marginTop: -height / 2,
          width, height,
        }}
      >
        <svg id="mindmap-svg" width={width} height={height} viewBox={`${minX} ${minY} ${width} ${height}`} className="absolute inset-0">
          <defs>
            <filter id="mm-edge-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="0.6" />
            </filter>
          </defs>
          {edges.map((e) => {
            const a = positions[e.from], b = positions[e.to];
            if (!a || !b) return null;
            const depth = depths[e.to] ?? 1;
            const palette = theme.colors as string[];
            const color = palette[Math.min(depth, palette.length - 1)] ?? palette[palette.length - 1];
            const strokeWidth = Math.max(1.25, 3.5 - depth * 0.6);
            const isVertical = layout === "flowchart" || layout === "process" || layout === "hierarchy" || layout === "chapter";
            const path = isVertical
              ? `M${a.x},${a.y} C${a.x},${(a.y + b.y) / 2} ${b.x},${(a.y + b.y) / 2} ${b.x},${b.y}`
              : `M${a.x},${a.y} C${(a.x + b.x) / 2},${a.y} ${(a.x + b.x) / 2},${b.y} ${b.x},${b.y}`;
            const inFocus = !focusSet || (focusSet.has(e.from) && focusSet.has(e.to));
            return (
              <path
                key={e.from + e.to}
                d={path}
                stroke={color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                fill="none"
                opacity={inFocus ? theme.edgeOpacity : 0.08}
                style={{
                  transition: "opacity 320ms ease, stroke-width 260ms ease",
                }}
              />
            );
          })}

          {/* Knowledge Graph cross-links — only visible in Graph mode. */}
          {viewMode === "graph" && crossLinks.map((cl: CrossLink) => {
            const a = positions[cl.from], b = positions[cl.to];
            if (!a || !b) return null;
            const key = `${cl.from}~${cl.to}~${cl.label}`;
            const midX = (a.x + b.x) / 2;
            const midY = (a.y + b.y) / 2;
            // Curved control point offset perpendicular to the line so
            // cross-links never overlap the parent-child tree edges.
            const dx = b.x - a.x, dy = b.y - a.y;
            const len = Math.max(1, Math.hypot(dx, dy));
            const nx = -dy / len, ny = dx / len;
            const bow = Math.min(120, len * 0.22);
            const cx = midX + nx * bow;
            const cy = midY + ny * bow;
            const path = `M${a.x},${a.y} Q${cx},${cy} ${b.x},${b.y}`;
            const hovered = hoveredEdge === key;
            const inFocus = !focusSet || (focusSet.has(cl.from) && focusSet.has(cl.to));
            const labelVisible = hovered || showEdgeLabels;
            return (
              <g
                key={key}
                onMouseEnter={() => setHoveredEdge(key)}
                onMouseLeave={() => setHoveredEdge((k) => (k === key ? null : k))}
                style={{ cursor: "help" }}
              >
                <path
                  d={path}
                  fill="none"
                  stroke="hsl(var(--primary))"
                  strokeWidth={hovered ? 2 : 1.25}
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                  opacity={inFocus ? (hovered ? 0.9 : 0.55) : 0.15}
                  style={{ transition: "opacity 260ms ease, stroke-width 200ms ease" }}
                />
                {labelVisible && (
                  <g
                    transform={`translate(${cx},${cy})`}
                    style={{
                      opacity: labelVisible ? 1 : 0,
                      transition: "opacity 240ms ease",
                    }}
                  >
                    <rect
                      x={-(cl.label.length * 3.4) - 6}
                      y={-9}
                      width={cl.label.length * 6.8 + 12}
                      height={18}
                      rx={9}
                      fill="hsl(var(--card))"
                      stroke="hsl(var(--primary))"
                      strokeOpacity={0.35}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={10}
                      fontWeight={600}
                      fill="hsl(var(--primary))"
                    >
                      {cl.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
        {visibleNodes.map((n) => {
          const p = positions[n.id]; if (!p) return null;
          const isMatch = matches.includes(n.id);
          const dimmed = (search && !isMatch) || (focusSet && !focusSet.has(n.id));
          const depth = depths[n.id] ?? 0;
          const tier: MasteryTier | undefined = masteryTiers[n.id];
          return (
            <NodeChip
              key={n.id} node={n} x={p.x - minX} y={p.y - minY}
              depth={depth}
              theme={theme}
              hideLabel={hideLabels && n.id !== root.id}
              entered={entered}
              selected={selectedId === n.id} isRoot={n.id === root.id}
              dimmed={!!dimmed} highlighted={isMatch}
              tier={tier}
              heatmapOn={heatmapOn}
              onSelect={() => onSelect(n.id)}
              onOpenCopilot={(anchor?: { x: number; y: number }) => {
                onSelect(n.id);
                onOpenCopilot?.(n.id, anchor);
              }}
              onToggleCollapse={() => onToggleCollapse(n.id)}
              onAddChild={() => onAddChild(n.id)}
              onDelete={() => onDelete(n.id)}
              onRename={(t: string) => onRename(n.id, t)}
            />
          );
        })}
      </div>
    </div>
  );
}

function computeLayout(root: MindNode, layout: MapLayout): Record<string, { x: number; y: number }> {
  const pos: Record<string, { x: number; y: number }> = {};
  if (layout === "radial" || layout === "brainstorm" || layout === "concept") {
    pos[root.id] = { x: 0, y: 0 };
    const place = (n: MindNode, cx: number, cy: number, r: number, a0: number, a1: number, depth: number) => {
      const kids = n.collapsed ? [] : n.children;
      if (kids.length === 0) return;
      const step = (a1 - a0) / kids.length;
      kids.forEach((c, i) => {
        const a = a0 + step * (i + 0.5);
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        pos[c.id] = { x, y };
        place(c, x, y, r * 0.72, a - step / 2, a + step / 2, depth + 1);
      });
    };
    place(root, 0, 0, 260, 0, Math.PI * 2, 1);
  } else if (layout === "flowchart" || layout === "process" || layout === "hierarchy" || layout === "chapter") {
    const levels: MindNode[][] = [];
    const walkLevel = (n: MindNode, d: number) => {
      if (!levels[d]) levels[d] = [];
      levels[d].push(n);
      if (!n.collapsed) n.children.forEach((c) => walkLevel(c, d + 1));
    };
    walkLevel(root, 0);
    levels.forEach((lvl, d) => {
      const total = lvl.length;
      lvl.forEach((n, i) => {
        pos[n.id] = { x: (i - (total - 1) / 2) * 240, y: d * 160 };
      });
    });
  } else {
    let yCursor = 0;
    const leafHeight = 66;
    const place = (n: MindNode, depth: number): number => {
      const kids = n.collapsed ? [] : n.children;
      if (kids.length === 0) {
        const y = yCursor; yCursor += leafHeight;
        pos[n.id] = { x: depth * 260, y };
        return y;
      }
      const ys = kids.map((c) => place(c, depth + 1));
      const y = (ys[0] + ys[ys.length - 1]) / 2;
      pos[n.id] = { x: depth * 260, y };
      return y;
    };
    place(root, 0);
  }
  return pos;
}

function NodeChip({
  node, x, y, depth, theme, hideLabel, entered,
  selected, isRoot, dimmed, highlighted, tier, heatmapOn,
  onSelect, onOpenCopilot, onToggleCollapse, onAddChild, onDelete, onRename,
}: any) {
  const [editing, setEditing] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [val, setVal] = useState(node.title);
  useEffect(() => setVal(node.title), [node.title]);
  useEffect(() => { if (!hideLabel) setRevealed(false); }, [hideLabel]);

  const typeMeta = NODE_TYPES.find((t) => t.value === node.type) ?? NODE_TYPES[0];
  const Icon = typeMeta.icon;
  const palette = theme.colors as string[];
  const accent = node.color || palette[Math.min(depth, palette.length - 1)] || palette[0];
  const childCount = node.children?.length ?? 0;

  const rootSize = "min-w-[180px] max-w-[280px] px-4 py-3 text-sm";
  const branchSize = depth === 1 ? "min-w-[150px] max-w-[240px] px-3.5 py-2.5 text-[13px]" : "min-w-[128px] max-w-[220px] px-3 py-2 text-xs";
  const sizeCls = isRoot ? rootSize : branchSize;

  const showLabel = !hideLabel || revealed || isRoot;
  const delayMs = Math.min(depth * 70, 480);

  return (
    <div
      data-node
      className="absolute select-none"
      style={{
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${entered ? 1 : 0.85})`,
        opacity: entered ? (dimmed ? 0.22 : 1) : 0,
        transition: `opacity 380ms ease ${delayMs}ms, transform 480ms cubic-bezier(.22,1,.36,1) ${delayMs}ms`,
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (hideLabel && !revealed && !isRoot) { setRevealed(true); return; }
        onSelect();
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        // V3: double-click opens the Raman Copilot dock anchored to the node.
        // Inline title editing remains available via the Inspector or the
        // node's Edit action button.
        onOpenCopilot?.({ x: e.clientX, y: e.clientY });
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onOpenCopilot?.({ x: e.clientX, y: e.clientY });
      }}
    >
      <div
        className={`group relative rounded-2xl flex items-center gap-2 ${sizeCls} ${selected ? "ring-2 ring-brand ring-offset-2 ring-offset-transparent" : ""} ${highlighted ? "ring-2 ring-amber-400" : ""}`}
        aria-label={heatmapOn && tier ? `${node.title} — ${tier} mastery` : undefined}
        style={{
          background: isRoot
            ? `linear-gradient(135deg, ${accent}f2, ${accent}dc)`
            : theme.nodeBg,
          color: isRoot ? "#ffffff" : theme.nodeText,
          boxShadow: heatmapOn && tier
            ? `${theme.nodeShadow}, ${HEATMAP_HALO[tier as MasteryTier]}`
            : theme.nodeShadow,
          borderLeft: isRoot ? "none" : `3px solid ${heatmapOn && tier ? HEATMAP_STROKE[tier as MasteryTier] : accent}`,
          backdropFilter: theme.nodeBg.includes("rgba") ? "blur(10px)" : undefined,
          fontWeight: isRoot ? 700 : 600,
          transition: "box-shadow 520ms ease, border-color 520ms ease, background 520ms ease",
        }}
      >
        <span
          className="grid place-items-center rounded-lg shrink-0"
          style={{
            width: isRoot ? 28 : 22,
            height: isRoot ? 28 : 22,
            background: isRoot ? "rgba(255,255,255,.18)" : `${accent}18`,
          }}
        >
          <Icon className={isRoot ? "size-4" : "size-3.5"} style={{ color: isRoot ? "#fff" : accent }} />
        </span>

        {editing ? (
          <input autoFocus value={val} onChange={(e) => setVal(e.target.value)}
            onBlur={() => { setEditing(false); if (val !== node.title) onRename(val); }}
            onKeyDown={(e) => {
              if (e.key === "Enter") { setEditing(false); if (val !== node.title) onRename(val); }
              if (e.key === "Escape") { setEditing(false); setVal(node.title); }
            }}
            className="bg-transparent outline-none font-semibold flex-1 min-w-0" />
        ) : showLabel ? (
          <span className="truncate">{node.title}</span>
        ) : (
          <span className="truncate italic opacity-60">Tap to reveal</span>
        )}

        {isRoot && childCount > 0 && (
          <span className="ml-1 text-[10px] font-semibold rounded-full px-1.5 py-0.5 bg-white/20 text-white/90">
            {childCount}
          </span>
        )}
        {!isRoot && childCount > 0 && (
          <span className="ml-auto text-[10px] font-semibold rounded-full px-1.5 py-0.5"
                style={{ background: `${accent}18`, color: accent }}>
            {childCount}
          </span>
        )}
        {node.learned && <CheckCircle2 className="size-3 text-emerald-500 shrink-0" />}
        {node.bookmarked && !isRoot && <Bookmark className="size-3 shrink-0" style={{ color: accent, fill: accent }} />}
        {node.revise && <RefreshCw className="size-3 text-amber-500 shrink-0" />}

        {childCount > 0 && (
          <button onClick={(e) => { e.stopPropagation(); onToggleCollapse(); }}
            className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 size-5 rounded-full bg-card ring-1 ring-border grid place-items-center hover:bg-muted transition"
            aria-label={node.collapsed ? "Expand" : "Collapse"}>
            {node.collapsed ? <ChevronRight className="size-3" /> : <ChevronDown className="size-3" />}
          </button>
        )}

        {/* Raman hover actions */}
        <div className="absolute -top-9 left-1/2 -translate-x-1/2 hidden group-hover:flex items-center gap-0.5 bg-card ring-1 ring-border rounded-xl px-1 py-1 shadow-lg z-10 whitespace-nowrap">
          <NodeAction icon={Sparkles} label="Explain" onClick={(e: any) => { e.stopPropagation(); toast.info(`Explain: ${node.title}`); }} />
          <NodeAction icon={BookOpenCheck} label="Quiz me" onClick={(e: any) => { e.stopPropagation(); toast.info(`Quiz from: ${node.title}`); }} />
          <NodeAction icon={Layers} label="Flashcards" onClick={(e: any) => { e.stopPropagation(); toast.info(`Flashcards from: ${node.title}`); }} />
          <NodeAction icon={FileText} label="Notes" onClick={(e: any) => { e.stopPropagation(); toast.info(`Notes for: ${node.title}`); }} />
          <NodeAction icon={MessageSquare} label="Ask Raman" onClick={(e: any) => { e.stopPropagation(); toast.info(`Raman: ${node.title}`); }} />
          <div className="h-4 w-px bg-border mx-0.5" />
          <NodeAction icon={Plus} label="Add child" onClick={(e: any) => { e.stopPropagation(); onAddChild(); }} />
          <NodeAction icon={Edit3} label="Edit" onClick={(e: any) => { e.stopPropagation(); setEditing(true); }} />
          {!isRoot && <NodeAction icon={Trash2} label="Delete" danger onClick={(e: any) => { e.stopPropagation(); onDelete(); }} />}
        </div>
      </div>
    </div>
  );
}

function NodeAction({ icon: Icon, label, onClick, danger }: any) {
  return (
    <button onClick={onClick} title={label}
      className={`p-1.5 rounded-lg transition ${danger ? "hover:bg-destructive/10 hover:text-destructive" : "hover:bg-muted"}`}>
      <Icon className="size-3.5" />
    </button>
  );
}

function MiniMap({
  root, pan, zoom, theme, selectedId,
  viewMode = "mindmap", crossLinks = [], focusPathId = null,
  masteryTiers = null, searchMatches = [],
}: any) {
  const positions = useMemo(() => computeLayout(root, "radial"), [root]);
  const pts = Object.values(positions) as { x: number; y: number }[];
  const ids = Object.keys(positions);

  // Ancestors + descendants of the focused node — highlighted branch.
  const focusSet: Set<string> | null = useMemo(() => {
    if (!focusPathId) return null;
    const parents: Record<string, string | null> = {};
    const rec = (n: MindNode, p: string | null) => {
      parents[n.id] = p; n.children.forEach((c) => rec(c, n.id));
    };
    rec(root, null);
    const set = new Set<string>();
    let cur: string | null = focusPathId;
    while (cur) { set.add(cur); cur = parents[cur] ?? null; }
    const addDesc = (id: string) => {
      const n = findNode(root, id); if (!n) return;
      n.children.forEach((c) => { set.add(c.id); addDesc(c.id); });
    };
    addDesc(focusPathId);
    return set;
  }, [focusPathId, root]);

  if (!pts.length) return null;
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = maxX - minX + 80, h = maxY - minY + 80;
  const palette = (theme?.colors as string[]) ?? ["#2563eb"];
  const vpW = 620 / zoom;
  const vpH = 620 / zoom;
  const vpX = -pan.x / zoom - vpW / 2;
  const vpY = -pan.y / zoom - vpH / 2;

  return (
    <div
      className="absolute bottom-3 right-3 w-44 h-32 bg-card/90 backdrop-blur ring-1 ring-border rounded-xl overflow-hidden shadow-lg p-1"
      role="img"
      aria-label={`Minimap · ${viewMode === "graph" ? "Knowledge Graph" : "Mind Map"} view`}
    >
      <svg viewBox={`${minX - 40} ${minY - 40} ${w} ${h}`} className="w-full h-full">
        {/* Cross-links only visible in Knowledge Graph mode. */}
        {viewMode === "graph" && crossLinks.map((cl: CrossLink) => {
          const a = (positions as any)[cl.from], b = (positions as any)[cl.to];
          if (!a || !b) return null;
          return (
            <line
              key={`mm-${cl.from}-${cl.to}`}
              x1={a.x} y1={a.y} x2={b.x} y2={b.y}
              stroke={palette[0]} strokeWidth="1.2" strokeDasharray="4 3" opacity="0.35"
            />
          );
        })}
        {pts.map((p, i) => {
          const id = ids[i];
          const inFocus = !focusSet || focusSet.has(id);
          const isSelected = id === selectedId;
          const isSearchHit = searchMatches.includes(id);
          const tier = masteryTiers ? masteryTiers[id] : null;
          const baseFill = tier
            ? HEATMAP_DOT[tier as MasteryTier]
            : palette[Math.min(i % palette.length, palette.length - 1)];
          return (
            <g key={id}>
              {isSelected && (
                <circle cx={p.x} cy={p.y} r={16} fill="none" stroke={palette[0]} strokeWidth="2" opacity="0.35" />
              )}
              <circle
                cx={p.x} cy={p.y}
                r={isSelected ? 10 : isSearchHit ? 8 : Math.max(3, 8 - i * 0.18)}
                fill={isSearchHit ? "#f59e0b" : baseFill}
                opacity={inFocus ? (isSelected ? 1 : 0.85) : 0.18}
              />
            </g>
          );
        })}
        <rect
          x={vpX} y={vpY} width={vpW} height={vpH}
          fill="none" stroke={palette[0]} strokeWidth="4" strokeDasharray="8 6" opacity="0.55"
          rx="8"
        />
      </svg>
    </div>
  );
}



// ---------- Inspector ----------
function Inspector({ node, themeColors, onPatch, onToggle, onAddChild, onDuplicate, onDelete }: any) {
  if (!node) {
    return (
      <aside className="bg-card border border-border rounded-2xl p-5 text-center text-sm text-muted-foreground">
        <Network className="size-8 mx-auto mb-2 opacity-50" />
        Click a node to inspect
      </aside>
    );
  }
  return (
    <aside className="bg-card border border-border rounded-2xl p-4 space-y-4 max-h-[600px] overflow-y-auto">
      <div>
        <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Title</label>
        <input value={node.title} onChange={(e) => onPatch({ title: e.target.value })}
          className="mt-1 w-full px-3 py-2 rounded-lg bg-muted/50 border border-border text-sm focus:border-brand outline-none" />
      </div>
      <div>
        <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Node type</label>
        <div className="mt-1 grid grid-cols-3 gap-1">
          {NODE_TYPES.map((t) => (
            <button key={t.value} onClick={() => onPatch({ type: t.value, color: t.color })}
              className={`p-2 rounded-lg border text-[10px] flex flex-col items-center gap-1 ${node.type === t.value ? "border-brand bg-brand-soft" : "border-border hover:border-brand/40"}`}>
              <t.icon className="size-3.5" style={{ color: t.color }} />
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground"><Palette className="inline size-3" /> Color</label>
        <div className="mt-1 flex gap-1 flex-wrap">
          {[...themeColors, "#ef4444", "#10b981", "#f59e0b", "#06b6d4"].map((c) => (
            <button key={c} onClick={() => onPatch({ color: c })}
              className={`size-6 rounded-full border-2 ${node.color === c ? "border-foreground" : "border-transparent"}`} style={{ background: c }} />
          ))}
        </div>
      </div>
      <div>
        <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Study</label>
        <div className="mt-1 space-y-1">
          <Toggle label="Mark Learned" icon={CheckCircle2} active={node.learned} onClick={() => onToggle("learned")} />
          <Toggle label="Mark for Revision" icon={RefreshCw} active={node.revise} onClick={() => onToggle("revise")} />
          <Toggle label="Bookmark" icon={Bookmark} active={node.bookmarked} onClick={() => onToggle("bookmarked")} />
        </div>
      </div>
      <div>
        <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Notes</label>
        <textarea value={node.notes ?? ""} onChange={(e) => onPatch({ notes: e.target.value })} rows={3}
          placeholder="Add personal notes..."
          className="mt-1 w-full px-3 py-2 rounded-lg bg-muted/50 border border-border text-sm focus:border-brand outline-none resize-none" />
      </div>
      <div>
        <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Link with</label>
        <div className="mt-1 grid grid-cols-2 gap-1">
          {[
            { l: "Flashcards", i: Layers }, { l: "Quiz", i: BookOpenCheck },
            { l: "Notes", i: FileText }, { l: "Study Plan", i: CalendarRange },
            { l: "Raman Chat", i: MessageSquare },
          ].map((x) => (
            <button key={x.l} onClick={() => toast.info(`Linked to ${x.l} (placeholder)`)} className="p-2 rounded-lg border border-border text-[10px] hover:border-brand hover:text-brand flex items-center gap-1 justify-center">
              <x.i className="size-3" /> {x.l}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 pt-2 border-t border-border">
        <button onClick={onAddChild} className="p-2 rounded-lg bg-brand-soft text-brand text-[10px] font-semibold flex flex-col items-center gap-1"><Plus className="size-3" /> Child</button>
        <button onClick={onDuplicate} className="p-2 rounded-lg bg-muted text-[10px] font-semibold flex flex-col items-center gap-1"><Copy className="size-3" /> Duplicate</button>
        <button onClick={onDelete} className="p-2 rounded-lg bg-destructive/10 text-destructive text-[10px] font-semibold flex flex-col items-center gap-1"><Trash2 className="size-3" /> Delete</button>
      </div>
    </aside>
  );
}

function Toggle({ label, icon: Icon, active, onClick }: any) {
  return (
    <button onClick={onClick} className={`w-full px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition ${active ? "bg-brand-soft text-brand" : "bg-muted/50 hover:bg-muted"}`}>
      <Icon className="size-3.5" /> {label}
      {active && <CheckCircle2 className="ml-auto size-3" />}
    </button>
  );
}
