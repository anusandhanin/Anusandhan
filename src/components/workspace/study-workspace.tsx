/**
 * V7.2 Study Workspace — three-panel adaptive learning surface.
 *
 * Presentation layer only. Reuses `loadTopicWorkspace`, existing routes and
 * chapter identifiers; state (active tab, panel widths, collapsed panels)
 * persists in localStorage. When a real workspace persistence service ships,
 * swap the storage adapter at the top of this file — no UI changes needed.
 */

import {
  memo, useCallback, useEffect, useMemo, useRef, useState,
  type CSSProperties, type ReactNode,
} from "react";
import { Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  BookOpen, FileText, Layers, Target, History, Compass, Search, ChevronLeft,
  ChevronRight, Bookmark, Upload, Sparkles, MessageCircle, Wand2, Clock,
  ArrowRight, Plus, RefreshCw, PanelLeftClose, PanelRightClose,
  PlayCircle, Highlighter, Timer, ScrollText, Rocket, Check,
  Columns2, X, Network, PenTool,
} from "lucide-react";
import type { StudyHub } from "@/lib/study-hubs";
import type { TopicWorkspace } from "@/lib/study-hub";
import { RamanMentor } from "./raman-mentor";
import { MindMapMode } from "./mindmap-mode";
import { WhiteboardMode } from "./whiteboard-mode";
import { RelatedKnowledgePanel } from "./related-knowledge-panel";
import { WhyThisMattersCard } from "./why-this-matters-card";


/* ────────── Storage adapter (swap for backend later) ────────── */

const LAYOUT_KEY = "anusandhan.workspace.layout.v2";
type SplitCompanion = "pdf" | "flashcards" | "quiz";
const SPLIT_COMPANIONS: readonly SplitCompanion[] = ["pdf", "flashcards", "quiz"];
type LayoutState = {
  leftOpen: boolean;
  rightOpen: boolean;
  leftWidth: number;   // px
  rightWidth: number;  // px
  tab: WorkspaceTab;
  split: SplitCompanion | null;
  splitRatio: number;  // 0..1 — fraction of the notes (left) pane
};
const DEFAULT_LAYOUT: LayoutState = {
  leftOpen: true, rightOpen: true, leftWidth: 288, rightWidth: 340,
  tab: "notes", split: null, splitRatio: 0.5,
};

function clampRatio(r: number) { return Math.max(0.22, Math.min(0.78, r)); }

function loadLayout(slug: string): LayoutState {
  if (typeof window === "undefined") return DEFAULT_LAYOUT;
  try {
    const raw = window.localStorage.getItem(`${LAYOUT_KEY}:${slug}`)
      ?? window.localStorage.getItem(LAYOUT_KEY);
    if (!raw) return DEFAULT_LAYOUT;
    const parsed = { ...DEFAULT_LAYOUT, ...(JSON.parse(raw) as Partial<LayoutState>) };
    parsed.splitRatio = clampRatio(parsed.splitRatio ?? 0.5);
    if (parsed.split && !SPLIT_COMPANIONS.includes(parsed.split)) parsed.split = null;
    return parsed;
  } catch { return DEFAULT_LAYOUT; }
}
function saveLayout(slug: string, layout: LayoutState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${LAYOUT_KEY}:${slug}`, JSON.stringify(layout));
    window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
  } catch { /* ignore */ }
}

/* ────────── Types ────────── */

export type WorkspaceTab =
  | "notes" | "pdf" | "flashcards" | "quiz" | "history" | "mindmap" | "whiteboard";

export type StudyWorkspaceProps = {
  chapter: { slug: string; label: string };
  hub: StudyHub | null;
  data: TopicWorkspace | null;
  loading?: boolean;
  hubs: StudyHub[];                 // for chapter tree / recent
  initialTab?: WorkspaceTab;
};

const TABS: { id: WorkspaceTab; label: string; icon: LucideIcon }[] = [
  { id: "notes",       label: "Notes",      icon: BookOpen },
  { id: "pdf",         label: "PDF",        icon: FileText },
  { id: "flashcards",  label: "Flashcards", icon: Layers },
  { id: "quiz",        label: "Quiz",       icon: Target },
  { id: "history",     label: "History",    icon: History },
  { id: "mindmap",     label: "Mind map",   icon: Network },
  { id: "whiteboard",  label: "Whiteboard", icon: PenTool },
];


/* ────────── Root ────────── */

export function StudyWorkspace(props: StudyWorkspaceProps) {
  const { chapter, hub, data, loading, hubs, initialTab } = props;
  const [layout, setLayoutState] = useState<LayoutState>(() => loadLayout(chapter.slug));
  const [tab, setTab] = useState<WorkspaceTab>(initialTab ?? layout.tab);

  useEffect(() => {
    setLayoutState(loadLayout(chapter.slug));
  }, [chapter.slug]);

  const setLayout = useCallback((patch: Partial<LayoutState>) => {
    setLayoutState((prev) => {
      const next = { ...prev, ...patch };
      saveLayout(chapter.slug, next);
      return next;
    });
  }, [chapter.slug]);

  useEffect(() => { setLayout({ tab }); }, [tab, setLayout]);

  // Related Knowledge → switch tabs when a linked object is opened.
  useEffect(() => {
    const KIND_TO_TAB: Record<string, WorkspaceTab> = {
      note: "notes",
      flashcard: "flashcards", flashcard_deck: "flashcards",
      quiz: "quiz", quiz_question: "quiz", quiz_attempt: "quiz",
      mindmap: "mindmap", mindmap_node: "mindmap",
      pdf: "pdf", pdf_section: "pdf", pdf_highlight: "pdf",
      raman_conversation: "notes",
      weak_topic: "history",
    };
    const handler = (evt: Event) => {
      const obj = (evt as CustomEvent<{ kind?: string }>).detail;
      const target = obj?.kind ? KIND_TO_TAB[obj.kind] : undefined;
      if (target) setTab(target);
    };
    window.addEventListener("anusandhan:open-object", handler as EventListener);
    return () => window.removeEventListener("anusandhan:open-object", handler as EventListener);
  }, []);

  return (
    <div
      className="w-full"
      style={{ background: "var(--warm-bg)", color: "var(--warm-ink)" }}
    >
      <div className="grid gap-0 min-h-[calc(100dvh-var(--mk-shell-header,64px))]"
        style={{
          gridTemplateColumns: `${layout.leftOpen ? layout.leftWidth : 56}px minmax(0,1fr) ${layout.rightOpen ? layout.rightWidth : 56}px`,
          transition: "grid-template-columns 260ms cubic-bezier(.2,.7,.2,1)",
        }}
      >
        <LeftPanel
          collapsed={!layout.leftOpen}
          width={layout.leftWidth}
          onToggle={() => setLayout({ leftOpen: !layout.leftOpen })}
          onResize={(w) => setLayout({ leftWidth: w })}
          chapter={chapter}
          hubs={hubs}
          data={data}
        />

        <CenterPanel
          chapter={chapter}
          hub={hub}
          data={data}
          loading={!!loading}
          tab={tab}
          split={layout.split}
          splitRatio={layout.splitRatio}
          onTabChange={(t) => {
            // Exit split if the new tab isn't compatible with the current split pair.
            if (layout.split && t !== "notes" && t !== layout.split) {
              setLayout({ split: null });
            }
            setTab(t);
          }}
          onSetSplit={(companion) => {
            setLayout({ split: companion });
            if (companion) setTab("notes");
          }}
          onSetSplitRatio={(r) => setLayout({ splitRatio: clampRatio(r) })}
        />


        <RightPanel
          collapsed={!layout.rightOpen}
          width={layout.rightWidth}
          onToggle={() => setLayout({ rightOpen: !layout.rightOpen })}
          onResize={(w) => setLayout({ rightWidth: w })}
          chapter={chapter}
          data={data}
          tab={tab}
          subject={hub?.subject ?? data?.topic.subject ?? null}
          onSwitchTab={setTab}
        />

      </div>
    </div>
  );
}

/* ────────── Left panel: Learning Navigator ────────── */

const LeftPanel = memo(function LeftPanel({
  collapsed, width, onToggle, onResize, chapter, hubs, data,
}: {
  collapsed: boolean; width: number; onToggle: () => void;
  onResize: (w: number) => void;
  chapter: { slug: string; label: string };
  hubs: StudyHub[];
  data: TopicWorkspace | null;
}) {
  if (collapsed) {
    return (
      <aside className="border-r border-black/5 bg-[color:var(--warm-bg)]/70 flex flex-col items-center gap-3 py-4">
        <MiniIcon icon={PanelLeftClose} label="Expand navigator" onClick={onToggle} />
        <MiniIcon icon={Compass} label="Chapter" />
        <MiniIcon icon={Bookmark} label="Bookmarks" />
        <MiniIcon icon={Upload} label="Uploads" />
        <MiniIcon icon={Highlighter} label="Highlights" />
      </aside>
    );
  }
  return (
    <aside
      className="relative border-r border-black/5 bg-[color:var(--warm-bg)]/70 flex flex-col min-h-0"
      style={{ width }}
    >
      <PanelHeader
        title="Learning navigator"
        subtitle={chapter.label}
        onCollapse={onToggle}
        collapseIcon={PanelLeftClose}
      />

      <div className="px-3 pb-2">
        <label className="relative block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[color:var(--warm-ink)]/40" />
          <input
            type="search"
            placeholder="Search this chapter…"
            className="w-full h-9 rounded-full pl-9 pr-3 text-[13px] bg-white border border-black/5 focus:outline-none focus:border-[color:var(--warm-ink)]/25 placeholder:text-[color:var(--warm-ink)]/40"
          />
        </label>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-6 space-y-6 mk-scroll">
        <NavGroup icon={Compass} title="Current chapter">
          <NavItem label={chapter.label} active dot="var(--a-indigo)" />
          {data?.notes.slice(0, 4).map((n) => (
            <NavItem key={n.id} label={n.title} muted />
          ))}
        </NavGroup>

        <NavGroup icon={Clock} title="Recent chapters">
          {hubs.slice(0, 6).filter((h) => h.id !== chapter.slug).length === 0 ? (
            <NavEmpty text="No other chapters yet." />
          ) : (
            hubs.filter((h) => h.id !== chapter.slug).slice(0, 6).map((h) => (
              <NavLink
                key={h.id}
                to="/classroom/$chapter"
                params={{ chapter: h.id }}
                label={h.title}
                subtitle={h.subject}
              />
            ))
          )}
        </NavGroup>

        <NavGroup icon={Bookmark} title="Bookmarks">
          <NavEmpty text="Bookmark a section from the notes panel to see it here." />
        </NavGroup>

        <NavGroup icon={Upload} title="Uploads">
          <NavEmpty text="Drop a PDF into the workspace to add it here." />
        </NavGroup>

        <NavGroup icon={Highlighter} title="Highlights">
          <NavEmpty text="Highlight text while reading — clips appear here." />
        </NavGroup>
      </div>

      <ResizeHandle side="right" onResize={(dx) => onResize(Math.max(220, Math.min(420, width + dx)))} />
    </aside>
  );
});

/* ────────── Right panel: Learning Assistant ────────── */

const RightPanel = memo(function RightPanel({
  collapsed, width, onToggle, onResize, chapter, data, tab, subject, onSwitchTab,
}: {
  collapsed: boolean; width: number; onToggle: () => void;
  onResize: (w: number) => void;
  chapter: { slug: string; label: string };
  data: TopicWorkspace | null;
  tab: WorkspaceTab;
  subject: string | null;
  onSwitchTab: (t: WorkspaceTab) => void;
}) {

  if (collapsed) {
    return (
      <aside className="border-l border-black/5 bg-[color:var(--warm-bg)]/70 flex flex-col items-center gap-3 py-4">
        <MiniIcon icon={PanelRightClose} label="Expand assistant" onClick={onToggle} />
        <MiniIcon icon={Sparkles} label="Assistant" />
        <MiniIcon icon={Wand2} label="Quick actions" />
        <MiniIcon icon={MessageCircle} label="Raman" />
      </aside>
    );
  }

  const keyConcepts = useMemo(() => deriveConcepts(chapter.label, data), [chapter.label, data]);
  const weak = data?.mistakes.slice(0, 3) ?? [];
  const related = data?.mindMaps.slice(0, 3) ?? [];

  return (
    <aside
      className="relative border-l border-black/5 bg-[color:var(--warm-bg)]/70 flex flex-col min-h-0"
      style={{ width }}
    >
      <PanelHeader
        title="Learning assistant"
        subtitle="Context-aware · powered by Raman"
        onCollapse={onToggle}
        collapseIcon={PanelRightClose}
        rightSide
      />

      <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-5 mk-scroll">
        {/* Context summary */}
        <AssistantCard tint="var(--a-indigo)" icon={Sparkles} title="Reading now">
          <p className="text-[13px] text-[color:var(--warm-ink)]/75 leading-relaxed">
            You're studying <span className="font-semibold text-[color:var(--warm-ink)]">{chapter.label}</span>.
            {data?.notes.length ? ` ${data.notes.length} notes, ${data.decks.length} decks and ${data.quizzes.length} quizzes are attached.` : " Generate notes to build your knowledge base."}
          </p>
        </AssistantCard>

        {/* Key concepts */}
        <AssistantCard tint="var(--a-cyan)" icon={ScrollText} title="Key concepts">
          {keyConcepts.length === 0 ? (
            <p className="text-[12px] text-[color:var(--warm-ink)]/55">Concepts will appear as you read.</p>
          ) : (
            <ul className="flex flex-wrap gap-1.5">
              {keyConcepts.map((c) => (
                <li key={c} className="inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-semibold text-[color:var(--warm-ink)]/80"
                  style={{ background: "color-mix(in oklab, var(--a-cyan) 22%, white)" }}>
                  {c}
                </li>
              ))}
            </ul>
          )}
        </AssistantCard>

        {/* Weak topics */}
        <AssistantCard tint="var(--a-coral)" icon={RefreshCw} title="Weak spots">
          {weak.length === 0 ? (
            <p className="text-[12px] text-[color:var(--warm-ink)]/55">
              No weak spots recorded — practice a quiz to surface them.
            </p>
          ) : (
            <ul className="space-y-2">
              {weak.map((m) => (
                <li key={m.id} className="text-[12px]">
                  <div className="font-semibold text-[color:var(--warm-ink)] truncate">{m.question_text?.slice(0, 80) ?? "Question"}</div>
                  {m.mastery != null && (
                    <div className="text-[color:var(--warm-ink)]/55">Mastery {Math.round(m.mastery * 100)}%</div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </AssistantCard>

        {/* Related */}
        {related.length > 0 && (
          <AssistantCard tint="var(--a-lavender)" icon={Compass} title="Related">
            <ul className="space-y-1.5">
              {related.map((r) => (
                <li key={r.id}>
                  <Link to="/mind-maps" className="text-[12px] font-semibold text-[color:var(--warm-ink)]/80 hover:text-[color:var(--warm-ink)] inline-flex items-center gap-1">
                    <ArrowRight className="size-3" /> {r.title}
                  </Link>
                </li>
              ))}
            </ul>
          </AssistantCard>
        )}

        {/* Related knowledge — Learning Memory surface. */}
        <RelatedKnowledgePanel chapter={chapter} subject={subject} data={data} />

        {/* Raman mentor — context-aware quick actions + streaming conversation. */}
        <RamanMentor chapter={chapter} subject={subject} tab={tab} />

      </div>

      <ResizeHandle side="left" onResize={(dx) => onResize(Math.max(260, Math.min(460, width - dx)))} />
    </aside>
  );
});

/* ────────── Center panel — persistent tab lifecycle + split view ────────── */

type CenterProps = {
  chapter: { slug: string; label: string };
  hub: StudyHub | null;
  data: TopicWorkspace | null;
  loading: boolean;
  tab: WorkspaceTab;
  split: SplitCompanion | null;
  splitRatio: number;
  onTabChange: (t: WorkspaceTab) => void;
  onSetSplit: (companion: SplitCompanion | null) => void;
  onSetSplitRatio: (r: number) => void;
};

const CenterPanel = memo(function CenterPanel({
  chapter, hub, data, loading, tab, split, splitRatio,
  onTabChange, onSetSplit, onSetSplitRatio,
}: CenterProps) {
  const subject = hub?.subject ?? data?.topic.subject ?? null;

  // Track which tabs have been opened at least once — they stay mounted afterwards.
  const [visited, setVisited] = useState<Set<WorkspaceTab>>(
    () => new Set<WorkspaceTab>([tab, ...(split ? (["notes", split] as WorkspaceTab[]) : [])])
  );
  useEffect(() => {
    setVisited((v) => {
      const need: WorkspaceTab[] = [tab, ...(split ? (["notes", split] as WorkspaceTab[]) : [])];
      const missing = need.filter((x) => !v.has(x));
      if (!missing.length) return v;
      const n = new Set(v);
      missing.forEach((x) => n.add(x));
      return n;
    });
  }, [tab, split]);

  // "Left slot" hosts every tab in single-mode, and Notes in split-mode.
  // "Right slot" hosts only the split companion.
  const isLeftSlot = (id: WorkspaceTab) => !split || id === "notes";
  const isVisible = (id: WorkspaceTab) => {
    if (split) return id === "notes" || id === split;
    return id === tab;
  };

  const canSplitFromTab = tab === "notes" || (SPLIT_COMPANIONS as readonly string[]).includes(tab);
  const [splitMenuOpen, setSplitMenuOpen] = useState(false);

  const bodyRef = useRef<HTMLDivElement | null>(null);
  const beginDrag = (startX: number) => {
    const el = bodyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const move = (clientX: number) => {
      const r = (clientX - rect.left) / rect.width;
      onSetSplitRatio(r);
    };
    move(startX);
    const onMove = (e: PointerEvent) => move(e.clientX);
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      document.body.style.cursor = "";
    };
    document.body.style.cursor = "col-resize";
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const gridCols = split
    ? `${splitRatio}fr 10px ${1 - splitRatio}fr`
    : "minmax(0,1fr)";

  return (
    <section className="flex flex-col min-w-0 min-h-0">
      {/* Chapter header */}
      <header className="px-8 pt-8 pb-2">
        <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
          {subject ?? "Chapter"}
        </div>
        <h1 className="mt-1 font-heading text-3xl sm:text-4xl font-extrabold tracking-[-0.02em] text-[color:var(--warm-ink)]">
          {chapter.label}
        </h1>
      </header>

      {/* V7.6.2 — Adaptive intro: why this chapter, why now, what next. */}
      <WhyThisMattersCard chapter={chapter} subject={subject} />

      {/* Tabs + split toolbar */}
      <nav className="sticky top-0 z-10 px-8 py-3 bg-[color:var(--warm-bg)]/95 backdrop-blur border-b border-black/5 flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex items-center gap-1 rounded-full bg-white border border-black/5 p-1 overflow-x-auto"
          style={{ boxShadow: "var(--mk-shadow-1)" }}>
          {TABS.map((t) => {
            const active = t.id === tab;
            const inSplit = split && (t.id === "notes" || t.id === split);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onTabChange(t.id)}
                className={`mk-press inline-flex items-center gap-2 h-9 px-4 rounded-full text-[13px] font-semibold transition ${
                  active
                    ? "bg-[color:var(--warm-ink)] text-white"
                    : inSplit
                      ? "text-[color:var(--warm-ink)] bg-[color:var(--warm-ink)]/8"
                      : "text-[color:var(--warm-ink)]/65 hover:text-[color:var(--warm-ink)]"
                }`}
                aria-pressed={active}
              >
                <t.icon className="size-3.5" strokeWidth={2.4} />
                {t.label}
              </button>
            );
          })}
        </div>

        <SplitToolbar
          split={split}
          activeTab={tab}
          canSplit={canSplitFromTab}
          open={splitMenuOpen}
          onOpenChange={setSplitMenuOpen}
          onSetSplit={onSetSplit}
        />
      </nav>

      {/* Body — persistent tab panels laid out in a grid */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <div
          ref={bodyRef}
          className="h-full grid"
          style={{
            gridTemplateColumns: gridCols,
            transition: "grid-template-columns 260ms cubic-bezier(.2,.7,.2,1)",
          }}
        >
          {/* All visited tabs stay mounted; display toggles their visibility. */}
          {TABS.map((t) => {
            if (!visited.has(t.id)) return null;
            const visible = isVisible(t.id);
            const col = split ? (isLeftSlot(t.id) ? "1 / 2" : "3 / 4") : "1 / -1";
            return (
              <div
                key={t.id}
                role="tabpanel"
                aria-hidden={!visible}
                className="min-w-0 min-h-0 overflow-y-auto mk-scroll"
                style={{ gridColumn: col, display: visible ? "block" : "none" }}
              >
                <div className={split ? "px-6 py-8" : "mx-auto max-w-[880px] px-8 py-10"}>
                  {loading && t.id === tab ? (
                    <ModeSkeleton />
                  ) : t.id === "notes"      ? <NotesMode chapter={chapter} data={data} />
                    : t.id === "pdf"        ? <PdfMode chapter={chapter} />
                    : t.id === "flashcards" ? <FlashcardsMode chapter={chapter} data={data} />
                    : t.id === "quiz"       ? <QuizMode chapter={chapter} data={data} />
                    : t.id === "history"    ? <HistoryMode chapter={chapter} data={data} />
                    : t.id === "mindmap"    ? <MindMapMode chapter={chapter} data={data} subject={subject} onSwitchTab={onTabChange} />
                    : t.id === "whiteboard" ? <WhiteboardMode chapter={chapter} />
                    :                         <PlaceholderMode icon={PenTool} title="Coming soon." body="This mode is not yet available." />}
                </div>
              </div>
            );
          })}

          {split && (
            <SplitDivider
              ratio={splitRatio}
              onDragStart={beginDrag}
              onResetToHalf={() => onSetSplitRatio(0.5)}
              onKeyAdjust={(delta) => onSetSplitRatio(clampRatio(splitRatio + delta))}
            />
          )}
        </div>
      </div>
    </section>
  );
});

function SplitToolbar({
  split, activeTab, canSplit, open, onOpenChange, onSetSplit,
}: {
  split: SplitCompanion | null;
  activeTab: WorkspaceTab;
  canSplit: boolean;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSetSplit: (c: SplitCompanion | null) => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) onOpenChange(false);
    };
    window.addEventListener("mousedown", onDoc);
    return () => window.removeEventListener("mousedown", onDoc);
  }, [open, onOpenChange]);

  const companions: { id: SplitCompanion; label: string; icon: LucideIcon }[] = [
    { id: "pdf",        label: "Notes + PDF",        icon: FileText },
    { id: "flashcards", label: "Notes + Flashcards", icon: Layers },
    { id: "quiz",       label: "Notes + Quiz",       icon: Target },
  ];

  if (split) {
    return (
      <div className="inline-flex items-center gap-1 rounded-full bg-white border border-black/5 p-1"
        style={{ boxShadow: "var(--mk-shadow-1)" }}>
        <span className="inline-flex items-center gap-2 h-9 px-3 rounded-full bg-[color:var(--warm-ink)] text-white text-[12px] font-semibold">
          <Columns2 className="size-3.5" /> Split · Notes + {split === "pdf" ? "PDF" : split === "quiz" ? "Quiz" : "Flashcards"}
        </span>
        <button
          type="button"
          onClick={() => onSetSplit(null)}
          className="mk-press h-9 w-9 grid place-items-center rounded-full text-[color:var(--warm-ink)]/65 hover:text-[color:var(--warm-ink)]"
          aria-label="Exit split view"
          title="Exit split view"
        >
          <X className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => canSplit && onOpenChange(!open)}
        disabled={!canSplit}
        className={`mk-press inline-flex items-center gap-2 h-9 px-3 rounded-full bg-white border border-black/5 text-[13px] font-semibold ${
          canSplit ? "text-[color:var(--warm-ink)]/75 hover:text-[color:var(--warm-ink)]" : "text-[color:var(--warm-ink)]/30 cursor-not-allowed"
        }`}
        title={canSplit ? "Open split view" : "Split view supports Notes with PDF, Flashcards or Quiz"}
      >
        <Columns2 className="size-3.5" /> Split view
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-black/5 p-1.5 z-20"
          style={{ boxShadow: "var(--mk-shadow-2)", animation: "wsFade .18s ease-out both" }}
        >
          {companions.map((c) => {
            const suggested = activeTab === c.id || (activeTab === "notes" && c.id === "pdf");
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => { onSetSplit(c.id); onOpenChange(false); }}
                className="mk-press w-full flex items-center gap-2 px-3 h-10 rounded-xl text-left text-[13px] font-semibold text-[color:var(--warm-ink)]/85 hover:bg-[color:var(--warm-bg)]"
                role="menuitem"
              >
                <c.icon className="size-4 text-[color:var(--warm-ink)]/65" />
                <span className="flex-1">{c.label}</span>
                {suggested && <span className="text-[10px] uppercase tracking-widest text-[color:var(--warm-ink)]/45">Suggested</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SplitDivider({
  ratio, onDragStart, onResetToHalf, onKeyAdjust,
}: {
  ratio: number;
  onDragStart: (clientX: number) => void;
  onResetToHalf: () => void;
  onKeyAdjust: (delta: number) => void;
}) {
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-valuemin={22}
      aria-valuemax={78}
      aria-valuenow={Math.round(ratio * 100)}
      tabIndex={0}
      onPointerDown={(e) => { e.preventDefault(); onDragStart(e.clientX); }}
      onDoubleClick={onResetToHalf}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft")  { e.preventDefault(); onKeyAdjust(-0.02); }
        if (e.key === "ArrowRight") { e.preventDefault(); onKeyAdjust( 0.02); }
        if (e.key === "Home")       { e.preventDefault(); onResetToHalf(); }
      }}
      className="relative group cursor-col-resize"
      style={{ gridColumn: "2 / 3" }}
      title="Drag to resize · double-click to reset · ← → to adjust"
    >
      <span className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-black/8 group-hover:bg-black/25 group-focus:bg-[color:var(--warm-ink)] transition rounded-full" />
      <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-10 w-1.5 rounded-full bg-black/15 group-hover:bg-black/30 transition" />
    </div>
  );
}

function PlaceholderMode({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <PremiumEmpty icon={Icon} title={title} body={body} />
  );
}



/* ────────── Modes ────────── */

/* NOTES — long-form reading with focus mode */

function NotesMode({ chapter, data }: { chapter: { slug: string; label: string }; data: TopicWorkspace | null }) {
  const notes = data?.notes ?? [];
  const readingMinutes = Math.max(3, Math.round((notes.length || 1) * 4));
  if (!notes.length) {
    return (
      <PremiumEmpty
        icon={BookOpen}
        title="No notes for this chapter yet."
        body="Generate a clean, structured notebook from your PDF or from the syllabus — Raman writes it, you refine it."
        primary={{ label: "Generate notes", to: "/notes/workspace", search: { topic: chapter.label } }}
      />
    );
  }
  return (
    <article className="prose-notes" style={{ animation: "wsFade .4s ease-out both" }}>
      <div className="flex items-center gap-3 text-[12px] text-[color:var(--warm-ink)]/55">
        <span className="inline-flex items-center gap-1"><Timer className="size-3.5" /> ~{readingMinutes} min read</span>
        <span>·</span>
        <span>{notes.length} notes attached</span>
      </div>

      <h1 className="mt-6 font-heading text-[40px] leading-[1.05] font-extrabold tracking-[-0.03em]">{chapter.label}</h1>
      <p className="mt-4 text-[18px] leading-[1.75] text-[color:var(--warm-ink)]/80">
        This chapter brings together the notes you've generated so far. Reading is
        distraction-free, typography is calibrated for long sessions, and every
        selection can become a note, flashcard or quiz — one keystroke away.
      </p>

      <Callout tint="var(--a-cyan)" label="How to use this workspace">
        Highlight any sentence to send it to Raman, save it as a flashcard, or
        turn it into a quiz question. Nothing opens in a new tab.
      </Callout>

      <ul className="mt-8 space-y-3">
        {notes.map((n) => (
          <li key={n.id}>
            <Link
              to="/notes"
              className="group flex items-center justify-between rounded-2xl bg-white border border-black/5 p-4 mk-lift"
            >
              <div className="min-w-0">
                <div className="font-heading text-[17px] font-extrabold text-[color:var(--warm-ink)] truncate">{n.title}</div>
                <div className="text-[12px] text-[color:var(--warm-ink)]/55">
                  {n.format ?? "note"}{n.updated_at ? ` · ${new Date(n.updated_at).toLocaleDateString()}` : ""}
                </div>
              </div>
              <ArrowRight className="size-4 text-[color:var(--warm-ink)]/40 group-hover:translate-x-0.5 group-hover:text-[color:var(--warm-ink)] transition" />
            </Link>
          </li>
        ))}
      </ul>
    </article>
  );
}

/* PDF — split view empty state (upload adapter TODO) */

function PdfMode({ chapter }: { chapter: { slug: string; label: string } }) {
  const [fileName, setFileName] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div style={{ animation: "wsFade .4s ease-out both" }}>
      {fileName ? (
        <div className="grid gap-4 md:grid-cols-[1.15fr_0.85fr]">
          <div
            className="rounded-3xl bg-white border border-black/5 p-8 min-h-[520px] grid place-items-center text-center"
            style={{ boxShadow: "var(--mk-shadow-2)" }}
          >
            <div>
              <FileText className="mx-auto size-8 text-[color:var(--warm-ink)]/40" />
              <div className="mt-3 font-heading text-lg font-extrabold text-[color:var(--warm-ink)]">{fileName}</div>
              <p className="mt-1 text-[13px] text-[color:var(--warm-ink)]/60">
                {/* TODO: replace with real PDF renderer + selection toolbar */}
                Renderer coming next release. Highlight, note-from-selection and
                flashcard-from-selection tools plug into this same view.
              </p>
            </div>
          </div>
          <aside className="rounded-3xl bg-[color:var(--warm-bg)]/60 border border-dashed border-black/10 p-6">
            <div className="mk-eyebrow">
              <span className="size-2 rounded-full" style={{ background: "var(--a-yellow)" }} />
              Selection tools
            </div>
            <ul className="mt-4 space-y-2 text-[13px] text-[color:var(--warm-ink)]/75">
              <li className="inline-flex items-center gap-2"><Highlighter className="size-3.5" /> Highlight → save to bookmarks</li>
              <li className="inline-flex items-center gap-2"><BookOpen  className="size-3.5" /> Create note from selection</li>
              <li className="inline-flex items-center gap-2"><Layers    className="size-3.5" /> Turn selection into a flashcard</li>
              <li className="inline-flex items-center gap-2"><Target    className="size-3.5" /> Generate quiz from selection</li>
              <li className="inline-flex items-center gap-2"><MessageCircle className="size-3.5" /> Ask Raman about selection</li>
            </ul>
          </aside>
        </div>
      ) : (
        <PremiumEmpty
          icon={FileText}
          title="Open a PDF next to your notes."
          body="Upload the chapter PDF — highlights, notes, flashcards and quizzes stay stitched to the exact page you read them from."
          primaryButton={{
            label: "Upload a PDF",
            onClick: () => inputRef.current?.click(),
            icon: Upload,
          }}
          secondary={{ label: "Browse chapter library", to: "/study-hub" }}
        />
      )}
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setFileName(f.name);
        }}
      />
      {/* Track chapter usage — keeps types honest */}
      <span className="sr-only">Chapter: {chapter.label}</span>
    </div>
  );
}

/* FLASHCARDS — decks + inline flip preview */

function FlashcardsMode({ chapter, data }: { chapter: { slug: string; label: string }; data: TopicWorkspace | null }) {
  const decks = data?.decks ?? [];
  if (!decks.length) {
    return (
      <PremiumEmpty
        icon={Layers}
        title="No flashcards for this chapter."
        body="Generate a revision deck from your notes — Raman writes spaced-repetition cards you can flip right here."
        primary={{ label: "Generate flashcards", to: "/ai/flashcards-studio", search: { topic: chapter.label } }}
      />
    );
  }
  return (
    <div className="space-y-6" style={{ animation: "wsFade .4s ease-out both" }}>
      <FlipCard chapter={chapter.label} />

      <div>
        <div className="mk-eyebrow">
          <span className="size-2 rounded-full" style={{ background: "var(--a-cyan)" }} />
          Your decks
        </div>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {decks.map((d) => (
            <li key={d.id}>
              <Link
                to="/flashcards"
                className="group flex items-center justify-between rounded-2xl bg-white border border-black/5 p-4 mk-lift"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[15px] text-[color:var(--warm-ink)] truncate">{d.title}</div>
                  <div className="text-[12px] text-[color:var(--warm-ink)]/55">
                    {d.updated_at ? new Date(d.updated_at).toLocaleDateString() : "Deck"}
                  </div>
                </div>
                <PlayCircle className="size-5 text-[color:var(--warm-ink)]/40 group-hover:text-[color:var(--warm-ink)] transition" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const SAMPLE_CARD = {
  q: "Define the term and one everyday example.",
  a: "A one-line, memorable definition — followed by a real-world example so the concept sticks.",
};

function FlipCard({ chapter }: { chapter: string }) {
  const [flipped, setFlipped] = useState(false);
  const [confidence, setConfidence] = useState<null | "again" | "hard" | "good" | "easy">(null);
  return (
    <div>
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        className="group block w-full text-left rounded-3xl bg-white border border-black/5 p-8 min-h-[220px] transition mk-lift"
        style={{ boxShadow: "var(--mk-shadow-2)" }}
      >
        <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/50">
          {flipped ? "Answer" : "Question"} · {chapter}
        </div>
        <p className="mt-4 font-heading text-2xl leading-snug font-extrabold text-[color:var(--warm-ink)]"
          style={{ transition: "opacity .25s ease" }}>
          {flipped ? SAMPLE_CARD.a : SAMPLE_CARD.q}
        </p>
        <div className="mt-6 text-[12px] font-semibold text-[color:var(--warm-ink)]/45">
          Tap to {flipped ? "hide" : "reveal"} · demo card
        </div>
      </button>
      {flipped && (
        <div className="mt-3 grid grid-cols-4 gap-2">
          {(["again", "hard", "good", "easy"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setConfidence(k)}
              className={`mk-press h-11 rounded-full text-[13px] font-semibold border transition ${
                confidence === k
                  ? "bg-[color:var(--warm-ink)] text-white border-transparent"
                  : "bg-white border-black/5 text-[color:var(--warm-ink)]/75 hover:border-black/15"
              }`}
            >
              {k === "again" ? "Again" : k === "hard" ? "Hard" : k === "good" ? "Good" : "Easy"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* QUIZ — inline Q/A */

function QuizMode({ chapter, data }: { chapter: { slug: string; label: string }; data: TopicWorkspace | null }) {
  const quizzes = data?.quizzes ?? [];
  const [picked, setPicked] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);

  if (!quizzes.length) {
    return (
      <PremiumEmpty
        icon={Target}
        title="No practice questions yet."
        body="Generate a quiz from this chapter — questions appear here with explanations, and every attempt updates your weak spots."
        primary={{ label: "Generate a quiz", to: "/ai/quiz-studio", search: { topic: chapter.label } }}
      />
    );
  }

  return (
    <div className="space-y-6" style={{ animation: "wsFade .4s ease-out both" }}>
      <article
        className="rounded-3xl bg-white border border-black/5 p-8"
        style={{ boxShadow: "var(--mk-shadow-2)" }}
      >
        <div className="mk-eyebrow">
          <span className="size-2 rounded-full" style={{ background: "var(--a-indigo)" }} />
          Practice · {chapter.label}
        </div>
        <h2 className="mt-3 font-heading text-2xl font-extrabold text-[color:var(--warm-ink)]">
          Which statement best captures the core principle of this chapter?
        </h2>
        <ul className="mt-6 space-y-2">
          {[
            { key: "a", text: "It only applies to closed systems.",  correct: false },
            { key: "b", text: "It generalises to any bounded model.", correct: true },
            { key: "c", text: "It is purely theoretical.",           correct: false },
          ].map((opt) => {
            const active = picked === opt.key;
            const wrongPick = reveal && active && !opt.correct;
            const rightPick = reveal && opt.correct;
            return (
              <li key={opt.key}>
                <button
                  type="button"
                  onClick={() => { setPicked(opt.key); setReveal(true); }}
                  className={`w-full text-left rounded-2xl border p-4 text-[14px] transition ${
                    rightPick ? "border-[color:var(--a-lime)] bg-[color:color-mix(in_oklab,var(--a-lime)_18%,white)]"
                    : wrongPick ? "border-[color:var(--a-coral)] bg-[color:color-mix(in_oklab,var(--a-coral)_18%,white)]"
                    : active ? "border-[color:var(--warm-ink)]/25 bg-white"
                    : "border-black/5 bg-white hover:border-black/15"}`}
                >
                  <span className="font-semibold text-[color:var(--warm-ink)]">{opt.text}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {reveal && (
          <div className="mt-5 rounded-2xl border border-black/5 bg-[color:var(--warm-bg)]/60 p-4">
            <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
              Explanation
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-[color:var(--warm-ink)]/75">
              The principle abstracts over any bounded model — the closed-system case is one instance, not the whole rule.
            </p>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => { setPicked(null); setReveal(false); }}
                className="mk-press inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[color:var(--warm-ink)] text-white text-[13px] font-semibold"
              >
                Next question <ArrowRight className="size-3.5" />
              </button>
              <span className="text-[12px] text-[color:var(--warm-ink)]/50">Score updates your weak spots automatically.</span>
            </div>
          </div>
        )}
      </article>

      <div>
        <div className="mk-eyebrow">
          <span className="size-2 rounded-full" style={{ background: "var(--a-coral)" }} />
          Chapter quizzes
        </div>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {quizzes.map((q) => (
            <li key={q.id}>
              <Link
                to="/ai/quiz-studio"
                className="group flex items-center justify-between rounded-2xl bg-white border border-black/5 p-4 mk-lift"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[15px] text-[color:var(--warm-ink)] truncate">{q.title}</div>
                  <div className="text-[12px] text-[color:var(--warm-ink)]/55">
                    {q.updated_at ? new Date(q.updated_at).toLocaleDateString() : "Quiz"}
                  </div>
                </div>
                <PlayCircle className="size-5 text-[color:var(--warm-ink)]/40 group-hover:text-[color:var(--warm-ink)] transition" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* HISTORY */

function HistoryMode({ chapter, data }: { chapter: { slug: string; label: string }; data: TopicWorkspace | null }) {
  type Event = { icon: LucideIcon; label: string; when: string | null; tint: string };
  const events: Event[] = [];
  data?.notes.slice(0, 5).forEach((n) => events.push({ icon: BookOpen, label: `Generated notes · ${n.title}`, when: n.updated_at, tint: "var(--a-indigo)" }));
  data?.decks.slice(0, 5).forEach((d) => events.push({ icon: Layers, label: `Created deck · ${d.title}`, when: d.updated_at, tint: "var(--a-cyan)" }));
  data?.quizzes.slice(0, 5).forEach((q) => events.push({ icon: Target, label: `Built quiz · ${q.title}`, when: q.updated_at, tint: "var(--a-coral)" }));
  data?.attempts.slice(0, 5).forEach((a) => events.push({
    icon: Check,
    label: `Attempted quiz · ${a.accuracy != null ? Math.round(a.accuracy * 100) + "%" : "in progress"}`,
    when: a.completed_at, tint: "var(--a-lime)",
  }));
  events.sort((a, b) => (b.when ?? "").localeCompare(a.when ?? ""));

  if (!events.length) {
    return (
      <PremiumEmpty
        icon={History}
        title="Nothing yet in this chapter's history."
        body="Every note, deck, quiz and attempt for this chapter shows up here in order — so you can retrace your thinking."
        primary={{ label: "Start with notes", to: "/notes/workspace", search: { topic: chapter.label } }}
      />
    );
  }

  return (
    <ol className="relative border-l border-black/10 ml-3 space-y-6" style={{ animation: "wsFade .4s ease-out both" }}>
      {events.map((e, i) => (
        <li key={i} className="pl-6 relative">
          <span
            className="absolute -left-[13px] top-1 size-6 rounded-full grid place-items-center bg-white border border-black/10"
            aria-hidden="true"
            style={{ boxShadow: "var(--mk-shadow-1)" }}
          >
            <e.icon className="size-3 text-[color:var(--warm-ink)]" strokeWidth={2.4} />
            <span className="absolute inset-0 rounded-full opacity-60" style={{ background: `color-mix(in oklab, ${e.tint} 25%, transparent)` }} />
          </span>
          <div className="font-semibold text-[14px] text-[color:var(--warm-ink)]">{e.label}</div>
          <div className="text-[12px] text-[color:var(--warm-ink)]/55">
            {e.when ? new Date(e.when).toLocaleString() : "Recent"}
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ────────── Primitives ────────── */

function PanelHeader({
  title, subtitle, onCollapse, collapseIcon: Icon, rightSide,
}: {
  title: string; subtitle?: string; onCollapse: () => void;
  collapseIcon: LucideIcon; rightSide?: boolean;
}) {
  return (
    <div className={`flex items-start gap-2 px-4 pt-4 pb-3 ${rightSide ? "flex-row-reverse text-right" : ""}`}>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
          {title}
        </div>
        {subtitle && (
          <div className="mt-0.5 font-heading text-[15px] font-extrabold text-[color:var(--warm-ink)] truncate">
            {subtitle}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onCollapse}
        className="mk-press size-8 rounded-xl grid place-items-center bg-white border border-black/5 text-[color:var(--warm-ink)]/60 hover:text-[color:var(--warm-ink)]"
        aria-label="Collapse panel"
      >
        <Icon className="size-4" />
      </button>
    </div>
  );
}

function MiniIcon({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick?: () => void }) {
  const cls = "size-9 rounded-xl grid place-items-center bg-white border border-black/5 text-[color:var(--warm-ink)]/60 hover:text-[color:var(--warm-ink)] transition mk-press";
  if (onClick) return <button type="button" onClick={onClick} className={cls} aria-label={label}><Icon className="size-4" /></button>;
  return <div className={cls} aria-label={label} title={label}><Icon className="size-4" /></div>;
}

function NavGroup({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2 text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
        <Icon className="size-3.5" /> {title}
      </div>
      <ul className="space-y-1">{children}</ul>
    </div>
  );
}

function NavItem({ label, active, muted, dot }: { label: string; active?: boolean; muted?: boolean; dot?: string }) {
  return (
    <li className={`group flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] transition ${
      active
        ? "bg-white border border-black/5 font-semibold text-[color:var(--warm-ink)]"
        : muted
          ? "text-[color:var(--warm-ink)]/60 hover:bg-white/70"
          : "text-[color:var(--warm-ink)]/80 hover:bg-white/70"
    }`}>
      {dot && <span className="size-1.5 rounded-full shrink-0" style={{ background: dot }} />}
      <span className="truncate">{label}</span>
    </li>
  );
}

function NavLink({ label, subtitle, to, params }: { label: string; subtitle?: string | null; to: "/classroom/$chapter"; params: { chapter: string } }) {
  return (
    <li>
      <Link
        to={to}
        params={params}
        className="group flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] text-[color:var(--warm-ink)]/80 hover:bg-white/70 transition"
      >
        <ChevronRight className="size-3 text-[color:var(--warm-ink)]/40 group-hover:text-[color:var(--warm-ink)] shrink-0" />
        <div className="min-w-0">
          <div className="truncate">{label}</div>
          {subtitle && <div className="text-[11px] text-[color:var(--warm-ink)]/50 truncate">{subtitle}</div>}
        </div>
      </Link>
    </li>
  );
}

function NavEmpty({ text }: { text: string }) {
  return (
    <li className="rounded-xl border border-dashed border-black/10 px-3 py-3 text-[12px] text-[color:var(--warm-ink)]/55">
      {text}
    </li>
  );
}

function AssistantCard({ tint, icon: Icon, title, children }: { tint: string; icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section
      className="rounded-2xl bg-white border border-black/5 p-4"
      style={{ boxShadow: "var(--mk-shadow-1)" }}
    >
      <div className="flex items-center gap-2">
        <span
          className="size-7 rounded-lg grid place-items-center"
          style={{ background: `color-mix(in oklab, ${tint} 40%, white)` }}
          aria-hidden="true"
        >
          <Icon className="size-3.5 text-[color:var(--warm-ink)]" strokeWidth={2.4} />
        </span>
        <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
          {title}
        </div>
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function QuickAction({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mk-press group flex items-center gap-2 rounded-xl bg-white border border-black/5 hover:border-black/15 px-3 py-2.5 text-left text-[12px] font-semibold text-[color:var(--warm-ink)]/80"
    >
      <Icon className="size-3.5 text-[color:var(--warm-ink)]/55 group-hover:text-[color:var(--warm-ink)]" />
      <span className="truncate">{label}</span>
    </button>
  );
}

function Callout({ tint, label, children }: { tint: string; label: string; children: ReactNode }) {
  return (
    <aside
      className="not-prose mt-6 rounded-2xl p-4 border border-black/5"
      style={{ background: `color-mix(in oklab, ${tint} 14%, white)` }}
    >
      <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/60">
        {label}
      </div>
      <div className="mt-1 text-[14px] leading-relaxed text-[color:var(--warm-ink)]/80">
        {children}
      </div>
    </aside>
  );
}

type EmptyPrimaryLink = { label: string; to: string; search?: Record<string, string> };
type EmptyPrimaryButton = { label: string; onClick: () => void; icon?: LucideIcon };

function PremiumEmpty({
  icon: Icon, title, body, primary, primaryButton, secondary,
}: {
  icon: LucideIcon; title: string; body: string;
  primary?: EmptyPrimaryLink;
  primaryButton?: EmptyPrimaryButton;
  secondary?: { label: string; to: string };
}) {
  const ButtonIcon = primaryButton?.icon ?? Plus;
  return (
    <div
      className="rounded-3xl bg-white border border-black/5 p-10 text-center"
      style={{ boxShadow: "var(--mk-shadow-2)", animation: "wsFade .4s ease-out both" }}
    >
      <div
        className="mx-auto size-16 rounded-3xl grid place-items-center"
        style={{ background: "color-mix(in oklab, var(--a-lavender) 32%, white)" }}
        aria-hidden="true"
      >
        <Icon className="size-7 text-[color:var(--warm-ink)]" strokeWidth={2.2} />
      </div>
      <h3 className="mt-5 font-heading text-2xl font-extrabold text-[color:var(--warm-ink)]">{title}</h3>
      <p className="mt-2 text-[14px] text-[color:var(--warm-ink)]/65 max-w-md mx-auto leading-relaxed">{body}</p>
      <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
        {primary && (
          <Link
            to={primary.to}
            search={primary.search}
            className="mk-press inline-flex items-center gap-2 h-12 px-5 rounded-full bg-[color:var(--warm-ink)] text-white font-semibold text-[14px]"
          >
            <Sparkles className="size-4" /> {primary.label}
          </Link>
        )}
        {primaryButton && (
          <button
            type="button"
            onClick={primaryButton.onClick}
            className="mk-press inline-flex items-center gap-2 h-12 px-5 rounded-full bg-[color:var(--warm-ink)] text-white font-semibold text-[14px]"
          >
            <ButtonIcon className="size-4" /> {primaryButton.label}
          </button>
        )}
        {secondary && (
          <Link
            to={secondary.to}
            className="mk-press inline-flex items-center gap-2 h-12 px-5 rounded-full bg-white border border-black/5 font-semibold text-[14px] text-[color:var(--warm-ink)]"
          >
            {secondary.label}
          </Link>
        )}
      </div>
    </div>
  );
}

function ModeSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-6 w-1/3 rounded-full bg-black/5 mk-shimmer" />
      <div className="h-4 w-2/3 rounded-full bg-black/5 mk-shimmer" />
      <div className="h-64 rounded-3xl bg-black/5 mk-shimmer" />
    </div>
  );
}

/* Splitter — pointer-drag resizer */
function ResizeHandle({ side, onResize }: { side: "left" | "right"; onResize: (dx: number) => void }) {
  const startX = useRef<number | null>(null);
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    startX.current = e.clientX;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startX.current == null) return;
    const dx = e.clientX - startX.current;
    startX.current = e.clientX;
    onResize(dx);
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    startX.current = null;
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
  };
  const style: CSSProperties = side === "right"
    ? { right: -3, top: 0, bottom: 0, width: 6, cursor: "col-resize" }
    : { left: -3, top: 0, bottom: 0, width: 6, cursor: "col-resize" };
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      className="absolute z-20 hover:bg-black/10 transition"
      style={style}
    />
  );
}

/* ────────── Helpers ────────── */

function deriveConcepts(label: string, data: TopicWorkspace | null): string[] {
  const bag = new Set<string>();
  if (label) bag.add(label);
  data?.notes.slice(0, 3).forEach((n) => n.title && bag.add(shorten(n.title)));
  data?.decks.slice(0, 2).forEach((d) => d.title && bag.add(shorten(d.title)));
  data?.mindMaps.slice(0, 2).forEach((m) => m.title && bag.add(shorten(m.title)));
  return Array.from(bag).slice(0, 6);
}
function shorten(s: string) { return s.length > 26 ? s.slice(0, 24) + "…" : s; }

/* Local styles for animations, shimmer and scrollbar */
const _stylesInjectedId = "workspace-inline-css";
if (typeof document !== "undefined" && !document.getElementById(_stylesInjectedId)) {
  const style = document.createElement("style");
  style.id = _stylesInjectedId;
  style.textContent = `
    @keyframes wsFade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
    @keyframes wsShimmer { 0% { background-position: -200px 0; } 100% { background-position: calc(200px + 100%) 0; } }
    .mk-shimmer { background: linear-gradient(90deg, rgba(0,0,0,0.03) 0, rgba(0,0,0,0.09) 40px, rgba(0,0,0,0.03) 80px); background-size: 200px 100%; animation: wsShimmer 1.4s ease-in-out infinite; }
    .mk-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
    .mk-scroll::-webkit-scrollbar-thumb { background: color-mix(in oklab, var(--warm-ink) 15%, transparent); border-radius: 999px; }
    @media (prefers-reduced-motion: reduce) {
      .mk-shimmer, [style*="animation: wsFade"] { animation: none !important; }
    }
  `;
  document.head.appendChild(style);
}
