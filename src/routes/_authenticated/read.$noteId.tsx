// Classroom Immersive Reader — 3-panel workspace built on top of the existing
// ai_notes content. Additive: does not modify `/notes/workspace` or `/classroom/*`.
//
// Left  : subject/chapter/recent navigation (scoped to the signed-in user).
// Center: distraction-free reading surface (markdown + math + code).
// Right : outline, reading progress, reading preferences, quick actions.
//
// Reading modes (theme, size, width, spacing, font) reuse `useReadingPrefs`.
// Focus / distraction-free / page-mode / continuous-scroll toggles come from
// `useReaderModes`. Preferences persist in localStorage per user.

import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, BookOpen, Clock, Focus, Maximize2, Minimize2, PanelLeftClose,
  PanelLeftOpen, PanelRightClose, PanelRightOpen, ScrollText, Layers,
} from "lucide-react";

import { AppShell } from "@/components/site/app-shell";
import { Button } from "@/components/ui/button";
import { LoadingState, EmptyState } from "@/components/ui/state";
import { MarkdownView } from "@/components/ai/markdown-view";
import { NotebookToc } from "@/components/ai/notebook-toc";
import { ReadingProgress } from "@/components/ai/reading-progress";
import { ReadingPreferencesButton, useReadingPrefs } from "@/components/ai/reading-preferences";
import { notesContentBus } from "@/lib/notes-content-bus";
import { useReaderModes } from "@/lib/reader-modes";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import {
  HighlightOverlay, SelectionToolbar, ReaderAnnotationsPanel,
  useReaderSelection, useAIActions, useCreateHighlightFromSelection,
  BookmarkQuickButton,
} from "@/components/reader/reader-annotations";
import { useHighlights } from "@/lib/reader-data";
import {
  FloatingWorkspace, FloatingToolbar, PremiumSummary,
  ReadingProgressBar, useActiveHeading, useReaderProgress,
} from "@/components/reader/premium";
import {
  useReaderShortcuts, useReadingTracker, ReaderCommandPalette, HeadingActions,
  useLearningSync, useReaderInsight, ReaderInsightCard, MasteryPills,
} from "@/components/reader/intelligence";
import {
  useWorkspaceMode, useAdaptiveRecommendation,
  LearningDock, AdaptiveRecommendationBanner,
  type WorkspaceMode,
} from "@/components/reader/adaptive";
import { useCreateBookmark } from "@/lib/reader-data";
import { toast } from "sonner";
import { LearningLauncher } from "@/components/learning/learning-launcher";
import { readerHeadingsToLearningItems } from "@/lib/session/adapters/reader";

type NoteRow = {
  id: string;
  title: string;
  content: string | null;
  subject: string | null;
  topic: string | null;
  reading_time_minutes: number | null;
  updated_at: string | null;
  last_opened_at: string | null;
};

export const Route = createFileRoute("/_authenticated/read/$noteId")({
  head: () => ({
    meta: [
      { title: "Reader — Classroom" },
      { name: "description", content: "Distraction-free reading workspace for your notes." },
    ],
  }),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="max-w-xl mx-auto mt-16 p-6 rounded-2xl border border-border bg-card">
          <h2 className="text-lg font-semibold">Couldn't open this note</h2>
          <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
          <Button className="mt-4" onClick={() => { reset(); router.invalidate(); }}>Try again</Button>
        </div>
      </AppShell>
    );
  },
  notFoundComponent: () => (
    <AppShell>
      <div className="max-w-xl mx-auto mt-16 p-6 rounded-2xl border border-border bg-card">
        Note not found.
      </div>
    </AppShell>
  ),
  component: ReaderPage,
});

function ReaderPage() {
  const { noteId } = Route.useParams();
  const { user } = useAuth();
  const uid = user?.id ?? "";
  const navigate = useNavigate();

  const readingPrefs = useReadingPrefs(uid);
  const readerModes = useReaderModes(uid);

  // Left / right panel visibility (independent of focus modes).
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  // Phase B: on lg+, the right column collapses to 0 and the floating workspace takes over.
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const upd = () => setIsDesktop(mq.matches);
    upd();
    mq.addEventListener("change", upd);
    return () => mq.removeEventListener("change", upd);
  }, []);
  const rightColWidth = isDesktop ? "0" : rightOpen ? "17rem" : "0";

  /* -------- Slice 2: annotations wiring -------- */
  const READER_ID = "reader-article";
  const { selection, clear: clearSelection } = useReaderSelection(READER_ID);
  const { data: highlights = [] } = useHighlights(uid, noteId);
  const createHighlight = useCreateHighlightFromSelection(uid, noteId);
  const ai = useAIActions(uid, noteId);

  const onScrollToHighlight = useCallback((id: string) => {
    const el = document.querySelector<HTMLElement>(`mark[data-hid="${id}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("reader-hl-flash");
    window.setTimeout(() => el.classList.remove("reader-hl-flash"), 1200);
  }, []);
  const onScrollToParagraph = useCallback((idx: number) => {
    const root = document.getElementById(READER_ID);
    if (!root) return;
    const paragraphs = root.querySelectorAll<HTMLElement>("p, li, h1, h2, h3, h4, blockquote, pre, td");
    const el = paragraphs[idx];
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  const { data: note, isLoading: noteLoading } = useQuery({
    queryKey: ["reader-note", uid, noteId],
    enabled: !!uid && !!noteId,
    queryFn: async (): Promise<NoteRow | null> => {
      const { data, error } = await supabase
        .from("ai_notes")
        .select("id, title, content, subject, topic, reading_time_minutes, updated_at, last_opened_at")
        .eq("id", noteId).maybeSingle();
      if (error) throw error;
      return data as NoteRow | null;
    },
  });

  const { data: notes = [] } = useQuery({
    queryKey: ["reader-notes", uid],
    enabled: !!uid,
    queryFn: async (): Promise<NoteRow[]> => {
      const { data, error } = await supabase
        .from("ai_notes")
        .select("id, title, content, subject, topic, reading_time_minutes, updated_at, last_opened_at")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as NoteRow[];
    },
  });

  // Publish current note markdown to the shared bus so <NotebookToc/> and other
  // passive observers can subscribe without receiving it as a prop on every
  // parent render.
  useEffect(() => {
    notesContentBus.set(note?.content ?? "");
    return () => { notesContentBus.set(""); };
  }, [note?.content]);

  // Touch last_opened_at so "Continue reading" surfaces this note next time.
  useEffect(() => {
    if (!uid || !noteId) return;
    void supabase.from("ai_notes").update({ last_opened_at: new Date().toISOString() }).eq("id", noteId);
  }, [uid, noteId]);

  // Group left-nav notes by subject.
  const grouped = useMemo(() => {
    const m = new Map<string, NoteRow[]>();
    for (const n of notes) {
      const key = n.subject?.trim() || "Unfiled";
      const arr = m.get(key) ?? [];
      arr.push(n);
      m.set(key, arr);
    }
    return Array.from(m.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [notes]);

  const recent = useMemo(
    () => notes.filter((n) => n.last_opened_at).slice(0, 6),
    [notes],
  );

  const { pct } = useReaderProgress(noteId);
  const { headings, activeId } = useActiveHeading("reader-article", note?.content);
  const onJumpHeading = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY - 80;
    window.scrollTo({ top: y, behavior: "smooth" });
  }, []);

  // Session OS: convert existing Reader headings into checkpoint LearningItems.
  const readerLearningItems = useMemo(
    () =>
      note
        ? readerHeadingsToLearningItems(headings, {
            noteId,
            title: note.title,
            subject: note.subject,
            topic: note.topic,
          })
        : [],
    [headings, note, noteId],
  );

  /* -------- Phase C: intelligence layer -------- */
  const wordCount = useMemo(
    () => (note?.content ? note.content.trim().split(/\s+/).length : 0),
    [note?.content],
  );
  const readingStats = useReadingTracker(noteId, wordCount || null);
  useLearningSync({ userId: uid, noteId, containerId: "reader-article", ready: !!note?.content });

  const [paletteOpen, setPaletteOpen] = useState(false);
  const createBookmark = useCreateBookmark(uid, noteId);

  const runContextualAI = useCallback((
    action: "explain" | "simplify" | "summarize" | "flashcards" | "mcqs",
    text?: string,
  ) => {
    const source = (text ?? note?.title ?? "").trim();
    if (!source) return;
    void ai.run(action, source);
  }, [ai, note?.title]);

  const shortcutHandlers = useMemo(() => ({
    onAskRaman: () => runContextualAI("explain", selection?.text || note?.title),
    onQuiz: () => runContextualAI("mcqs", selection?.text || note?.content?.slice(0, 2000)),
    onFlashcards: () => runContextualAI("flashcards", selection?.text || note?.content?.slice(0, 2000)),
    onHighlight: () => { if (selection) { createHighlight(selection, "yellow"); clearSelection(); } },
    onMindMap: () => runContextualAI("summarize", selection?.text || note?.content?.slice(0, 2000)),
    onCommandPalette: () => setPaletteOpen((v) => !v),
    onEscape: () => setPaletteOpen(false),
  }), [runContextualAI, selection, note, createHighlight, clearSelection]);
  useReaderShortcuts(shortcutHandlers);

  const insight = useReaderInsight({
    userId: uid,
    noteTitle: note?.title,
    stats: readingStats,
    onQuiz: () => runContextualAI("mcqs", note?.content?.slice(0, 2000)),
    onFlashcards: () => runContextualAI("flashcards", note?.content?.slice(0, 2000)),
    onRevise: () => runContextualAI("summarize", note?.content?.slice(0, 2000)),
    onAskRaman: () => runContextualAI("explain", note?.title),
  });
  /* -------- Phase E: adaptive workspace orchestration -------- */
  const [modeOverride, setModeOverride] = useState<WorkspaceMode | null>(null);
  const workspaceMode = useWorkspaceMode({
    userId: uid, noteId, stats: readingStats, override: modeOverride,
  });
  const recommendation = useAdaptiveRecommendation({
    userId: uid,
    mode: workspaceMode.mode,
    stats: readingStats,
    handlers: {
      quiz: () => runContextualAI("mcqs", note?.content?.slice(0, 2000)),
      flashcards: () => runContextualAI("flashcards", note?.content?.slice(0, 2000)),
      revise: () => runContextualAI("summarize", note?.content?.slice(0, 2000)),
      askRaman: () => runContextualAI("explain", note?.title),
    },
  });




  return (
    <AppShell>
      <ReadingProgressBar pct={pct} />
      <div className={readerModes.surfaceClass}>
        <div
          className="grid gap-0 min-h-[calc(100dvh-3.5rem)]"
          style={{
            gridTemplateColumns: `${leftOpen ? "14rem" : "0"} minmax(0, 1fr) ${rightColWidth}`,
            transition: "grid-template-columns 220ms cubic-bezier(0.22, 1, 0.36, 1)",
            willChange: "grid-template-columns",
          }}
        >
          {/* ============ LEFT: subjects · chapters · recent ============ */}
          <aside
            data-reader-nav
            className="border-r border-border/60 bg-card/50 overflow-hidden"
          >
            {leftOpen && (
              <div className="h-[calc(100dvh-3.5rem)] overflow-y-auto p-3 space-y-4">
                <Link
                  to="/read"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="size-3.5" /> Library
                </Link>

                {recent.length > 0 && (
                  <NavGroup icon={Clock} title="Continue reading">
                    {recent.map((n) => (
                      <NavItem key={n.id} note={n} active={n.id === noteId} />
                    ))}
                  </NavGroup>
                )}

                {grouped.map(([subject, items]) => (
                  <NavGroup key={subject} icon={BookOpen} title={subject}>
                    {items.map((n) => (
                      <NavItem key={n.id} note={n} active={n.id === noteId} />
                    ))}
                  </NavGroup>
                ))}

                {notes.length === 0 && !noteLoading && (
                  <p className="text-xs text-muted-foreground px-2">
                    No notes yet. Generate some in Notes to start reading here.
                  </p>
                )}
              </div>
            )}
          </aside>

          {/* ============ CENTER: reading surface ============ */}
          <main data-reader-center className="min-w-0 relative">
            <ReadingProgress targetId="reader-article" />

            {/* Reader toolbar — sticky, discreet */}
            <div className="sticky top-0 z-10 flex items-center gap-1 px-3 py-2 border-b border-border/60 bg-background/85 backdrop-blur">
              <ToolbarToggle
                label={leftOpen ? "Hide navigation" : "Show navigation"}
                onClick={() => setLeftOpen((v) => !v)}
              >
                {leftOpen ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
              </ToolbarToggle>

              <div className="flex-1 min-w-0 px-2 truncate text-xs font-medium text-muted-foreground">
                {note?.subject && <span className="text-foreground/70">{note.subject} · </span>}
                {note?.title ?? "…"}
              </div>

              <ToolbarToggle
                label={readerModes.modes.pageMode ? "Continuous scroll" : "Page mode"}
                active={readerModes.modes.pageMode}
                onClick={() => readerModes.toggle("pageMode")}
              >
                <ScrollText className="size-4" />
              </ToolbarToggle>
              <ToolbarToggle
                label="Focus mode (F)"
                active={readerModes.modes.focus}
                onClick={() => readerModes.toggle("focus")}
              >
                <Focus className="size-4" />
              </ToolbarToggle>
              <ToolbarToggle
                label={readerModes.modes.distractionFree ? "Exit full-screen (Shift+F)" : "Distraction-free (Shift+F)"}
                active={readerModes.modes.distractionFree}
                onClick={() => readerModes.toggle("distractionFree")}
              >
                {readerModes.modes.distractionFree ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </ToolbarToggle>
              <ReadingPreferencesButton
                prefs={readingPrefs.prefs}
                onChange={readingPrefs.update}
                onReset={readingPrefs.reset}
              />
              {uid && noteId && <BookmarkQuickButton userId={uid} noteId={noteId} />}
              {readerLearningItems.length > 0 && (
                <LearningLauncher
                  source="reader"
                  profile="reader"
                  scopeLabel={note?.title ?? "Chapter"}
                  scopeKind="pdf"
                  items={readerLearningItems}
                  label="Guided reading"
                />
              )}
              <ToolbarToggle
                label={rightOpen ? "Hide side panel" : "Show side panel"}
                onClick={() => setRightOpen((v) => !v)}
              >
                {rightOpen ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
              </ToolbarToggle>
            </div>

            <article
              id="reader-article"
              className={"group mx-auto max-w-[68rem] px-6 md:px-12 lg:px-16 py-10 md:py-14 reader-typography " + readingPrefs.surfaceClass}
              style={{ contain: "layout paint style" }}
            >
              {noteLoading ? (
                <LoadingState label="Opening note…" />
              ) : !note ? (
                <EmptyState
                  icon={BookOpen}
                  title="Note not found"
                  description="It may have been deleted or you may not have access."
                  action={<Button onClick={() => navigate({ to: "/read" })}>Back to library</Button>}
                />
              ) : (
                <>
                  <header className="mb-8 md:mb-10">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      {note.subject ?? "Note"}
                    </div>
                    <h1 className="mt-2 text-4xl md:text-5xl font-heading font-bold text-foreground leading-[1.1] tracking-tight">
                      {note.title}
                    </h1>
                    <div className="mt-3 text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-1">
                      {note.reading_time_minutes ? <span>{note.reading_time_minutes} min read</span> : null}
                      {note.updated_at ? <span>Updated {new Date(note.updated_at).toLocaleDateString()}</span> : null}
                    </div>
                  </header>
                  <ReaderBody text={note.content ?? "*This note has no content yet.*"} />
                  <ReaderInsightCard insight={insight} />
                  <AdaptiveRecommendationBanner rec={recommendation} />
                </>
              )}
            </article>

            {/* Highlight overlay: re-applies stored marks after every render. */}
            <HighlightOverlay
              containerId="reader-article"
              highlights={highlights}
              onClickHighlight={onScrollToHighlight}
            />

            {/* Phase C: inline heading quick-actions */}
            {note?.content ? (
              <HeadingActions
                containerId="reader-article"
                onAction={(action, text) => {
                  const map = { quiz: "mcqs", flashcards: "flashcards", mindmap: "summarize", summary: "summarize", explain: "explain" } as const;
                  runContextualAI(map[action], text);
                }}
              />
            ) : null}

            {/* Phase D: mastery pills from learning memory */}
            {uid && note?.content ? (
              <MasteryPills userId={uid} containerId="reader-article" refreshKey={noteId} />
            ) : null}

            {/* Floating selection toolbar */}
            {selection && uid && noteId && (
              <SelectionToolbar
                selection={selection}
                onHighlight={(c) => { createHighlight(selection, c); clearSelection(); }}
                onNote={() => { createHighlight(selection, "yellow"); clearSelection(); }}
                onAI={(action) => { void ai.run(action, selection.text); clearSelection(); }}
              />
            )}
          </main>

          {/* ============ RIGHT: annotations workspace (tablet / mobile only) ============ */}
          <aside
            data-reader-aside
            className="border-l border-border/60 bg-card/40 overflow-hidden lg:hidden"
          >
            {rightOpen && uid && noteId && (
              <div className="h-[calc(100dvh-3.5rem)]">
                <ReaderAnnotationsPanel
                  userId={uid}
                  noteId={noteId}
                  aiResults={ai.results}
                  onDismissAI={ai.dismiss}
                  onScrollToHighlight={onScrollToHighlight}
                  onScrollToParagraph={onScrollToParagraph}
                  outlineSlot={
                    <div className="relative">
                      <NotebookToc containerId="reader-article" />
                      {(!note?.content || note.content.length === 0) && (
                        <p className="text-xs text-muted-foreground">
                          Outline appears once headings are detected.
                        </p>
                      )}
                    </div>
                  }
                />
              </div>
            )}
          </aside>
        </div>

        {/* ============ Phase B: floating workspace (desktop lg+) ============ */}
        {isDesktop && uid && noteId && rightOpen && (
          <FloatingWorkspace title="Study Workspace">
            <div className="space-y-4">
              <PremiumSummary
                title={note?.title}
                subject={note?.subject}
                headings={headings}
                activeId={activeId}
                pct={pct}
                readingMinutes={note?.reading_time_minutes}
                onJump={onJumpHeading}
              />
              <ReaderAnnotationsPanel
                userId={uid}
                noteId={noteId}
                aiResults={ai.results}
                onDismissAI={ai.dismiss}
                onScrollToHighlight={onScrollToHighlight}
                onScrollToParagraph={onScrollToParagraph}
                outlineSlot={null}
              />
            </div>
          </FloatingWorkspace>
        )}

        {/* ============ Phase B: floating bottom toolbar ============ */}
        {isDesktop && (
          <FloatingToolbar>
            <ToolbarToggle
              label={readerModes.modes.pageMode ? "Continuous scroll" : "Page mode"}
              active={readerModes.modes.pageMode}
              onClick={() => readerModes.toggle("pageMode")}
            >
              <ScrollText className="size-4" />
            </ToolbarToggle>
            <ToolbarToggle
              label="Focus mode"
              active={readerModes.modes.focus}
              onClick={() => readerModes.toggle("focus")}
            >
              <Focus className="size-4" />
            </ToolbarToggle>
            <ToolbarToggle
              label={readerModes.modes.distractionFree ? "Exit full-screen" : "Distraction-free"}
              active={readerModes.modes.distractionFree}
              onClick={() => readerModes.toggle("distractionFree")}
            >
              {readerModes.modes.distractionFree ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </ToolbarToggle>
            <ReadingPreferencesButton
              prefs={readingPrefs.prefs}
              onChange={readingPrefs.update}
              onReset={readingPrefs.reset}
            />
            {uid && noteId && <BookmarkQuickButton userId={uid} noteId={noteId} />}
            <ToolbarToggle
              label={rightOpen ? "Hide workspace" : "Show workspace"}
              onClick={() => setRightOpen((v) => !v)}
            >
              {rightOpen ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
            </ToolbarToggle>
          </FloatingToolbar>
        )}

        {/* ============ Phase C: command palette (Ctrl/Cmd+K) ============ */}
        <ReaderCommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          headings={headings.map((h) => ({ id: h.id, text: h.text, level: h.level }))}
          onJumpHeading={onJumpHeading}
          onAskRaman={() => runContextualAI("explain", note?.title)}
          onQuiz={() => runContextualAI("mcqs", note?.content?.slice(0, 2000))}
          onFlashcards={() => runContextualAI("flashcards", note?.content?.slice(0, 2000))}
          onMindMap={() => runContextualAI("summarize", note?.content?.slice(0, 2000))}
          onSummarize={() => runContextualAI("summarize", note?.content?.slice(0, 4000))}
          onBookmark={() => {
            createBookmark.mutate(
              { kind: "chapter", name: null },
              { onSuccess: () => toast.success("Bookmarked") },
            );
          }}
        />

        {/* ============ Phase E: persistent learning dock ============ */}
        {uid && noteId && (
          <LearningDock
            mode={workspaceMode}
            stats={readingStats}
            pct={pct}
            onSelectMode={setModeOverride}
          />
        )}
      </div>
    </AppShell>
  );
}

/* ---------------- helpers ---------------- */

// Memoized markdown body — prevents re-render on every parent state tick
// (panel toggles, selection, hover) which keeps scrolling buttery-smooth.
const ReaderBody = memo(function ReaderBody({ text }: { text: string }) {
  return <MarkdownView text={text} />;
});


function ToolbarToggle({
  children, label, onClick, active,
}: { children: React.ReactNode; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={
        "inline-flex items-center justify-center size-9 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
        (active
          ? "bg-brand/10 text-brand"
          : "text-muted-foreground hover:bg-muted hover:text-foreground")
      }
    >
      {children}
    </button>
  );
}

function NavGroup({
  icon: Icon, title, children,
}: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex items-center gap-1.5 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        <Icon className="size-3" /> {title}
      </div>
      <ul className="space-y-0.5">{children}</ul>
    </section>
  );
}

function NavItem({ note, active }: { note: NoteRow; active: boolean }) {
  return (
    <li>
      <Link
        to="/read/$noteId"
        params={{ noteId: note.id }}
        className={
          "flex items-center gap-2 px-2 py-1.5 rounded-md text-[12px] leading-snug transition-colors " +
          (active
            ? "bg-brand/10 text-brand font-semibold"
            : "text-foreground/80 hover:bg-muted hover:text-foreground")
        }
      >
        <Layers className={active ? "size-3.5 text-brand" : "size-3.5 text-muted-foreground"} />
        <span className="truncate flex-1">{note.title || "Untitled"}</span>
      </Link>
    </li>
  );
}

