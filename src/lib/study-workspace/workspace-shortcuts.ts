/**
 * Study Workspace — keyboard shortcuts + command palette entries.
 *
 * Declarative registry. The React shell binds these to `window` and to a
 * <CommandDialog/> in the next slice; the registry here is pure data so
 * it can be tested and extended by other slices.
 */

import type { PanelId } from "./workspace-panels";
import type { WorkspacePresetId } from "./workspace-presets";

export type WorkspaceCommand =
  | { kind: "toggle-panel"; panel: PanelId; keys: string[]; label: string }
  | { kind: "focus-panel"; panel: PanelId; keys: string[]; label: string }
  | { kind: "load-preset"; preset: WorkspacePresetId; keys?: string[]; label: string }
  | { kind: "open-palette"; keys: string[]; label: string }
  | { kind: "search"; keys: string[]; label: string }
  | { kind: "action"; id: string; keys?: string[]; label: string };

export const WORKSPACE_COMMANDS: WorkspaceCommand[] = [
  { kind: "open-palette", keys: ["mod+k"],           label: "Command palette" },
  { kind: "search",       keys: ["mod+/"],           label: "Search" },
  { kind: "toggle-panel", panel: "raman",       keys: ["mod+shift+a"], label: "Toggle Raman AI" },
  { kind: "toggle-panel", panel: "notes",       keys: ["mod+shift+n"], label: "Toggle Notes" },
  { kind: "toggle-panel", panel: "flashcards",  keys: ["mod+shift+f"], label: "Toggle Flashcards" },
  { kind: "toggle-panel", panel: "scratchpad",  keys: ["mod+shift+s"], label: "Toggle Scratchpad" },
  { kind: "toggle-panel", panel: "outline",     keys: ["mod+shift+o"], label: "Toggle Outline" },
  { kind: "focus-panel",  panel: "reader",      keys: ["mod+1"],       label: "Focus Reader" },
  { kind: "focus-panel",  panel: "notes",       keys: ["mod+2"],       label: "Focus Notes" },
  { kind: "focus-panel",  panel: "raman",       keys: ["mod+3"],       label: "Focus Raman" },
  { kind: "load-preset",  preset: "reading",    keys: ["mod+alt+1"],   label: "Preset: Reading" },
  { kind: "load-preset",  preset: "revision",   keys: ["mod+alt+2"],   label: "Preset: Revision" },
  { kind: "load-preset",  preset: "practice",   keys: ["mod+alt+3"],   label: "Preset: Practice" },
  { kind: "load-preset",  preset: "ai-tutor",   keys: ["mod+alt+4"],   label: "Preset: AI Tutor" },
  { kind: "load-preset",  preset: "focus",      keys: ["mod+alt+0"],   label: "Preset: Focus" },
  { kind: "action",       id: "ask-raman",       keys: ["mod+j"],       label: "Ask Raman" },
  { kind: "action",       id: "generate-quiz",                          label: "Generate quiz" },
  { kind: "action",       id: "generate-flashcards",                    label: "Generate flashcards" },
];

function normalize(combo: string): string {
  return combo
    .toLowerCase()
    .replace("mod", navigator?.platform?.toLowerCase().includes("mac") ? "meta" : "ctrl")
    .split("+")
    .map((s) => s.trim())
    .sort()
    .join("+");
}

export function matchShortcut(e: KeyboardEvent, combo: string): boolean {
  const parts = new Set<string>();
  if (e.metaKey) parts.add("meta");
  if (e.ctrlKey) parts.add("ctrl");
  if (e.shiftKey) parts.add("shift");
  if (e.altKey) parts.add("alt");
  parts.add(e.key.toLowerCase());
  const pressed = [...parts].sort().join("+");
  return pressed === normalize(combo);
}
