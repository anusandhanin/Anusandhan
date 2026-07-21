import { Suspense, lazy, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BookOpen, PanelLeftOpen, PanelRightOpen, X } from "lucide-react";

import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { EmptyState } from "@/components/ui/state";
import { SkeletonCard } from "@/components/ui/skeletons/premium";

import { ExportMenu } from "./ExportMenu";
import { LeftPanel } from "./LeftPanel";
import { MobileTabBar, TABS, TabsBar } from "./TabsBar";
import { RightPanel } from "./RightPanel";
import { StudyHeader } from "./StudyHeader";
import { touchLastOpened, useStudyNote } from "./use-note";
import type { StudyTabId } from "./types";
import { RepresentationSwitcher } from "@/components/learning-object";
import { REPRESENTATIONS, useLearningObjectFromRow, type RepresentationKind } from "@/lib/learning-object";

// Lazy-load every tab so opening the note is instant and tabs only pay
// their weight when the student actually navigates to them.
const OverviewTab    = lazy(() => import("./tabs/OverviewTab"));
const ReadingTab     = lazy(() => import("./tabs/ReadingTab"));
const RevisionTab    = lazy(() => import("./tabs/RevisionTab"));
const FlashcardsTab  = lazy(() => import("./tabs/FlashcardsTab"));
const QuizTab        = lazy(() => import("./tabs/QuizTab"));
const MindMapTab     = lazy(() => import("./tabs/MindMapTab"));
const InfographicTab = lazy(() => import("./tabs/InfographicTab"));
const PracticeTab    = lazy(() => import("./tabs/PracticeTab"));
const AskRamanTab    = lazy(() => import("./tabs/AskRamanTab"));
const HistoryTab     = lazy(() => import("./tabs/HistoryTab"));

export function StudyWorkspace({ noteId }: { noteId: string }) {
  const { data: note, isLoading, isError } = useStudyNote(noteId);
  const learningObject = useLearningObjectFromRow(note ?? null);
  const [tab, setTab] = useState<StudyTabId>("overview");
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [focus, setFocus] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [activeHeading, setActiveHeading] = useState<string | null>(null);

  useEffect(() => { if (noteId) touchLastOpened(noteId); }, [noteId]);

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (e.key === "f" && !e.metaKey && !e.ctrlKey) { e.preventDefault(); setFocus((v) => !v); }
      else if (e.key === "Escape") setFocus(false);
      else if (e.key === "[") setLeftOpen((v) => !v);
      else if (e.key === "]") setRightOpen((v) => !v);
      else if (e.key >= "1" && e.key <= "9") {
        const i = Number(e.key) - 1;
        const t = TABS[i];
        if (t) setTab(t.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function onJump(id: string) {
    setTab("reading");
    // Wait a tick for the reading tab to mount, then scroll.
    setTimeout(() => {
      const el = document.getElementById(id);
      if (!el) return;
      const y = el.getBoundingClientRect().top + window.scrollY - 100;
      window.scrollTo({ top: y, behavior: "smooth" });
    }, 120);
  }

  if (isLoading) {
    return (
      <AppShell>
        <PageCanvas>
          <div className="grid gap-4 mt-6">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </PageCanvas>
      </AppShell>
    );
  }

  if (isError || !note) {
    return (
      <AppShell>
        <PageCanvas>
          <div className="mt-16">
            <EmptyState
              icon={BookOpen}
              title="We couldn't open this note"
              description="It may have been deleted, or you may not have access to it."
            />
          </div>
        </PageCanvas>
      </AppShell>
    );
  }

  const gridCols = focus
    ? "minmax(0, 1fr)"
    : `${leftOpen ? "260px" : "0"} minmax(0, 1fr) ${rightOpen ? "320px" : "0"}`;

  return (
    <AppShell>
      <div className={focus ? "bg-canvas-bg min-h-dvh" : ""}>
        <PageCanvas>
          {focus ? (
            <button
              onClick={() => setFocus(false)}
              aria-label="Exit focus mode"
              className="fixed top-4 right-4 z-40 inline-flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur ring-1 ring-canvas-line/70 px-3 py-1.5 text-xs font-medium text-canvas-ink/70 hover:text-canvas-ink shadow-sm"
            >
              <X className="size-3.5" aria-hidden /> Exit focus (Esc)
            </button>
          ) : null}

          <StudyHeader
            note={note}
            onExport={() => setExportOpen(true)}
            onFocus={() => setFocus((v) => !v)}
          />

          {learningObject ? (
            <div className="mt-6">
              <RepresentationSwitcher
                object={learningObject}
                active={tabToKind(tab)}
                onSelect={(kind) => {
                  const spec = REPRESENTATIONS[kind];
                  if (spec.tab) setTab(spec.tab as StudyTabId);
                  else if (spec.route && typeof window !== "undefined") window.location.href = spec.route;
                }}
              />
            </div>
          ) : null}

          <div className="mt-4">
            <TabsBar active={tab} onChange={setTab} />
          </div>

          {/* Floating rail toggles on wide screens */}
          {!focus ? (
            <div className="hidden lg:flex fixed bottom-6 right-6 z-30 flex-col gap-2">
              {!leftOpen ? (
                <button
                  onClick={() => setLeftOpen(true)}
                  aria-label="Show table of contents"
                  className="inline-grid size-10 place-items-center rounded-full bg-white/95 backdrop-blur ring-1 ring-canvas-line/70 shadow-md text-canvas-ink/70 hover:text-canvas-ink"
                >
                  <PanelLeftOpen className="size-4" />
                </button>
              ) : null}
              {!rightOpen ? (
                <button
                  onClick={() => setRightOpen(true)}
                  aria-label="Show learning companion"
                  className="inline-grid size-10 place-items-center rounded-full bg-white/95 backdrop-blur ring-1 ring-canvas-line/70 shadow-md text-canvas-ink/70 hover:text-canvas-ink"
                >
                  <PanelRightOpen className="size-4" />
                </button>
              ) : null}
            </div>
          ) : null}

          <div
            className="mt-6 grid gap-6"
            style={{ gridTemplateColumns: gridCols, transition: "grid-template-columns 220ms cubic-bezier(0.22,1,0.36,1)" }}
          >
            {/* LEFT */}
            {!focus && leftOpen ? (
              <LeftPanel
                note={note}
                activeId={activeHeading}
                onJump={onJump}
                onClose={() => setLeftOpen(false)}
              />
            ) : !focus ? <div /> : null}

            {/* CENTER */}
            <main className="min-w-0">
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
              >
                <Suspense fallback={<div className="grid gap-3 mt-4"><SkeletonCard /><SkeletonCard /></div>}>
                  {tab === "overview"    ? <OverviewTab note={note} /> : null}
                  {tab === "reading"     ? <ReadingTab note={note} onActiveHeading={setActiveHeading} /> : null}
                  {tab === "revision"    ? <RevisionTab note={note} /> : null}
                  {tab === "flashcards"  ? <FlashcardsTab note={note} /> : null}
                  {tab === "quiz"        ? <QuizTab note={note} /> : null}
                  {tab === "mindmap"     ? <MindMapTab note={note} /> : null}
                  {tab === "infographic" ? <InfographicTab note={note} /> : null}
                  {tab === "practice"    ? <PracticeTab note={note} /> : null}
                  {tab === "raman"       ? <AskRamanTab note={note} /> : null}
                  {tab === "history"     ? <HistoryTab note={note} /> : null}
                </Suspense>
              </motion.div>
            </main>

            {/* RIGHT */}
            {!focus && rightOpen ? (
              <RightPanel note={note} onOpenTab={setTab} onClose={() => setRightOpen(false)} />
            ) : !focus ? <div /> : null}
          </div>

          <MobileTabBar active={tab} onChange={setTab} />
          <ExportMenu open={exportOpen} onClose={() => setExportOpen(false)} note={note} />
        </PageCanvas>
      </div>
    </AppShell>
  );
}

function tabToKind(tab: StudyTabId): RepresentationKind | undefined {
  switch (tab) {
    case "reading": return "note";
    case "flashcards": return "flashcards";
    case "quiz": return "quiz";
    case "mindmap": return "mindmap";
    case "infographic": return "infographic";
    case "practice": return "practice";
    case "revision": return "revision";
    case "raman": return "raman";
    default: return undefined;
  }
}
