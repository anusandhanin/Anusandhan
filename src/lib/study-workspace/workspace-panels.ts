/**
 * Study Workspace — panel registry.
 *
 * Panels register themselves at bootstrap. The workspace shell never
 * imports concrete panel implementations directly — it looks them up by
 * id so Notes/Flashcards/etc. remain in their own modules and are never
 * duplicated here.
 */

import type { ComponentType } from "react";

export type PanelId =
  | "reader" | "notes" | "raman" | "flashcards" | "mindmaps"
  | "scratchpad" | "calculator" | "formula-sheet" | "resources"
  | "bookmarks" | "highlights" | "outline" | "progress" | "timeline"
  | (string & {});

export type PanelDock = "left" | "center" | "right" | "bottom" | "float" | "hidden";

export type PanelDescriptor = {
  id: PanelId;
  title: string;
  icon?: string;
  defaultDock: PanelDock;
  defaultSize?: number;         // percent of container along its axis
  lazy?: boolean;
  category?: "reading" | "practice" | "notes" | "ai" | "tools" | "meta";
  Component?: ComponentType<Record<string, unknown>>;
};

const registry = new Map<PanelId, PanelDescriptor>();

export function registerPanel(descriptor: PanelDescriptor): void {
  registry.set(descriptor.id, descriptor);
}

export function unregisterPanel(id: PanelId): void {
  registry.delete(id);
}

export function getPanel(id: PanelId): PanelDescriptor | undefined {
  return registry.get(id);
}

export function listPanels(): PanelDescriptor[] {
  return [...registry.values()];
}

// Seed the canonical panels. Concrete Component values are wired in later
// slices — the descriptors alone let the workspace render placeholders,
// route shortcuts, and Command Palette entries.
const seed: PanelDescriptor[] = [
  { id: "reader",        title: "Reader",        defaultDock: "center", defaultSize: 60, category: "reading" },
  { id: "notes",         title: "Notes",         defaultDock: "right",  defaultSize: 25, category: "notes",   lazy: true },
  { id: "raman",         title: "Raman AI",      defaultDock: "right",  defaultSize: 25, category: "ai" },
  { id: "flashcards",    title: "Flashcards",    defaultDock: "float",                    category: "practice", lazy: true },
  { id: "mindmaps",      title: "Mind Maps",     defaultDock: "float",                    category: "notes",    lazy: true },
  { id: "scratchpad",    title: "Scratchpad",    defaultDock: "bottom", defaultSize: 25, category: "tools" },
  { id: "calculator",    title: "Calculator",    defaultDock: "float",                    category: "tools",    lazy: true },
  { id: "formula-sheet", title: "Formula Sheet", defaultDock: "float",                    category: "tools",    lazy: true },
  { id: "resources",     title: "Resources",     defaultDock: "left",   defaultSize: 20, category: "reading" },
  { id: "bookmarks",     title: "Bookmarks",     defaultDock: "hidden",                   category: "meta" },
  { id: "highlights",    title: "Highlights",    defaultDock: "hidden",                   category: "meta" },
  { id: "outline",       title: "Outline",       defaultDock: "left",   defaultSize: 20, category: "reading" },
  { id: "progress",      title: "Progress",      defaultDock: "hidden",                   category: "meta" },
  { id: "timeline",      title: "Timeline",      defaultDock: "hidden",                   category: "meta" },
];
for (const p of seed) if (!registry.has(p.id)) registry.set(p.id, p);
