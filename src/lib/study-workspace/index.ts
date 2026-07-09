/**
 * Study Workspace — public surface.
 *
 * Additive layer that turns the Classroom into a persistent desk around
 * the existing Reader, Notes, Flashcards and Raman panels. Nothing here
 * replaces those modules — the workspace only orchestrates layout,
 * shortcuts, presets and persistence.
 */

export {
  type PanelDock, type PanelId, type PanelDescriptor,
  registerPanel, unregisterPanel, getPanel, listPanels,
} from "./workspace-panels";

export {
  type WorkspaceLayout, type DockZone, type PanelSlot,
  emptyLayout, addPanel, removePanel, movePanel, resizePanel, setCollapsed,
} from "./workspace-layout";

export {
  BUILTIN_PRESETS, getPreset, loadPreset,
  type WorkspacePreset, type WorkspacePresetId,
} from "./workspace-presets";

export {
  type WorkspaceSnapshot,
  loadWorkspaceSnapshot, saveWorkspaceSnapshot,
  clearWorkspaceSnapshot, persistWorkspaceIncremental,
} from "./workspace-persistence";

export { WorkspaceHistory } from "./workspace-history";

export {
  WORKSPACE_COMMANDS, matchShortcut,
  type WorkspaceCommand,
} from "./workspace-shortcuts";

export {
  WorkspaceState, getWorkspaceState, _resetWorkspaceForTests,
} from "./workspace-state";

export {
  WORKSPACE_EVENTS, publishWorkspaceEvent,
  type WorkspaceEventName, type WorkspaceEventInput,
} from "./workspace-events";
