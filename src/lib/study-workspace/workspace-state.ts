/**
 * Study Workspace — reactive state store.
 *
 * Tiny subscribe/getSnapshot store (no new deps) that owns the active
 * layout + history + snapshot persistence. React components consume via
 * `useSyncExternalStore` in the shell (added in a UI slice); everything
 * here is UI-agnostic and typechecks in isolation.
 */

import {
  addPanel, emptyLayout, movePanel, removePanel, resizePanel, setCollapsed,
  type WorkspaceLayout,
} from "./workspace-layout";
import type { PanelDock, PanelId } from "./workspace-panels";
import { loadPreset, type WorkspacePresetId } from "./workspace-presets";
import { WorkspaceHistory } from "./workspace-history";
import {
  loadWorkspaceSnapshot, persistWorkspaceIncremental,
  type WorkspaceSnapshot,
} from "./workspace-persistence";
import { publishWorkspaceEvent, WORKSPACE_EVENTS } from "./workspace-events";

type Listener = () => void;

export class WorkspaceState {
  private snapshot: WorkspaceSnapshot;
  private history = new WorkspaceHistory();
  private listeners = new Set<Listener>();

  constructor(private userId: string) {
    const persisted = loadWorkspaceSnapshot(userId);
    this.snapshot = persisted ?? {
      layout: loadPreset("reading"),
      last_chapter_id: null,
      reader_position: null,
      custom_presets: {},
      updated_at: new Date().toISOString(),
    };
    publishWorkspaceEvent({ user_id: userId, name: WORKSPACE_EVENTS.Opened,
      payload: { preset: this.snapshot.layout.preset } });
  }

  subscribe = (fn: Listener): (() => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  getSnapshot = (): WorkspaceSnapshot => this.snapshot;

  private commit(next: WorkspaceLayout, record = true): void {
    if (record) this.history.push(this.snapshot.layout);
    this.snapshot = { ...this.snapshot, layout: next, updated_at: new Date().toISOString() };
    persistWorkspaceIncremental(this.userId, this.snapshot);
    for (const l of this.listeners) l();
  }

  openPanel(panel: PanelId, dock: PanelDock = "right", size = 25): void {
    this.commit(addPanel(this.snapshot.layout, panel, dock, size));
    publishWorkspaceEvent({ user_id: this.userId, name: WORKSPACE_EVENTS.PanelOpened, payload: { panel, dock } });
  }

  closePanel(panel: PanelId): void {
    this.commit(removePanel(this.snapshot.layout, panel));
    publishWorkspaceEvent({ user_id: this.userId, name: WORKSPACE_EVENTS.PanelClosed, payload: { panel } });
  }

  movePanel(panel: PanelId, dock: PanelDock): void {
    this.commit(movePanel(this.snapshot.layout, panel, dock));
    publishWorkspaceEvent({ user_id: this.userId, name: WORKSPACE_EVENTS.PanelMoved, payload: { panel, dock } });
  }

  resizePanel(panel: PanelId, size: number): void {
    this.commit(resizePanel(this.snapshot.layout, panel, size), false);
    publishWorkspaceEvent({ user_id: this.userId, name: WORKSPACE_EVENTS.PanelResized, payload: { panel, size } });
  }

  collapsePanel(panel: PanelId, collapsed: boolean): void {
    this.commit(setCollapsed(this.snapshot.layout, panel, collapsed));
  }

  loadPreset(preset: WorkspacePresetId): void {
    const layout = this.snapshot.custom_presets[preset] ?? loadPreset(preset);
    this.commit(layout);
    publishWorkspaceEvent({ user_id: this.userId, name: WORKSPACE_EVENTS.PresetLoaded, payload: { preset } });
  }

  savePreset(id: string): void {
    this.snapshot = {
      ...this.snapshot,
      custom_presets: { ...this.snapshot.custom_presets, [id]: this.snapshot.layout },
    };
    persistWorkspaceIncremental(this.userId, this.snapshot);
    publishWorkspaceEvent({ user_id: this.userId, name: WORKSPACE_EVENTS.PresetSaved, payload: { preset: id } });
    for (const l of this.listeners) l();
  }

  updateReaderPosition(note_id: string, paragraph_index: number, chapter_id?: string): void {
    this.snapshot = {
      ...this.snapshot,
      reader_position: { note_id, paragraph_index },
      last_chapter_id: chapter_id ?? this.snapshot.last_chapter_id,
    };
    persistWorkspaceIncremental(this.userId, this.snapshot);
  }

  undo(): void {
    const prev = this.history.undo(this.snapshot.layout);
    if (prev) this.commit(prev, false);
  }
  redo(): void {
    const next = this.history.redo(this.snapshot.layout);
    if (next) this.commit(next, false);
  }
  canUndo(): boolean { return this.history.canUndo(); }
  canRedo(): boolean { return this.history.canRedo(); }

  close(): void {
    publishWorkspaceEvent({ user_id: this.userId, name: WORKSPACE_EVENTS.Closed });
  }
}

// Per-user singleton so multiple components share one desk without prop drilling.
const instances = new Map<string, WorkspaceState>();
export function getWorkspaceState(userId: string): WorkspaceState {
  let s = instances.get(userId);
  if (!s) { s = new WorkspaceState(userId); instances.set(userId, s); }
  return s;
}
export function _resetWorkspaceForTests(): void {
  instances.clear();
  if (typeof window !== "undefined") {
    try {
      for (const k of Object.keys(window.localStorage)) {
        if (k.startsWith("anusandhan.workspace.")) window.localStorage.removeItem(k);
      }
    } catch { /* ignore */ }
  }
}

// Backwards compatibility: some callers may want the empty layout.
export { emptyLayout };
