/**
 * Mind Maps V3 — selection + copilot-open wiring.
 *
 * Owns the "which node is targeted, where should the dock anchor, is it
 * open" state. Kept tiny so the route can stay declarative.
 */
import { useCallback, useEffect, useState } from "react";

export interface SelectionState {
  id: string | null;
  anchor: { x: number; y: number } | null;
  dockOpen: boolean;
}

export function useMindMapSelection(initialId: string | null = null) {
  const [state, setState] = useState<SelectionState>({
    id: initialId,
    anchor: null,
    dockOpen: false,
  });

  const select = useCallback((id: string | null) => {
    setState((s) => ({ ...s, id }));
  }, []);

  const openDock = useCallback(
    (id: string | null, anchor?: { x: number; y: number } | null) => {
      setState({ id, anchor: anchor ?? null, dockOpen: true });
    },
    [],
  );

  const closeDock = useCallback(() => {
    setState((s) => ({ ...s, dockOpen: false, anchor: null }));
  }, []);

  const toggleDock = useCallback(() => {
    setState((s) => ({ ...s, dockOpen: !s.dockOpen }));
  }, []);

  // Escape clears the dock (belt-and-braces; the dock also handles it).
  useEffect(() => {
    if (!state.dockOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDock();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state.dockOpen, closeDock]);

  return { state, select, openDock, closeDock, toggleDock };
}
