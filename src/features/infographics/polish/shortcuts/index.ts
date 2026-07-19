/**
 * Keyboard shortcut registry. Single source of truth so the Help
 * dialog documents whatever the editor actually binds.
 */

export type ShortcutScope = "global" | "editor" | "wizard" | "library";

export interface Shortcut {
  id: string;
  scope: ShortcutScope;
  keys: string; // e.g. "mod+z", "mod+shift+z"
  label: string;
  description: string;
}

export const SHORTCUTS: readonly Shortcut[] = [
  { id: "undo", scope: "editor", keys: "mod+z", label: "Undo", description: "Undo the last change." },
  { id: "redo", scope: "editor", keys: "mod+shift+z", label: "Redo", description: "Redo the last undone change." },
  { id: "duplicate", scope: "editor", keys: "mod+d", label: "Duplicate", description: "Duplicate the selected block." },
  { id: "delete", scope: "editor", keys: "backspace", label: "Delete", description: "Delete the selected block." },
  { id: "zoom-in", scope: "editor", keys: "mod+=", label: "Zoom in", description: "Increase canvas zoom." },
  { id: "zoom-out", scope: "editor", keys: "mod+-", label: "Zoom out", description: "Decrease canvas zoom." },
  { id: "fit-page", scope: "editor", keys: "mod+0", label: "Fit page", description: "Fit the entire canvas on screen." },
  { id: "save", scope: "global", keys: "mod+s", label: "Save", description: "Force an immediate save." },
  { id: "search", scope: "global", keys: "mod+k", label: "Search", description: "Open the command palette." },
  { id: "beautify", scope: "editor", keys: "mod+shift+b", label: "Beautify", description: "Ask Raman to beautify the selection." },
  { id: "toggle-left", scope: "editor", keys: "mod+shift+l", label: "Toggle left panel", description: "Show/hide layers panel." },
  { id: "toggle-right", scope: "editor", keys: "mod+shift+r", label: "Toggle right panel", description: "Show/hide inspector." },
  { id: "presentation", scope: "editor", keys: "mod+shift+p", label: "Presentation mode", description: "Enter distraction-free presentation." },
] as const;

export function shortcutsByScope(scope: ShortcutScope): Shortcut[] {
  return SHORTCUTS.filter((s) => s.scope === scope);
}

export function formatKeys(keys: string): string {
  const isMac = typeof navigator !== "undefined" && /mac/i.test(navigator.platform);
  return keys
    .split("+")
    .map((k) => {
      if (k === "mod") return isMac ? "⌘" : "Ctrl";
      if (k === "shift") return isMac ? "⇧" : "Shift";
      if (k === "backspace") return "⌫";
      return k.length === 1 ? k.toUpperCase() : k;
    })
    .join(isMac ? "" : "+");
}
