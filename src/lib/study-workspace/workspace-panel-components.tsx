/**
 * Study Workspace — Panel Components (P1).
 *
 * Attaches lightweight Component implementations to every seeded panel
 * descriptor so the dynamic shell can render each dock zone. Heavy
 * surfaces (full Reader, full Notes editor) are represented by compact
 * summary panels that link out to their canonical route — the shell
 * remains additive and never re-implements those modules.
 *
 * Import once at app boot; registration is idempotent.
 */
import { Link } from "@tanstack/react-router";
import { registerPanel, getPanel, type PanelId } from "./workspace-panels";
import { useWorkspace } from "./workspace-context";

function PanelShell({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex h-full flex-col rounded-md border bg-card text-card-foreground">
      <header className="flex items-center justify-between border-b px-3 py-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {action}
      </header>
      <div className="flex-1 overflow-auto p-3 text-sm">{children}</div>
    </section>
  );
}

function LinkOut({ to, label }: { to: string; label: string }) {
  return <Link to={to} className="text-xs text-primary underline underline-offset-2">{label}</Link>;
}

/* ---------- Panels ---------- */

function ReaderPanel() {
  const { snapshot } = useWorkspace();
  const pos = snapshot.reader_position;
  return (
    <PanelShell title="Reader" action={<LinkOut to="/ai/pdf" label="Open reader" />}>
      {pos ? (
        <p className="text-muted-foreground">
          Last position — note <code>{pos.note_id}</code>, ¶ {pos.paragraph_index}
        </p>
      ) : (
        <p className="text-muted-foreground">No reader position yet. Open a chapter to begin.</p>
      )}
    </PanelShell>
  );
}

function NotesPanel() {
  return (
    <PanelShell title="Notes" action={<LinkOut to="/notes/workspace" label="Open notes" />}>
      <p className="text-muted-foreground">Your notes workspace is one click away.</p>
    </PanelShell>
  );
}

function FlashcardsPanel() {
  return (
    <PanelShell title="Flashcards" action={<LinkOut to="/ai/smart-flashcards" label="Study deck" />}>
      <p className="text-muted-foreground">Reviews queued by the spaced-repetition scheduler.</p>
    </PanelShell>
  );
}

function PracticePanel() {
  return (
    <PanelShell title="Practice" action={<LinkOut to="/ai/quiz-generator" label="Start practice" />}>
      <p className="text-muted-foreground">Targeted questions based on your weak topics.</p>
    </PanelShell>
  );
}

function RevisionPanel() {
  return (
    <PanelShell title="Revision" action={<LinkOut to="/raman/mentor-dashboard" label="Open plan" />}>
      <p className="text-muted-foreground">Spaced revision sessions surface here.</p>
    </PanelShell>
  );
}

function StudySessionPanel() {
  return (
    <PanelShell title="Study Session" action={<LinkOut to="/studio" label="Open studio" />}>
      <p className="text-muted-foreground">Focused session controls live in the studio.</p>
    </PanelShell>
  );
}

function LearningIntelligencePanel() {
  return (
    <PanelShell title="Learning Intelligence" action={<LinkOut to="/raman/mentor-console" label="View console" />}>
      <p className="text-muted-foreground">Weak topics, readiness, and interventions.</p>
    </PanelShell>
  );
}

function ResourcesPanel() {
  return (
    <PanelShell title="Resources" action={<LinkOut to="/library" label="Open library" />}>
      <p className="text-muted-foreground">Uploaded PDFs, notes, and reference material.</p>
    </PanelShell>
  );
}

function ProgressPanel() {
  return (
    <PanelShell title="Progress" action={<LinkOut to="/raman/mentor-review" label="Weekly review" />}>
      <p className="text-muted-foreground">Consistency, mastery, and mock trend.</p>
    </PanelShell>
  );
}

function TimelinePanel() {
  return (
    <PanelShell title="Timeline">
      <p className="text-muted-foreground">Activity events from the workflow bus.</p>
    </PanelShell>
  );
}

function RamanPanel() {
  return (
    <PanelShell title="Raman AI" action={<LinkOut to="/raman/mentor-console" label="Console" />}>
      <p className="text-muted-foreground">Ask, do, or recommend — routed through Raman.</p>
    </PanelShell>
  );
}

const COMPONENTS: Record<string, React.ComponentType> = {
  reader: ReaderPanel,
  notes: NotesPanel,
  flashcards: FlashcardsPanel,
  practice: PracticePanel,      // new panel id
  revision: RevisionPanel,      // new panel id
  "study-session": StudySessionPanel,
  "learning-intelligence": LearningIntelligencePanel,
  resources: ResourcesPanel,
  progress: ProgressPanel,
  timeline: TimelinePanel,
  raman: RamanPanel,
};

let registered = false;
export function ensurePanelsRegistered(): void {
  if (registered) return;
  registered = true;

  // Attach Component to seeded panels.
  for (const [id, Component] of Object.entries(COMPONENTS)) {
    const existing = getPanel(id as PanelId);
    if (existing) {
      registerPanel({ ...existing, Component: Component as never });
    } else {
      registerPanel({
        id: id as PanelId,
        title: id.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()),
        defaultDock: "right",
        defaultSize: 25,
        Component: Component as never,
      });
    }
  }
}
