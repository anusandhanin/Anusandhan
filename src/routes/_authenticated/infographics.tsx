import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  Image as ImageIcon, Plus, Search, Pin, Folder, Star, Trash2, Copy, Archive,
  Download, Share2, Maximize2, Minimize2, ZoomIn, ZoomOut, Undo2, Redo2,
  Wand2, Sparkles, FileText, Layers, BookOpenCheck, CalendarRange, Upload,
  MessageSquare, Brain, Network, Printer, FileDown, Link2, MoreHorizontal,
  Edit3, X, Eye, Filter, RefreshCw, Palette, Type, Shapes, BarChart3,
  GitBranch, Workflow, Scale, ListTree, RotateCw, TrendingUp, BookOpen,
  ClipboardList, FileBadge, NotebookPen, Lightbulb, Microscope, Cog,
  Landmark, DollarSign, Grid3x3, AlignLeft, MoveUp, MoveDown, ChevronLeft,
  ChevronRight, Check, Heart, Bookmark, ArrowRight, MousePointer2,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { RamanRecommends } from "@/components/ai/shared/raman-recommends";
import { recordLearningEvent, syncMissionProgress } from "@/lib/learning-engine";
import { toast } from "sonner";
import { buildInfographicPDF, type InfographicBlock } from "@/lib/pdf";
import { Wizard as GenerationWizard, type WizardResult } from "@/features/infographics/wizard";
import { StudioEditor } from "@/features/infographics/editor";

export const Route = createFileRoute("/_authenticated/infographics")({
  head: () => ({
    meta: [
      { title: "Infographics — Anusandhan" },
      { name: "description", content: "Turn any topic into printable, memorable visual notes in seconds." },
      { property: "og:title", content: "Infographics — Anusandhan" },
      { property: "og:description", content: "Create beautiful study visuals: flowcharts, timelines, mind maps and revision sheets." },
    ],
  }),
  component: InfographicsStudio,
});


// ---------- Types ----------
type TemplateKey =
  | "summary" | "concept" | "timeline" | "process" | "comparison"
  | "hierarchy" | "cycle" | "stats" | "revision" | "cheatsheet"
  | "onepage" | "memory" | "scientific" | "engineering" | "historical"
  | "commerce";

type SourceKey =
  | "pdf" | "image" | "notes" | "flashcards" | "quiz" | "tutor"
  | "mindmap" | "studyplan" | "topic" | "subject";

type BlockKind =
  | "heading" | "subheading" | "text" | "bullet" | "callout" | "stat"
  | "formula" | "definition" | "example" | "tip" | "warning" | "step"
  | "badge" | "divider" | "icon" | "shape" | "chart" | "table" | "image";

type Block = {
  id: string;
  kind: BlockKind;
  content: string;
  color: string;
  bg?: string;
  icon?: string;
  // grid position
  col: number;
  row: number;
  w: number;
  h: number;
};

type Infographic = {
  id: string;
  title: string;
  template: TemplateKey;
  theme: string;
  orientation: "portrait" | "landscape";
  blocks: Block[];
  folderId?: string | null;
  pinned?: boolean;
  favorite?: boolean;
  archived?: boolean;
  views: number;
  downloads: number;
  createdAt: number;
  updatedAt: number;
};

type FolderRec = { id: string; name: string };

// ---------- Constants ----------
const TEMPLATES: { value: TemplateKey; label: string; icon: any; emoji: string; desc: string }[] = [
  { value: "summary", label: "Summary Infographic", icon: FileText, emoji: "📊", desc: "Quick subject overview" },
  { value: "concept", label: "Concept Overview", icon: Brain, emoji: "🌳", desc: "Tree of ideas" },
  { value: "timeline", label: "Timeline", icon: TrendingUp, emoji: "📅", desc: "Events in order" },
  { value: "process", label: "Process Flow", icon: Workflow, emoji: "🔄", desc: "Steps and arrows" },
  { value: "comparison", label: "Comparison Chart", icon: Scale, emoji: "⚖", desc: "Side-by-side" },
  { value: "hierarchy", label: "Hierarchy", icon: ListTree, emoji: "🧬", desc: "Top down levels" },
  { value: "cycle", label: "Cycle Diagram", icon: RotateCw, emoji: "🔁", desc: "Looped process" },
  { value: "stats", label: "Statistics", icon: BarChart3, emoji: "📈", desc: "Numbers and bars" },
  { value: "revision", label: "Exam Revision Sheet", icon: BookOpen, emoji: "📚", desc: "Dense recap" },
  { value: "cheatsheet", label: "Cheat Sheet", icon: ClipboardList, emoji: "📄", desc: "Quick reference" },
  { value: "onepage", label: "One-Page Notes", icon: NotebookPen, emoji: "📝", desc: "All on one page" },
  { value: "memory", label: "Memory Tricks", icon: Lightbulb, emoji: "🧠", desc: "Mnemonics" },
  { value: "scientific", label: "Scientific Process", icon: Microscope, emoji: "🔬", desc: "Steps of inquiry" },
  { value: "engineering", label: "Engineering Workflow", icon: Cog, emoji: "⚙", desc: "Design to ship" },
  { value: "historical", label: "Historical Events", icon: Landmark, emoji: "🏛", desc: "Dates and impact" },
  { value: "commerce", label: "Commerce & Economics", icon: DollarSign, emoji: "💰", desc: "Markets & data" },
];

const SOURCES: { value: SourceKey; label: string; icon: any }[] = [
  { value: "topic", label: "Manual Topic", icon: Edit3 },
  { value: "subject", label: "Entire Subject", icon: BookOpen },
  { value: "pdf", label: "Upload PDF", icon: FileText },
  { value: "image", label: "Upload Image", icon: ImageIcon },
  { value: "notes", label: "Notes", icon: FileText },
  { value: "flashcards", label: "Flashcards", icon: Layers },
  { value: "quiz", label: "Quiz Results", icon: BookOpenCheck },
  { value: "tutor", label: "Raman Tutor", icon: MessageSquare },
  { value: "mindmap", label: "Mind Maps", icon: Network },
  { value: "studyplan", label: "Study Plans", icon: CalendarRange },
];

const THEMES: { id: string; label: string; primary: string; bg: string; accent: string }[] = [
  { id: "ocean", label: "Ocean", primary: "#0ea5e9", bg: "#f0f9ff", accent: "#7c3aed" },
  { id: "sunset", label: "Sunset", primary: "#f97316", bg: "#fff7ed", accent: "#dc2626" },
  { id: "forest", label: "Forest", primary: "#10b981", bg: "#ecfdf5", accent: "#0891b2" },
  { id: "violet", label: "Violet", primary: "#8b5cf6", bg: "#f5f3ff", accent: "#ec4899" },
  { id: "mono", label: "Mono", primary: "#111827", bg: "#f9fafb", accent: "#6b7280" },
  { id: "academy", label: "Academy", primary: "#1d4ed8", bg: "#eff6ff", accent: "#f59e0b" },
];

const BLOCK_PALETTE: { kind: BlockKind; label: string; icon: any }[] = [
  { kind: "heading", label: "Heading", icon: Type },
  { kind: "subheading", label: "Subheading", icon: AlignLeft },
  { kind: "text", label: "Text", icon: AlignLeft },
  { kind: "bullet", label: "Bullet List", icon: ListTree },
  { kind: "callout", label: "Callout", icon: Lightbulb },
  { kind: "stat", label: "Stat", icon: BarChart3 },
  { kind: "formula", label: "Formula", icon: Sparkles },
  { kind: "definition", label: "Definition", icon: BookOpen },
  { kind: "example", label: "Example", icon: Lightbulb },
  { kind: "tip", label: "Exam Tip", icon: Star },
  { kind: "warning", label: "Common Mistake", icon: X },
  { kind: "step", label: "Numbered Step", icon: ArrowRight },
  { kind: "badge", label: "Badge", icon: FileBadge },
  { kind: "divider", label: "Divider", icon: Minimize2 },
  { kind: "icon", label: "Icon", icon: Sparkles },
  { kind: "shape", label: "Shape", icon: Shapes },
  { kind: "chart", label: "Chart", icon: BarChart3 },
  { kind: "table", label: "Table", icon: Grid3x3 },
];

const SMART_SECTIONS = [
  "Key Concepts", "Definitions", "Formulas", "Examples", "Important Dates",
  "Important Points", "Common Mistakes", "Exam Tips", "Memory Tricks",
  "Revision Notes", "FAQ", "Quick Facts",
];

const GRID_COLS = 12;

// ---------- Helpers ----------
const uid = () => Math.random().toString(36).slice(2, 10);
const LS_KEY = "anusandhan.infographics.v1";
const LS_FOLDERS = "anusandhan.infographics.folders.v1";

function loadInfographics(): Infographic[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(LS_KEY) || "[]"); } catch { return []; }
}
function saveInfographics(items: Infographic[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS_KEY, JSON.stringify(items));
}
function loadFolders(): FolderRec[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(LS_FOLDERS) || "[]"); } catch { return []; }
}
function saveFolders(items: FolderRec[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS_FOLDERS, JSON.stringify(items));
}

// Placeholder AI generator — produces a template-aware block layout.
function generateBlocks(template: TemplateKey, topic: string, theme: string): Block[] {
  const t = THEMES.find((x) => x.id === theme) || THEMES[0];
  const make = (
    kind: BlockKind, content: string, col: number, row: number, w: number, h: number,
    extra: Partial<Block> = {}
  ): Block => ({
    id: uid(), kind, content, color: t.primary, bg: t.bg, col, row, w, h, ...extra,
  });

  const title = topic || "Untitled Topic";
  const tmpl = TEMPLATES.find((x) => x.value === template)!;

  const base: Block[] = [
    make("heading", `${tmpl.emoji} ${title}`, 0, 0, 12, 2),
    make("subheading", tmpl.label, 0, 2, 12, 1, { color: t.accent }),
  ];

  const pad = (text: string) => `${text} — about ${title}`;

  switch (template) {
    case "summary":
      return [
        ...base,
        make("definition", pad("A concise definition"), 0, 3, 6, 3),
        make("stat", "85%\nMastery target", 6, 3, 3, 3, { color: t.accent }),
        make("stat", "10\nKey ideas", 9, 3, 3, 3, { color: t.primary }),
        make("bullet", "• Concept one\n• Concept two\n• Concept three\n• Concept four", 0, 6, 6, 4),
        make("callout", pad("Why it matters"), 6, 6, 6, 2),
        make("tip", "Exam tip: focus on definitions and examples.", 6, 8, 6, 2),
      ];
    case "timeline":
    case "historical":
      return [
        ...base,
        make("step", "1\nEarly events", 0, 3, 4, 3),
        make("step", "2\nKey turning point", 4, 3, 4, 3),
        make("step", "3\nModern impact", 8, 3, 4, 3),
        make("text", pad("Detailed notes"), 0, 6, 12, 4),
      ];
    case "process":
    case "engineering":
    case "scientific":
      return [
        ...base,
        make("step", "Step 1\nObserve", 0, 3, 3, 3),
        make("step", "Step 2\nHypothesize", 3, 3, 3, 3),
        make("step", "Step 3\nTest", 6, 3, 3, 3),
        make("step", "Step 4\nConclude", 9, 3, 3, 3),
        make("callout", pad("Process notes"), 0, 6, 12, 3),
      ];
    case "comparison":
      return [
        ...base,
        make("subheading", "Option A", 0, 3, 6, 1, { color: t.primary }),
        make("subheading", "Option B", 6, 3, 6, 1, { color: t.accent }),
        make("bullet", "• Pro one\n• Pro two\n• Pro three", 0, 4, 6, 4),
        make("bullet", "• Pro one\n• Pro two\n• Pro three", 6, 4, 6, 4),
        make("warning", "Common mistake comparing these.", 0, 8, 12, 2),
      ];
    case "hierarchy":
    case "concept":
      return [
        ...base,
        make("callout", title, 4, 3, 4, 2, { color: t.primary }),
        make("text", "Branch A", 0, 5, 4, 2),
        make("text", "Branch B", 4, 5, 4, 2),
        make("text", "Branch C", 8, 5, 4, 2),
        make("bullet", "• Detail one\n• Detail two", 0, 7, 12, 3),
      ];
    case "cycle":
      return [
        ...base,
        make("step", "Phase 1", 0, 3, 6, 3),
        make("step", "Phase 2", 6, 3, 6, 3),
        make("step", "Phase 3", 0, 6, 6, 3),
        make("step", "Phase 4", 6, 6, 6, 3),
      ];
    case "stats":
    case "commerce":
      return [
        ...base,
        make("stat", "₹2.4T\nMarket size", 0, 3, 4, 3),
        make("stat", "12%\nGrowth", 4, 3, 4, 3),
        make("stat", "78%\nAdoption", 8, 3, 4, 3),
        make("chart", "[Bar chart placeholder]", 0, 6, 12, 4),
      ];
    case "revision":
    case "onepage":
    case "cheatsheet":
      return [
        ...base,
        make("definition", pad("Definition"), 0, 3, 6, 3),
        make("formula", "f(x) = ax² + bx + c", 6, 3, 6, 3),
        make("bullet", "• Point one\n• Point two\n• Point three\n• Point four", 0, 6, 6, 4),
        make("tip", "Quick exam tip.", 6, 6, 6, 2),
        make("warning", "Watch out: common error.", 6, 8, 6, 2),
      ];
    case "memory":
      return [
        ...base,
        make("callout", `Mnemonic for ${title}`, 0, 3, 12, 3, { color: t.accent }),
        make("bullet", "• Letter A — Anchor\n• Letter B — Bridge\n• Letter C — Climb", 0, 6, 12, 4),
      ];
    default:
      return base;
  }
}

function emptyInfographic(template: TemplateKey, topic: string, theme: string): Infographic {
  return {
    id: uid(),
    title: topic || "Untitled Infographic",
    template, theme,
    orientation: "portrait",
    blocks: generateBlocks(template, topic, theme),
    folderId: null,
    views: 0, downloads: 0,
    createdAt: Date.now(), updatedAt: Date.now(),
  };
}

// ---------- Component ----------
function InfographicsStudio() {
  const [items, setItems] = useState<Infographic[]>([]);
  const [folders, setFolders] = useState<FolderRec[]>([]);
  const [search, setSearch] = useState("");
  const [activeFolder, setActiveFolder] = useState<string | "all" | "favs" | "archive">("all");
  const [filterTemplate, setFilterTemplate] = useState<TemplateKey | "all">("all");
  const [sort, setSort] = useState<"updated" | "name" | "views">("updated");
  const [view, setView] = useState<"library" | "generator" | "editor">("library");
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    setItems(loadInfographics());
    setFolders(loadFolders());
  }, []);

  useEffect(() => { saveInfographics(items); }, [items]);
  useEffect(() => { saveFolders(folders); }, [folders]);

  const visible = useMemo(() => {
    let list = items.slice();
    if (activeFolder === "favs") list = list.filter((i) => i.favorite);
    else if (activeFolder === "archive") list = list.filter((i) => i.archived);
    else if (activeFolder !== "all") list = list.filter((i) => i.folderId === activeFolder);
    else list = list.filter((i) => !i.archived);
    if (filterTemplate !== "all") list = list.filter((i) => i.template === filterTemplate);
    if (search) list = list.filter((i) => i.title.toLowerCase().includes(search.toLowerCase()));
    list.sort((a, b) => {
      if (sort === "name") return a.title.localeCompare(b.title);
      if (sort === "views") return b.views - a.views;
      return b.updatedAt - a.updatedAt;
    });
    list.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
    return list;
  }, [items, activeFolder, filterTemplate, search, sort]);

  const stats = useMemo(() => ({
    total: items.length,
    recent: items.filter((i) => Date.now() - i.updatedAt < 7 * 86400_000).length,
    downloads: items.reduce((s, i) => s + i.downloads, 0),
    views: items.reduce((s, i) => s + i.views, 0),
    topics: new Set(items.map((i) => i.title)).size,
  }), [items]);

  const editing = items.find((i) => i.id === editingId) || null;

  const update = (id: string, patch: Partial<Infographic>) => {
    setItems((arr) => arr.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: Date.now() } : i)));
  };

  const createFolder = () => {
    const name = prompt("Folder name");
    if (!name) return;
    setFolders((f) => [...f, { id: uid(), name }]);
  };

  const openEditor = (id: string) => {
    update(id, { views: (items.find((i) => i.id === id)?.views || 0) + 1 });
    setEditingId(id);
    setView("editor");
  };

  return (
    <AppShell>
      <PageCanvas>
      {view === "library" && (
        <Library
          stats={stats}
          folders={folders}
          activeFolder={activeFolder}
          setActiveFolder={setActiveFolder}
          createFolder={createFolder}
          search={search}
          setSearch={setSearch}
          filterTemplate={filterTemplate}
          setFilterTemplate={setFilterTemplate}
          sort={sort}
          setSort={setSort}
          items={visible}
          onNew={() => setView("generator")}
          onOpen={openEditor}
          onUpdate={update}
          onDuplicate={(id: string) => {
            const src = items.find((i) => i.id === id);
            if (!src) return;
            const copy = { ...src, id: uid(), title: src.title + " (copy)", createdAt: Date.now(), updatedAt: Date.now() };
            setItems((a) => [copy, ...a]);
            toast.success("Duplicated");
          }}
          onDelete={(id: string) => {
            setItems((a) => a.filter((i) => i.id !== id));
            toast.success("Deleted");
          }}
        />
      )}
      {view === "generator" && (
        <GenerationWizard
          onCancel={() => setView("library")}
          onGenerate={(r: WizardResult) => {
            const template = (r.template as TemplateKey);
            const themeId = r.routeTheme;
            const g = emptyInfographic(template, r.title, themeId);
            g.orientation = r.orientation;
            if (r.sections && r.sections.length) {
              const lines = r.sections.map((s) => {
                const bullets = Array.isArray(s.bullets) ? s.bullets.map((b) => `• ${b}`).join("\n") : "";
                return `${s.heading ?? ""}\n${bullets}${s.stat ? `\n${s.stat}` : ""}`.trim();
              });
              let idx = 0;
              for (const b of g.blocks) {
                if (b.kind === "text" && idx < lines.length) { b.content = lines[idx++]; }
              }
            }
            setItems((a) => [g, ...a]);
            setEditingId(g.id);
            setView("editor");
            void (async () => {
              await recordLearningEvent({
                event_type: "infographic_created",
                source: "infographics",
                topic: r.title,
                metadata: { template, theme: themeId, orientation: r.orientation },
              });
              await syncMissionProgress();
            })();
            toast.success("Infographic created");
          }}
        />
      )}
      {view === "editor" && editing && (
        <StudioEditor
          infographic={editing as any}
          onClose={() => { setEditingId(null); setView("library"); }}
          onChange={(patch) => update(editing.id, patch as any)}
          onDownloadInc={() => update(editing.id, { downloads: editing.downloads + 1 })}
        />
      )}
      <RamanRecommends
        items={[
          { key: "notes", icon: "📝", label: "Generate notes", sub: "Full notes on the topic", to: "/ai/notes" },
          { key: "quiz", icon: "🧠", label: "Practice quiz", sub: "Test the concepts", to: "/ai/quiz-studio" },
          { key: "flash", icon: "🗂", label: "Flashcards", sub: "Memorize the key points", to: "/ai/flashcards-studio" },
          { key: "mind", icon: "🗺", label: "Mind map", sub: "Visualize connections", to: "/mind-maps" },
        ]}
      />
          </PageCanvas>
    </AppShell>
  );
}


// ---------- Library View ----------
function Library({
  stats, folders, activeFolder, setActiveFolder, createFolder,
  search, setSearch, filterTemplate, setFilterTemplate, sort, setSort,
  items, onNew, onOpen, onUpdate, onDuplicate, onDelete,
}: any) {
  const hasContent = items.length > 0;
  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand-soft via-card to-card p-8 sm:p-12">
        <div className="absolute -top-16 -right-16 size-64 rounded-full bg-brand/10 blur-3xl pointer-events-none" />
        <div className="relative grid lg:grid-cols-[1fr_auto] gap-8 items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-brand mb-3">
              <Sparkles className="size-3" /> Visual learning studio
            </div>
            <h1 className="font-heading text-4xl sm:text-5xl font-bold leading-tight tracking-tight">
              Create beautiful study visuals
            </h1>
            <p className="text-muted-foreground mt-3 text-lg leading-relaxed">
              Turn any topic into printable, memorable visual notes in seconds.
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              <button onClick={onNew} className="inline-flex items-center gap-2 rounded-full bg-brand text-brand-foreground px-6 py-3 text-sm font-semibold hover:opacity-90 transition shadow-lg shadow-brand/20">
                <Sparkles className="size-4" /> Generate infographic
              </button>
              <button onClick={onNew} className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-6 py-3 text-sm font-semibold hover:border-brand transition">
                <Grid3x3 className="size-4" /> Browse templates
              </button>
            </div>
          </div>
          <div className="hidden lg:grid grid-cols-2 gap-3 max-w-sm">
            {TEMPLATES.slice(0, 4).map((t, i) => {
              const theme = THEMES[i % THEMES.length];
              return (
                <div key={t.value} className="aspect-square rounded-2xl p-3 shadow-sm" style={{ background: theme.bg }}>
                  <div className="h-2 rounded-full mb-2" style={{ background: theme.primary, width: "70%" }} />
                  <div className="h-1.5 rounded-full mb-3 bg-muted" style={{ width: "40%" }} />
                  <div className="grid grid-cols-2 gap-1.5">
                    {Array.from({ length: 4 }).map((_, k) => (
                      <div key={k} className="aspect-square rounded-md" style={{ background: k % 2 ? theme.accent + "40" : theme.primary + "30" }} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Stats only when user has content */}
      {hasContent && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Total", v: stats.total, icon: ImageIcon },
            { label: "Recent", v: stats.recent, icon: RefreshCw },
            { label: "Views", v: stats.views, icon: Eye },
            { label: "Downloads", v: stats.downloads, icon: Download },
            { label: "Topics", v: stats.topics, icon: BookOpen },
          ].map((s) => (
            <div key={s.label} className="bg-card border border-border rounded-2xl p-4">
              <div className="flex items-center gap-2 text-muted-foreground text-xs"><s.icon className="size-3.5" /> {s.label}</div>
              <div className="font-heading text-2xl font-bold mt-1">{s.v}</div>
            </div>
          ))}
        </div>
      )}

      {/* Template gallery — shown when library is empty */}
      {!hasContent && (
        <section>
          <div className="flex items-end justify-between mb-4">
            <div>
              <h2 className="font-heading text-2xl font-bold">Start from a template</h2>
              <p className="text-muted-foreground text-sm mt-1">Professionally designed layouts across every subject.</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {TEMPLATES.map((t, i) => {
              const theme = THEMES[i % THEMES.length];
              return (
                <button key={t.value} onClick={onNew}
                  className="group text-left rounded-2xl border border-border bg-card overflow-hidden hover:border-brand hover:shadow-md transition">
                  <div className="aspect-[4/3] relative p-4" style={{ background: theme.bg }}>
                    <div className="absolute top-3 right-3 text-2xl">{t.emoji}</div>
                    <div className="h-2 rounded-full mb-2" style={{ background: theme.primary, width: "55%" }} />
                    <div className="h-1.5 rounded-full mb-3 bg-white/60" style={{ width: "35%" }} />
                    <div className="grid grid-cols-3 gap-1.5">
                      {Array.from({ length: 6 }).map((_, k) => (
                        <div key={k} className="aspect-square rounded-md" style={{ background: k % 2 ? theme.accent + "40" : theme.primary + "30" }} />
                      ))}
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="font-semibold text-sm leading-tight">{t.label}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">{t.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}


      <div className="grid lg:grid-cols-[240px_1fr] gap-6">
        {/* Sidebar */}
        <aside className="space-y-3">
          <div className="bg-card border border-border rounded-2xl p-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-2 mb-2">Library</div>
            {[
              { id: "all", label: "All Infographics", icon: ImageIcon },
              { id: "favs", label: "Favorites", icon: Heart },
              { id: "archive", label: "Archive", icon: Archive },
            ].map((s) => {
              const active = activeFolder === s.id;
              return (
                <button key={s.id} onClick={() => setActiveFolder(s.id as any)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium ${active ? "bg-brand text-brand-foreground" : "hover:bg-muted text-muted-foreground"}`}>
                  <s.icon className="size-4" /> {s.label}
                </button>
              );
            })}
          </div>
          <div className="bg-card border border-border rounded-2xl p-3">
            <div className="flex items-center justify-between px-2 mb-2">
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Folders</div>
              <button onClick={createFolder} className="text-muted-foreground hover:text-foreground"><Plus className="size-3.5" /></button>
            </div>
            {folders.length === 0 && <p className="px-2 text-xs text-muted-foreground">No folders yet</p>}
            {folders.map((f: FolderRec) => {
              const active = activeFolder === f.id;
              return (
                <button key={f.id} onClick={() => setActiveFolder(f.id)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium ${active ? "bg-brand text-brand-foreground" : "hover:bg-muted text-muted-foreground"}`}>
                  <Folder className="size-4" /> {f.name}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search infographics…"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-card border border-border text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <select value={filterTemplate} onChange={(e) => setFilterTemplate(e.target.value as any)}
              className="px-3 py-2 rounded-xl bg-card border border-border text-sm">
              <option value="all">All templates</option>
              {TEMPLATES.map((t) => <option key={t.value} value={t.value}>{t.emoji} {t.label}</option>)}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value as any)}
              className="px-3 py-2 rounded-xl bg-card border border-border text-sm">
              <option value="updated">Recently updated</option>
              <option value="name">Name A→Z</option>
              <option value="views">Most viewed</option>
            </select>
          </div>

          {items.length === 0 ? (
            <div className="bg-card border border-dashed border-border rounded-3xl p-12 text-center">
              <div className="size-14 mx-auto rounded-2xl bg-brand-soft grid place-items-center mb-3"><ImageIcon className="size-6 text-brand" /></div>
              <h2 className="font-heading text-xl font-bold mb-1">No infographics yet</h2>
              <p className="text-muted-foreground text-sm mb-4">Generate your first visual study sheet in seconds.</p>
              <button onClick={onNew} className="inline-flex items-center gap-2 rounded-full bg-brand text-brand-foreground px-5 py-2.5 text-sm font-semibold">
                <Sparkles className="size-4" /> Create infographic
              </button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {items.map((i: Infographic) => {
                const t = TEMPLATES.find((x) => x.value === i.template);
                const theme = THEMES.find((x) => x.id === i.theme) || THEMES[0];
                return (
                  <article key={i.id} className="group bg-card border border-border rounded-2xl overflow-hidden hover:border-brand transition flex flex-col">
                    <button onClick={() => onOpen(i.id)} className="text-left">
                      <div className="aspect-[4/3] relative overflow-hidden" style={{ background: theme.bg }}>
                        <div className="absolute inset-3 flex flex-col gap-1.5">
                          <div className="h-3 rounded-full" style={{ background: theme.primary, width: "60%" }} />
                          <div className="h-2 rounded-full bg-muted" style={{ width: "40%" }} />
                          <div className="grid grid-cols-3 gap-1.5 mt-2 flex-1">
                            {Array.from({ length: 6 }).map((_, k) => (
                              <div key={k} className="rounded-md" style={{ background: k % 2 ? theme.accent + "33" : theme.primary + "22" }} />
                            ))}
                          </div>
                        </div>
                        <div className="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/90 backdrop-blur">
                          {t?.emoji} {t?.label}
                        </div>
                      </div>
                    </button>
                    <div className="p-4 flex-1 flex flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-heading font-bold leading-snug line-clamp-2">{i.title}</h3>
                        {i.pinned && <Pin className="size-3.5 text-brand shrink-0" />}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-1">
                        <span className="flex items-center gap-1"><Eye className="size-3" /> {i.views}</span>
                        <span className="flex items-center gap-1"><Download className="size-3" /> {i.downloads}</span>
                        <span>{new Date(i.updatedAt).toLocaleDateString()}</span>
                      </div>
                      <div className="mt-3 pt-3 border-t border-border flex items-center gap-1">
                        <IconBtn label="Pin" onClick={() => onUpdate(i.id, { pinned: !i.pinned })} active={i.pinned}><Pin className="size-3.5" /></IconBtn>
                        <IconBtn label="Favorite" onClick={() => onUpdate(i.id, { favorite: !i.favorite })} active={i.favorite}><Heart className="size-3.5" /></IconBtn>
                        <IconBtn label="Archive" onClick={() => onUpdate(i.id, { archived: !i.archived })} active={i.archived}><Archive className="size-3.5" /></IconBtn>
                        <IconBtn label="Duplicate" onClick={() => onDuplicate(i.id)}><Copy className="size-3.5" /></IconBtn>
                        <IconBtn label="Delete" onClick={() => onDelete(i.id)}><Trash2 className="size-3.5" /></IconBtn>
                        <button onClick={() => onOpen(i.id)} className="ml-auto text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1">
                          Open <ChevronRight className="size-3" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function IconBtn({ children, onClick, active, label }: any) {
  return (
    <button onClick={onClick} title={label}
      className={`size-7 grid place-items-center rounded-lg transition ${active ? "bg-brand text-brand-foreground" : "hover:bg-muted text-muted-foreground"}`}>
      {children}
    </button>
  );
}

// ---------- Generator View ----------
function Generator({ folders, onCancel, onCreate }: any) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [source, setSource] = useState<SourceKey>("topic");
  const [topic, setTopic] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [template, setTemplate] = useState<TemplateKey>("summary");
  const [theme, setTheme] = useState("ocean");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      const attachments: { bucket: string; path: string; name: string; mimeType: string }[] = [];
      const { supabase: sb } = await import("@/integrations/supabase/client");
      const { data: u } = await sb.auth.getUser();
      const uidUser = u.user?.id;
      if (uidUser) for (const f of files) {
        const path = `${uidUser}/info-${Date.now()}-${f.name}`;
        const { error } = await sb.storage.from("tutor-uploads").upload(path, f);
        if (!error) attachments.push({ bucket: "tutor-uploads", path, name: f.name, mimeType: f.type || "application/octet-stream" });
      }
      const { generateInfographic } = await import("@/lib/ai.functions");
      const res: any = await generateInfographic({ data: { topic: topic || "New Infographic", attachments: attachments.length ? attachments : undefined } }).catch(() => null);
      const title = res?.title || topic || "New Infographic";
      const g = emptyInfographic(template, title, theme);
      g.orientation = orientation;
      g.folderId = folderId;
      if (res && Array.isArray(res.sections) && res.sections.length) {
        const lines = res.sections.map((s: any) => {
          const bullets = Array.isArray(s.bullets) ? s.bullets.map((b: string) => `• ${b}`).join("\n") : "";
          return `${s.heading ?? ""}\n${bullets}${s.stat ? `\n${s.stat}` : ""}`.trim();
        });
        let idx = 0;
        for (const b of g.blocks) {
          if (b.kind === "text" && idx < lines.length) {
            b.content = lines[idx++];
          }
        }
      }
      onCreate(g);
      void (async () => {
        await recordLearningEvent({
          event_type: "infographic_created",
          source: "infographics",
          topic: title,
          metadata: { template, theme, orientation, attachments: files.length },
        });
        await syncMissionProgress();
      })();
    } catch (e: any) {
      toast.error(e?.message || "AI generation failed");
      const g = emptyInfographic(template, topic || "New Infographic", theme);
      g.orientation = orientation;
      g.folderId = folderId;
      onCreate(g);
    } finally {
      setBusy(false);
    }
  };


  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <button onClick={onCancel} className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-2">
            <ChevronLeft className="size-3" /> Back to library
          </button>
          <h1 className="font-heading text-3xl font-bold">Generate Infographic</h1>
          <p className="text-muted-foreground mt-1">3 steps to a beautiful visual study sheet.</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {[1, 2, 3].map((n) => (
            <div key={n} className={`size-7 grid place-items-center rounded-full font-bold ${step >= n ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground"}`}>
              {step > n ? <Check className="size-3.5" /> : n}
            </div>
          ))}
        </div>
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <h2 className="font-heading text-xl font-bold">Choose a source</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {SOURCES.map((s) => {
              const active = source === s.value;
              return (
                <button key={s.value} onClick={() => setSource(s.value)}
                  className={`p-4 rounded-2xl border text-left transition ${active ? "border-brand bg-brand-soft" : "border-border bg-card hover:border-brand/50"}`}>
                  <s.icon className={`size-5 mb-2 ${active ? "text-brand" : "text-muted-foreground"}`} />
                  <div className="font-semibold text-sm">{s.label}</div>
                </button>
              );
            })}
          </div>

          <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
            {(source === "topic" || source === "subject") && (
              <div>
                <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Topic</label>
                <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Newton's Laws of Motion"
                  className="mt-1 w-full px-4 py-3 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
            )}
            {(source === "pdf" || source === "image") && (
              <div>
                <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Upload</label>
                <label className="mt-1 flex items-center justify-center gap-2 border border-dashed border-border rounded-xl py-8 cursor-pointer hover:border-brand">
                  <Upload className="size-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">{files.length ? `${files.length} file(s)` : "Drop or click to upload"}</span>
                  <input type="file" multiple className="hidden"
                    accept={source === "pdf" ? "application/pdf" : "image/*"}
                    onChange={(e) => setFiles(Array.from(e.target.files || []))} />
                </label>
                <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Title (optional)"
                  className="mt-3 w-full px-4 py-3 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
            )}
            {["notes", "flashcards", "quiz", "tutor", "mindmap", "studyplan"].includes(source) && (
              <div>
                <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Title</label>
                <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={`Generated from ${source}`}
                  className="mt-1 w-full px-4 py-3 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-ring" />
                <p className="text-xs text-muted-foreground mt-2">AI will pull content from your {source} when GPT-5.5 is connected.</p>
              </div>
            )}
          </div>
          <div className="flex justify-end">
            <button onClick={() => setStep(2)} className="inline-flex items-center gap-2 rounded-full bg-brand text-brand-foreground px-5 py-2.5 text-sm font-semibold">
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <h2 className="font-heading text-xl font-bold">Pick a template</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {TEMPLATES.map((t) => {
              const active = template === t.value;
              return (
                <button key={t.value} onClick={() => setTemplate(t.value)}
                  className={`p-4 rounded-2xl border text-left transition ${active ? "border-brand bg-brand-soft" : "border-border bg-card hover:border-brand/50"}`}>
                  <div className="text-2xl mb-1">{t.emoji}</div>
                  <div className="font-semibold text-sm">{t.label}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{t.desc}</div>
                </button>
              );
            })}
          </div>
          <div className="flex justify-between">
            <button onClick={() => setStep(1)} className="text-sm font-semibold text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
              <ChevronLeft className="size-4" /> Back
            </button>
            <button onClick={() => setStep(3)} className="inline-flex items-center gap-2 rounded-full bg-brand text-brand-foreground px-5 py-2.5 text-sm font-semibold">
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <h2 className="font-heading text-xl font-bold">Theme & layout</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {THEMES.map((t) => {
              const active = theme === t.id;
              return (
                <button key={t.id} onClick={() => setTheme(t.id)}
                  className={`p-4 rounded-2xl border text-left transition ${active ? "border-brand ring-2 ring-brand/30" : "border-border hover:border-brand/50"}`}
                  style={{ background: t.bg }}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="size-5 rounded-full" style={{ background: t.primary }} />
                    <span className="size-5 rounded-full" style={{ background: t.accent }} />
                  </div>
                  <div className="font-semibold text-sm">{t.label}</div>
                </button>
              );
            })}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="bg-card border border-border rounded-2xl p-4">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Orientation</label>
              <div className="mt-2 flex gap-2">
                {(["portrait", "landscape"] as const).map((o) => (
                  <button key={o} onClick={() => setOrientation(o)}
                    className={`flex-1 py-2 rounded-xl text-sm font-medium border ${orientation === o ? "border-brand bg-brand-soft text-brand" : "border-border"}`}>
                    {o === "portrait" ? "A4 Portrait" : "A4 Landscape"}
                  </button>
                ))}
              </div>
            </div>
            <div className="bg-card border border-border rounded-2xl p-4">
              <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Folder</label>
              <select value={folderId || ""} onChange={(e) => setFolderId(e.target.value || null)}
                className="mt-2 w-full px-3 py-2 rounded-xl bg-background border border-border text-sm">
                <option value="">No folder</option>
                {folders.map((f: FolderRec) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
          </div>

          <div className="flex justify-between">
            <button onClick={() => setStep(2)} className="text-sm font-semibold text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
              <ChevronLeft className="size-4" /> Back
            </button>
            <button onClick={create} disabled={busy}
              className="inline-flex items-center gap-2 rounded-full bg-brand text-brand-foreground px-5 py-2.5 text-sm font-semibold disabled:opacity-60">
              {busy ? <RefreshCw className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {busy ? "Generating…" : "Generate Infographic"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Editor View ----------
function Editor({ infographic, onClose, onChange, onDownloadInc }: {
  infographic: Infographic;
  onClose: () => void;
  onChange: (patch: Partial<Infographic>) => void;
  onDownloadInc: () => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [history, setHistory] = useState<Block[][]>([infographic.blocks]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const canvasRef = useRef<HTMLDivElement>(null);

  const theme = THEMES.find((t) => t.id === infographic.theme) || THEMES[0];
  const blocks = infographic.blocks;

  const pushHistory = (next: Block[]) => {
    const cut = history.slice(0, historyIdx + 1);
    cut.push(next);
    setHistory(cut.slice(-30));
    setHistoryIdx(Math.min(cut.length - 1, 29));
  };

  const setBlocks = (next: Block[]) => {
    onChange({ blocks: next });
    pushHistory(next);
  };

  const undo = () => {
    if (historyIdx === 0) return;
    const idx = historyIdx - 1;
    setHistoryIdx(idx);
    onChange({ blocks: history[idx] });
  };
  const redo = () => {
    if (historyIdx >= history.length - 1) return;
    const idx = historyIdx + 1;
    setHistoryIdx(idx);
    onChange({ blocks: history[idx] });
  };

  const addBlock = (kind: BlockKind) => {
    const b: Block = {
      id: uid(), kind,
      content: kind === "heading" ? "New heading" : kind === "stat" ? "100%\nLabel" : "New content",
      color: theme.primary, bg: theme.bg,
      col: 0, row: blocks.reduce((m, x) => Math.max(m, x.row + x.h), 3),
      w: 6, h: 2,
    };
    setBlocks([...blocks, b]);
    setSelected(b.id);
  };

  const updateBlock = (id: string, patch: Partial<Block>) => {
    setBlocks(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };
  const deleteBlock = (id: string) => {
    setBlocks(blocks.filter((b) => b.id !== id));
    if (selected === id) setSelected(null);
  };
  const dupBlock = (id: string) => {
    const src = blocks.find((b) => b.id === id);
    if (!src) return;
    setBlocks([...blocks, { ...src, id: uid(), row: src.row + src.h }]);
  };
  const autoArrange = () => {
    const next: Block[] = [];
    let row = 0, col = 0;
    blocks.forEach((b) => {
      const w = Math.min(b.w, GRID_COLS);
      if (col + w > GRID_COLS) { col = 0; row += 2; }
      next.push({ ...b, col, row, w });
      col += w;
    });
    setBlocks(next);
    toast.success("Auto arranged");
  };

  const exportPNG = async () => {
    toast.info("PNG export will be enabled when AI is connected. Try PDF or SVG meanwhile.");
  };


  const exportPDF = () => {
    const portrait = infographic.orientation === "portrait";
    const templateLabel = TEMPLATES.find((t) => t.value === infographic.template)?.label;
    const pdf = buildInfographicPDF({
      title: infographic.title,
      template: templateLabel,
      orientation: portrait ? "portrait" : "landscape",
      blocks: blocks.map((b): InfographicBlock => {
        const k = (b.kind === "heading" || b.kind === "subheading") ? b.kind
          : (b.kind === "callout" || b.kind === "warning" || b.kind === "tip") ? "note"
          : "text";
        return { kind: k, content: b.content };
      }),
    });
    pdf.save(infographic.title);
    onDownloadInc();
    toast.success("PDF exported");
  };

  const exportSVG = () => {
    const w = 800, rowH = 60;
    const maxRow = blocks.reduce((m, b) => Math.max(m, b.row + b.h), 12);
    const h = maxRow * rowH;
    const cell = w / GRID_COLS;
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const blockSVG = blocks.map((b) => {
      const x = b.col * cell, y = b.row * rowH, bw = b.w * cell, bh = b.h * rowH;
      const lines = b.content.split("\n");
      const txt = lines.map((ln, i) =>
        `<text x="${x + 12}" y="${y + 22 + i * 16}" font-family="Inter,sans-serif" font-size="${b.kind === "heading" ? 18 : 12}" fill="${b.color}">${esc(ln)}</text>`
      ).join("");
      return `<g><rect x="${x + 4}" y="${y + 4}" width="${bw - 8}" height="${bh - 8}" rx="10" fill="white" stroke="${b.color}" stroke-opacity="0.3"/>${txt}</g>`;
    }).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${theme.bg}"/>${blockSVG}</svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${infographic.title}.svg`; a.click();
    URL.revokeObjectURL(url);
    onDownloadInc();
    toast.success("SVG exported");
  };

  const exportMD = () => {
    const lines = [`# ${infographic.title}`, "", `> ${TEMPLATES.find((t) => t.value === infographic.template)?.label}`, ""];
    blocks.forEach((b) => {
      lines.push(`## [${b.kind}]`);
      lines.push(b.content);
      lines.push("");
    });
    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${infographic.title}.md`; a.click();
    URL.revokeObjectURL(url);
    onDownloadInc();
    toast.success("Markdown exported");
  };

  const shareLink = () => {
    navigator.clipboard.writeText(`${location.origin}/share/infographic/${infographic.id}`);
    toast.success("Share link copied (placeholder)");
  };

  const selBlock = blocks.find((b) => b.id === selected) || null;

  return (
    <div className={fullscreen ? "fixed inset-0 z-50 bg-background overflow-auto" : ""}>
      {/* Toolbar */}
      <div className="sticky top-0 z-10 bg-card/80 backdrop-blur border-b border-border -mx-4 px-4 py-2 flex items-center gap-2 flex-wrap">
        <button onClick={onClose} className="text-sm font-semibold text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
          <ChevronLeft className="size-4" /> Library
        </button>
        <div className="h-5 w-px bg-border mx-1" />
        <input value={infographic.title} onChange={(e) => onChange({ title: e.target.value })}
          className="font-heading text-base font-bold bg-transparent border-0 focus:outline-none focus:ring-0 max-w-[240px]" />
        <div className="h-5 w-px bg-border mx-1" />
        <ToolBtn onClick={undo} disabled={historyIdx === 0} label="Undo"><Undo2 className="size-4" /></ToolBtn>
        <ToolBtn onClick={redo} disabled={historyIdx >= history.length - 1} label="Redo"><Redo2 className="size-4" /></ToolBtn>
        <ToolBtn onClick={autoArrange} label="Auto arrange"><Wand2 className="size-4" /></ToolBtn>
        <ToolBtn onClick={() => setShowGrid((g) => !g)} active={showGrid} label="Snap to grid"><Grid3x3 className="size-4" /></ToolBtn>
        <ToolBtn onClick={() => setZoom((z) => Math.max(0.5, z - 0.1))} label="Zoom out"><ZoomOut className="size-4" /></ToolBtn>
        <span className="text-xs text-muted-foreground w-10 text-center">{Math.round(zoom * 100)}%</span>
        <ToolBtn onClick={() => setZoom((z) => Math.min(2, z + 0.1))} label="Zoom in"><ZoomIn className="size-4" /></ToolBtn>
        <ToolBtn onClick={() => setFullscreen((f) => !f)} label="Full screen">
          {fullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </ToolBtn>
        <div className="ml-auto flex items-center gap-1">
          <ToolBtn onClick={exportPNG} label="Export PNG"><ImageIcon className="size-4" /></ToolBtn>
          <ToolBtn onClick={exportPDF} label="Export PDF"><FileDown className="size-4" /></ToolBtn>
          <ToolBtn onClick={exportSVG} label="Export SVG"><Shapes className="size-4" /></ToolBtn>
          <ToolBtn onClick={exportMD} label="Export Markdown"><FileText className="size-4" /></ToolBtn>
          <ToolBtn onClick={() => window.print()} label="Print"><Printer className="size-4" /></ToolBtn>
          <ToolBtn onClick={shareLink} label="Share link"><Link2 className="size-4" /></ToolBtn>
        </div>
      </div>

      <div className="grid lg:grid-cols-[220px_1fr_280px] gap-4 mt-4">
        {/* Left panel — blocks & smart sections */}
        <aside className="space-y-3">
          <div className="bg-card border border-border rounded-2xl p-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-1 mb-2">Add block</div>
            <div className="grid grid-cols-2 gap-1.5">
              {BLOCK_PALETTE.map((b) => (
                <button key={b.kind} onClick={() => addBlock(b.kind)}
                  className="flex flex-col items-start gap-1 p-2 rounded-lg hover:bg-muted text-left">
                  <b.icon className="size-3.5 text-brand" />
                  <span className="text-[11px] font-medium">{b.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="bg-card border border-border rounded-2xl p-3">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-1 mb-2">
              <Sparkles className="size-3" /> Smart sections
            </div>
            <div className="space-y-1">
              {SMART_SECTIONS.map((s) => (
                <button key={s} onClick={() => {
                  const b: Block = {
                    id: uid(), kind: "callout", content: `${s}\n\n[AI-generated content will appear here]`,
                    color: theme.accent, bg: theme.bg,
                    col: 0, row: blocks.reduce((m, x) => Math.max(m, x.row + x.h), 3), w: 12, h: 3,
                  };
                  setBlocks([...blocks, b]);
                  toast.success(`Added ${s}`);
                }}
                  className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-muted text-xs font-medium text-muted-foreground hover:text-foreground">
                  + {s}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Canvas */}
        <div className="overflow-auto">
          <div className="mx-auto" style={{ width: `${infographic.orientation === "portrait" ? 794 : 1123}px`, maxWidth: "100%" }}>
            <div
              ref={canvasRef}
              onClick={() => setSelected(null)}
              className="relative rounded-2xl shadow-soft border border-border overflow-hidden"
              style={{
                background: theme.bg,
                width: "100%",
                minHeight: infographic.orientation === "portrait" ? 1123 : 794,
                transform: `scale(${zoom})`,
                transformOrigin: "top left",
                backgroundImage: showGrid
                  ? `linear-gradient(to right, rgba(0,0,0,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.04) 1px, transparent 1px)`
                  : undefined,
                backgroundSize: showGrid ? `${100 / GRID_COLS}% 40px` : undefined,
              }}
            >
              <div className="grid gap-2 p-4" style={{ gridTemplateColumns: `repeat(${GRID_COLS}, 1fr)`, gridAutoRows: "40px" }}>
                {blocks.map((b) => (
                  <BlockView key={b.id} block={b} theme={theme} selected={selected === b.id}
                    onSelect={(e) => { e.stopPropagation(); setSelected(b.id); }}
                    onChange={(patch) => updateBlock(b.id, patch)} />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right panel — properties */}
        <aside className="space-y-3">
          {!selBlock ? (
            <div className="bg-card border border-border rounded-2xl p-4">
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Document</div>
              <label className="text-xs text-muted-foreground">Theme</label>
              <div className="grid grid-cols-3 gap-1.5 mt-1 mb-3">
                {THEMES.map((t) => (
                  <button key={t.id} onClick={() => onChange({ theme: t.id })}
                    className={`h-8 rounded-lg border ${infographic.theme === t.id ? "border-brand ring-2 ring-brand/30" : "border-border"}`}
                    style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.accent})` }} title={t.label} />
                ))}
              </div>
              <label className="text-xs text-muted-foreground">Template</label>
              <select value={infographic.template} onChange={(e) => onChange({ template: e.target.value as TemplateKey })}
                className="mt-1 w-full px-2 py-1.5 rounded-lg bg-background border border-border text-xs">
                {TEMPLATES.map((t) => <option key={t.value} value={t.value}>{t.emoji} {t.label}</option>)}
              </select>
              <label className="text-xs text-muted-foreground mt-3 block">Orientation</label>
              <div className="mt-1 flex gap-1.5">
                {(["portrait", "landscape"] as const).map((o) => (
                  <button key={o} onClick={() => onChange({ orientation: o })}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-medium border ${infographic.orientation === o ? "border-brand bg-brand-soft text-brand" : "border-border"}`}>
                    {o === "portrait" ? "Portrait" : "Landscape"}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Block</div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-soft text-brand font-bold">{selBlock.kind}</span>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Content</label>
                <textarea value={selBlock.content} onChange={(e) => updateBlock(selBlock.id, { content: e.target.value })}
                  rows={5}
                  className="mt-1 w-full px-2 py-1.5 rounded-lg bg-background border border-border text-xs resize-none" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Color</label>
                <input type="color" value={selBlock.color} onChange={(e) => updateBlock(selBlock.id, { color: e.target.value })}
                  className="mt-1 w-full h-8 rounded-lg border border-border" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-muted-foreground">Width</label>
                  <input type="number" min={1} max={12} value={selBlock.w}
                    onChange={(e) => updateBlock(selBlock.id, { w: Math.max(1, Math.min(12, +e.target.value)) })}
                    className="mt-1 w-full px-2 py-1 rounded-lg bg-background border border-border text-xs" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Height</label>
                  <input type="number" min={1} max={20} value={selBlock.h}
                    onChange={(e) => updateBlock(selBlock.id, { h: Math.max(1, +e.target.value) })}
                    className="mt-1 w-full px-2 py-1 rounded-lg bg-background border border-border text-xs" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Column</label>
                  <input type="number" min={0} max={11} value={selBlock.col}
                    onChange={(e) => updateBlock(selBlock.id, { col: Math.max(0, Math.min(11, +e.target.value)) })}
                    className="mt-1 w-full px-2 py-1 rounded-lg bg-background border border-border text-xs" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Row</label>
                  <input type="number" min={0} value={selBlock.row}
                    onChange={(e) => updateBlock(selBlock.id, { row: Math.max(0, +e.target.value) })}
                    className="mt-1 w-full px-2 py-1 rounded-lg bg-background border border-border text-xs" />
                </div>
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => updateBlock(selBlock.id, { row: Math.max(0, selBlock.row - 1) })}
                  className="flex-1 py-1.5 rounded-lg border border-border text-xs inline-flex items-center justify-center gap-1"><MoveUp className="size-3" /> Up</button>
                <button onClick={() => updateBlock(selBlock.id, { row: selBlock.row + 1 })}
                  className="flex-1 py-1.5 rounded-lg border border-border text-xs inline-flex items-center justify-center gap-1"><MoveDown className="size-3" /> Down</button>
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => dupBlock(selBlock.id)}
                  className="flex-1 py-1.5 rounded-lg border border-border text-xs inline-flex items-center justify-center gap-1"><Copy className="size-3" /> Duplicate</button>
                <button onClick={() => deleteBlock(selBlock.id)}
                  className="flex-1 py-1.5 rounded-lg border border-destructive/40 text-destructive text-xs inline-flex items-center justify-center gap-1"><Trash2 className="size-3" /> Delete</button>
              </div>
            </div>
          )}

          {/* AI quick actions */}
          <div className="bg-card border border-border rounded-2xl p-4">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
              <Sparkles className="size-3" /> AI quick actions
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { l: "Regenerate Design", i: Palette },
                { l: "Different Style", i: Shapes },
                { l: "Simplify", i: AlignLeft },
                { l: "Expand", i: Plus },
                { l: "→ Notes", i: FileText },
                { l: "→ Flashcards", i: Layers },
                { l: "→ Quiz", i: BookOpenCheck },
                { l: "→ Mind Map", i: Network },
                { l: "→ Study Plan", i: CalendarRange },
                { l: "Open in Raman", i: MessageSquare },
              ].map((a) => (
                <button key={a.l} onClick={() => toast.info(`${a.l} — coming with GPT-5.5`)}
                  className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-muted text-[11px] font-medium text-muted-foreground hover:text-foreground">
                  <a.i className="size-3" /> {a.l}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ToolBtn({ children, onClick, active, disabled, label }: any) {
  return (
    <button onClick={onClick} disabled={disabled} title={label}
      className={`size-8 grid place-items-center rounded-lg transition ${disabled ? "opacity-40 cursor-not-allowed" : active ? "bg-brand text-brand-foreground" : "hover:bg-muted text-muted-foreground"}`}>
      {children}
    </button>
  );
}

function BlockView({ block, theme, selected, onSelect, onChange }: {
  block: Block; theme: any; selected: boolean;
  onSelect: (e: React.MouseEvent) => void;
  onChange: (patch: Partial<Block>) => void;
}) {
  const style: React.CSSProperties = {
    gridColumn: `${block.col + 1} / span ${block.w}`,
    gridRow: `${block.row + 1} / span ${block.h}`,
  };

  const base = "relative rounded-xl p-3 overflow-hidden cursor-pointer transition";
  const ring = selected ? "ring-2 ring-brand" : "hover:ring-1 hover:ring-brand/40";

  const renderInner = () => {
    switch (block.kind) {
      case "heading":
        return <div className="font-heading font-bold text-2xl" style={{ color: block.color }}>{block.content}</div>;
      case "subheading":
        return <div className="font-heading font-semibold text-lg" style={{ color: block.color }}>{block.content}</div>;
      case "stat": {
        const [num, ...rest] = block.content.split("\n");
        return (
          <div className="h-full flex flex-col justify-center">
            <div className="font-heading font-bold text-3xl" style={{ color: block.color }}>{num}</div>
            <div className="text-xs text-muted-foreground">{rest.join(" ")}</div>
          </div>
        );
      }
      case "bullet":
        return <div className="text-sm whitespace-pre-wrap leading-relaxed">{block.content}</div>;
      case "callout":
        return (
          <div className="h-full flex items-center gap-2 px-2 rounded-lg" style={{ background: block.color + "1a", borderLeft: `4px solid ${block.color}` }}>
            <Lightbulb className="size-4 shrink-0" style={{ color: block.color }} />
            <div className="text-sm whitespace-pre-wrap">{block.content}</div>
          </div>
        );
      case "formula":
        return (
          <div className="h-full flex items-center justify-center font-mono text-lg rounded-lg" style={{ background: "white", border: `1px dashed ${block.color}` }}>
            {block.content}
          </div>
        );
      case "definition":
        return (
          <div className="h-full">
            <div className="text-[10px] uppercase font-bold tracking-widest mb-1" style={{ color: block.color }}>Definition</div>
            <div className="text-sm whitespace-pre-wrap">{block.content}</div>
          </div>
        );
      case "example":
        return (
          <div className="h-full">
            <div className="text-[10px] uppercase font-bold tracking-widest mb-1" style={{ color: block.color }}>Example</div>
            <div className="text-sm whitespace-pre-wrap">{block.content}</div>
          </div>
        );
      case "tip":
        return (
          <div className="h-full flex items-start gap-2 p-2 rounded-lg" style={{ background: "#fef3c7" }}>
            <Star className="size-4 shrink-0 text-amber-600" />
            <div className="text-sm whitespace-pre-wrap">{block.content}</div>
          </div>
        );
      case "warning":
        return (
          <div className="h-full flex items-start gap-2 p-2 rounded-lg" style={{ background: "#fee2e2" }}>
            <X className="size-4 shrink-0 text-red-600" />
            <div className="text-sm whitespace-pre-wrap">{block.content}</div>
          </div>
        );
      case "step": {
        const [num, ...rest] = block.content.split("\n");
        return (
          <div className="h-full flex items-center gap-3 p-2 rounded-lg" style={{ background: "white", border: `1px solid ${block.color}40` }}>
            <div className="size-9 rounded-full grid place-items-center font-heading font-bold text-white shrink-0" style={{ background: block.color }}>{num}</div>
            <div className="text-sm whitespace-pre-wrap">{rest.join("\n")}</div>
          </div>
        );
      }
      case "badge":
        return <div className="inline-block px-3 py-1 rounded-full text-xs font-bold text-white" style={{ background: block.color }}>{block.content}</div>;
      case "divider":
        return <div className="h-full flex items-center"><div className="w-full h-px" style={{ background: block.color }} /></div>;
      case "icon":
        return <div className="h-full grid place-items-center"><Sparkles className="size-8" style={{ color: block.color }} /></div>;
      case "shape":
        return <div className="h-full w-full rounded-full" style={{ background: block.color + "33", border: `2px solid ${block.color}` }} />;
      case "chart":
        return (
          <div className="h-full flex items-end gap-1.5 p-2 rounded-lg bg-white">
            {[40, 70, 55, 90, 65, 80].map((h, i) => (
              <div key={i} className="flex-1 rounded-t" style={{ height: `${h}%`, background: i % 2 ? block.color : theme.accent }} />
            ))}
          </div>
        );
      case "table":
        return (
          <div className="h-full overflow-hidden rounded-lg bg-white text-xs">
            <div className="grid grid-cols-3 font-bold text-white" style={{ background: block.color }}>
              <div className="p-1.5">Col A</div><div className="p-1.5">Col B</div><div className="p-1.5">Col C</div>
            </div>
            {[1, 2, 3].map((r) => (
              <div key={r} className="grid grid-cols-3 border-t border-border">
                <div className="p-1.5">Row {r}</div><div className="p-1.5">—</div><div className="p-1.5">—</div>
              </div>
            ))}
          </div>
        );
      case "image":
        return (
          <div className="h-full grid place-items-center rounded-lg" style={{ background: block.color + "1a" }}>
            <ImageIcon className="size-6" style={{ color: block.color }} />
          </div>
        );
      default:
        return <div className="text-sm whitespace-pre-wrap">{block.content}</div>;
    }
  };

  return (
    <div style={style} onClick={onSelect}
      className={`${base} ${ring}`}
      data-block-kind={block.kind}>
      <div className="absolute inset-0 bg-white/60 -z-0 rounded-xl" />
      <div className="relative z-10 h-full">{renderInner()}</div>
    </div>
  );
}
