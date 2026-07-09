/**
 * Study Workspace — layout model.
 *
 * A layout is a serializable snapshot of dock zones + sizes + collapsed
 * flags. The React shell renders from it; the persistence layer stores it;
 * presets clone it. No React here — pure data.
 */

import type { PanelDock, PanelId } from "./workspace-panels";

export type PanelSlot = {
  id: PanelId;
  size: number;             // percent within its dock
  collapsed?: boolean;
  pinned?: boolean;
  floatRect?: { x: number; y: number; w: number; h: number };
};

export type DockZone = {
  dock: PanelDock;
  size: number;             // percent within workspace along its axis
  panels: PanelSlot[];
  activePanelId?: PanelId;
};

export type WorkspaceLayout = {
  version: "1.0.0";
  preset: string;           // preset id, "custom" for user-modified
  zones: Record<PanelDock, DockZone>;
  updated_at: string;
};

export function emptyLayout(preset: string = "reading"): WorkspaceLayout {
  const mk = (dock: PanelDock, size: number): DockZone => ({ dock, size, panels: [] });
  return {
    version: "1.0.0",
    preset,
    zones: {
      left:   mk("left", 20),
      center: mk("center", 55),
      right:  mk("right", 25),
      bottom: mk("bottom", 0),
      float:  mk("float", 0),
      hidden: mk("hidden", 0),
    },
    updated_at: new Date().toISOString(),
  };
}

export function addPanel(layout: WorkspaceLayout, id: PanelId, dock: PanelDock, size = 25): WorkspaceLayout {
  const next = structuredClone(layout);
  const zone = next.zones[dock];
  if (!zone.panels.some((p) => p.id === id)) {
    zone.panels.push({ id, size });
    zone.activePanelId = id;
  }
  next.updated_at = new Date().toISOString();
  return next;
}

export function removePanel(layout: WorkspaceLayout, id: PanelId): WorkspaceLayout {
  const next = structuredClone(layout);
  for (const zone of Object.values(next.zones)) {
    zone.panels = zone.panels.filter((p) => p.id !== id);
    if (zone.activePanelId === id) zone.activePanelId = zone.panels[0]?.id;
  }
  next.updated_at = new Date().toISOString();
  return next;
}

export function movePanel(layout: WorkspaceLayout, id: PanelId, dock: PanelDock): WorkspaceLayout {
  const removed = removePanel(layout, id);
  return addPanel(removed, id, dock);
}

export function resizePanel(layout: WorkspaceLayout, id: PanelId, size: number): WorkspaceLayout {
  const next = structuredClone(layout);
  for (const zone of Object.values(next.zones)) {
    const slot = zone.panels.find((p) => p.id === id);
    if (slot) slot.size = Math.max(5, Math.min(95, size));
  }
  next.updated_at = new Date().toISOString();
  return next;
}

export function setCollapsed(layout: WorkspaceLayout, id: PanelId, collapsed: boolean): WorkspaceLayout {
  const next = structuredClone(layout);
  for (const zone of Object.values(next.zones)) {
    const slot = zone.panels.find((p) => p.id === id);
    if (slot) slot.collapsed = collapsed;
  }
  next.updated_at = new Date().toISOString();
  return next;
}
