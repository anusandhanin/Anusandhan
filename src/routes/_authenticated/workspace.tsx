import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import {
  WorkspaceProvider,
  useWorkspace,
} from "@/lib/study-workspace/workspace-context";
import {
  ensurePanelsRegistered,
} from "@/lib/study-workspace/workspace-panel-components";
import {
  getPanel,
  listPanels,
  type PanelDock,
  type PanelId,
} from "@/lib/study-workspace/workspace-panels";
import { BUILTIN_PRESETS } from "@/lib/study-workspace/workspace-presets";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

ensurePanelsRegistered();

export const Route = createFileRoute("/_authenticated/workspace")({
  head: () => ({
    meta: [
      { title: "Study Workspace — Anusandhan" },
      {
        name: "description",
        content:
          "Your unified study desk: reader, notes, flashcards, practice, revision, Raman, and progress in one persistent workspace.",
      },
    ],
  }),
  component: WorkspacePage,
});

function WorkspacePage() {
  const { data: userId } = useQuery({
    queryKey: ["workspace-user"],
    queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? "me",
    staleTime: 60_000,
  });
  if (!userId) return <div className="p-6 text-muted-foreground">Loading workspace…</div>;
  return (
    <WorkspaceProvider userId={userId}>
      <WorkspaceShell />
    </WorkspaceProvider>
  );
}

const DOCK_ORDER: PanelDock[] = ["left", "center", "right"];

function WorkspaceShell() {
  const { state, snapshot } = useWorkspace();
  const zones = snapshot.layout.zones;
  const bottom = zones.bottom;
  const availablePanels = useMemo(
    () => listPanels().filter((p) => p.defaultDock !== "hidden"),
    [],
  );

  return (
    <div className="flex h-[calc(100vh-3rem)] flex-col">
      <header className="flex items-center justify-between border-b px-4 py-2">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-semibold">Study Workspace</h1>
          <Badge variant="secondary">{snapshot.layout.preset}</Badge>
        </div>
        <div className="flex items-center gap-2">
          {BUILTIN_PRESETS.map((p) => (
            <Button
              key={p.id}
              size="sm"
              variant="ghost"
              onClick={() => state.loadPreset(p.id)}
            >
              {p.label}
            </Button>
          ))}
          <Button size="sm" variant="ghost" onClick={() => state.undo()} disabled={!state.canUndo()}>Undo</Button>
          <Button size="sm" variant="ghost" onClick={() => state.redo()} disabled={!state.canRedo()}>Redo</Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {DOCK_ORDER.map((dock) => {
          const zone = zones[dock];
          if (!zone.panels.length) return null;
          const width = dock === "center" ? "flex-1" : "";
          const basis = dock === "center" ? undefined : `${zone.size}%`;
          return (
            <div
              key={dock}
              className={`flex flex-col gap-2 border-r p-2 last:border-r-0 ${width}`}
              style={basis ? { flexBasis: basis } : undefined}
            >
              {zone.panels.map((slot) => (
                <PanelHost key={slot.id} panelId={slot.id} />
              ))}
            </div>
          );
        })}
      </div>

      {bottom.panels.length > 0 && (
        <div className="border-t p-2" style={{ height: `${Math.max(15, bottom.size)}%` }}>
          {bottom.panels.map((slot) => (
            <PanelHost key={slot.id} panelId={slot.id} />
          ))}
        </div>
      )}

      <footer className="flex flex-wrap items-center gap-2 border-t px-4 py-2 text-xs">
        <span className="text-muted-foreground">Add panel:</span>
        {availablePanels.map((p) => (
          <Button
            key={p.id}
            size="sm"
            variant="outline"
            onClick={() => state.openPanel(p.id, p.defaultDock === "hidden" ? "right" : p.defaultDock, p.defaultSize ?? 25)}
          >
            + {p.title}
          </Button>
        ))}
      </footer>
    </div>
  );
}

function PanelHost({ panelId }: { panelId: PanelId }) {
  const { state } = useWorkspace();
  const descriptor = getPanel(panelId);
  if (!descriptor) return null;
  const Component = descriptor.Component;
  return (
    <div className="relative flex-1 min-h-[120px]">
      <button
        className="absolute right-2 top-2 z-10 text-xs text-muted-foreground hover:text-foreground"
        onClick={() => state.closePanel(panelId)}
        aria-label={`Close ${descriptor.title}`}
      >
        ×
      </button>
      {Component ? (
        <Component />
      ) : (
        <div className="flex h-full items-center justify-center rounded-md border text-xs text-muted-foreground">
          {descriptor.title} — no renderer registered
        </div>
      )}
    </div>
  );
}
