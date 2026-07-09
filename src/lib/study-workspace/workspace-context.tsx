/**
 * Study Workspace — Workspace Context (P1).
 *
 * Provides shared workspace state to every mounted panel so panels
 * discover the active user, current chapter, reader position, and can
 * dispatch layout commands without prop drilling. Additive — does not
 * replace any existing store.
 */
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { getWorkspaceState, type WorkspaceState } from "./workspace-state";
import { initializeSignalWiring } from "@/lib/signal-wiring";
import { installLocalStorageMirror } from "@/lib/persistence/local-mirror";
import { initializeEventObservability } from "@/lib/observability/event-observability";
import { initializeKnowledgeGraphIntegration } from "@/lib/kg-integration";
import type { WorkspaceSnapshot } from "./workspace-persistence";

export interface WorkspaceContextValue {
  userId: string;
  state: WorkspaceState;
  snapshot: WorkspaceSnapshot;
}

const Ctx = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const state = useMemo(() => getWorkspaceState(userId), [userId]);
  useEffect(() => { initializeSignalWiring(); installLocalStorageMirror(); initializeEventObservability(); initializeKnowledgeGraphIntegration(); }, []);
  const snapshot = useSyncExternalStore(
    state.subscribe,
    state.getSnapshot,
    state.getSnapshot,
  );
  const value = useMemo<WorkspaceContextValue>(
    () => ({ userId, state, snapshot }),
    [userId, state, snapshot],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWorkspace must be used inside <WorkspaceProvider>");
  return v;
}
