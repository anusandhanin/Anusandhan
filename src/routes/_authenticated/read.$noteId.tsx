// Classroom Immersive Reader — 3-panel workspace built on top of the existing
// ai_notes content. Additive: does not modify `/ai/notes` or `/classroom/*`.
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
import { useCallback, useEffect, useMemo, useState } from "react";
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

  return (
    <AppShell>
      <div className={readerModes.surfaceClass}>
        <div
          className="grid gap-0 min-h-[calc(100dvh-3.5rem)]"
          style={{
            gridTemplateColumns: `${leftOpen ? "18rem" : "0"} minmax(0, 1fr) ${rightOpen ? "20rem" : "0"}`,
            transition: "grid-template-columns 200ms ease",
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
                    No notes yet. Generate some in AI Notes to start reading here.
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
              <ToolbarToggle
                label={rightOpen ? "Hide side panel" : "Show side panel"}
                onClick={() => setRightOpen((v) => !v)}
              >
                {rightOpen ? <PanelRightClose className="size-4" /> : <PanelRightOpen className="size-4" />}
              </ToolbarToggle>
            </div>

            <article
              id="reader-article"
              className={"mx-auto px-6 md:px-10 py-8 " + readingPrefs.surfaceClass}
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
                  <header className="mb-6">
                    <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                      {note.subject ?? "Note"}
                    </div>
                    <h1 className="mt-1 text-3xl md:text-4xl font-heading font-bold text-foreground leading-tight">
                      {note.title}
                    </h1>
                    <div className="mt-2 text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-1">
                      {note.reading_time_minutes ? <span>{note.reading_time_minutes} min read</span> : null}
                      {note.updated_at ? <span>Updated {new Date(note.updated_at).toLocaleDateString()}</span> : null}
                    </div>
                  </header>
                  {/* MarkdownView renders GFM + KaTeX + syntax-highlighted code. */}
                  <MarkdownView text={note.content ?? "*This note has no content yet.*"} />
                </>
              )}
            </article>
          </main>

          {/* ============ RIGHT: outline · quick actions ============ */}
          <aside
            data-reader-aside
            className="border-l border-border/60 bg-card/40 overflow-hidden"
          >
            {rightOpen && (
              <div className="h-[calc(100dvh-3.5rem)] overflow-y-auto p-3 space-y-4">
                <SidePanelSection title="On this page">
                  {/* NotebookToc subscribes to notesContentBus internally. */}
                  <div className="relative">
                    <NotebookToc containerId="reader-article" />
                    {(!note?.content || note.content.length === 0) && (
                      <p className="text-xs text-muted-foreground">
                        Outline appears once headings are detected.
                      </p>
                    )}
                  </div>
                </SidePanelSection>

                <SidePanelSection title="Quick actions">
                  <div className="grid grid-cols-2 gap-1.5">
                    <QuickAction icon={Sparkles} label="Ask AI" hint="Coming soon" disabled />
                    <QuickAction icon={Highlighter} label="Highlight" hint="Next slice" disabled />
                    <QuickAction icon={StickyNote} label="Annotate" hint="Next slice" disabled />
                    <QuickAction icon={Bookmark} label="Bookmark" hint="Next slice" disabled />
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-2">
                    Highlights, annotations, and the AI assistant land in the next Classroom slice.
                  </p>
                </SidePanelSection>

                <SidePanelSection title="Reading modes">
                  <ul className="text-[11px] text-muted-foreground space-y-1">
                    <li><kbd className="kbd">F</kbd> Focus</li>
                    <li><kbd className="kbd">Shift</kbd> + <kbd className="kbd">F</kbd> Distraction-free</li>
                    <li><kbd className="kbd">P</kbd> Page mode</li>
                    <li><kbd className="kbd">Esc</kbd> Exit focus</li>
                  </ul>
                </SidePanelSection>
              </div>
            )}
          </aside>
        </div>
      </div>
    </AppShell>
  );
}

/* ---------------- helpers ---------------- */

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

function SidePanelSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">{title}</div>
      {children}
    </section>
  );
}

function QuickAction({
  icon: Icon, label, hint, disabled,
}: { icon: React.ComponentType<{ className?: string }>; label: string; hint?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={hint}
      className="flex flex-col items-start gap-0.5 px-2.5 py-2 rounded-lg border border-border/60 bg-card text-xs font-medium text-left transition-colors hover:bg-muted disabled:opacity-60 disabled:cursor-not-allowed"
    >
      <Icon className="size-3.5 text-muted-foreground" />
      <span>{label}</span>
      {hint && <span className="text-[10px] text-muted-foreground font-normal">{hint}</span>}
    </button>
  );
}
