/**
 * Focus Shortcuts — profile-driven keyboard registry. Modules
 * register named actions; the engine binds/unbinds them as Focus
 * Mode enters and exits and as the active profile changes.
 *
 * The primitive `useFocusMode` still owns F / Esc globally. This
 * layer only adds *additional* shortcuts specific to a profile,
 * without interfering with browser typing (inputs, textareas,
 * contentEditable are always ignored).
 */

export interface FocusShortcut {
  /** Canonical key or key combo, e.g. "?", "Space", "Ctrl+K", "ArrowRight". */
  combo: string;
  action: () => void;
  description: string;
  /** Optional profile scope. Omit to register globally. */
  scope?: string;
}

const registry = new Map<string, FocusShortcut>();

function normalize(combo: string): string {
  return combo
    .split("+").map((p) => p.trim())
    .map((p) => p.length === 1 ? p.toLowerCase() : p)
    .join("+");
}

function matches(e: KeyboardEvent, combo: string): boolean {
  const parts = combo.split("+");
  const key = parts.pop()!;
  const needCtrl  = parts.includes("Ctrl");
  const needShift = parts.includes("Shift");
  const needAlt   = parts.includes("Alt");
  const needMeta  = parts.includes("Meta");
  const evKey = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  return evKey === key &&
    e.ctrlKey === needCtrl && e.shiftKey === needShift &&
    e.altKey === needAlt && e.metaKey === needMeta;
}

export const focusShortcuts = {
  register(sc: FocusShortcut): () => void {
    const key = `${sc.scope ?? "global"}::${normalize(sc.combo)}`;
    registry.set(key, { ...sc, combo: normalize(sc.combo) });
    return () => registry.delete(key);
  },

  list(scope?: string): FocusShortcut[] {
    const out: FocusShortcut[] = [];
    for (const [k, v] of registry) {
      if (!scope || k.startsWith(`${scope}::`) || k.startsWith("global::")) out.push(v);
    }
    return out;
  },

  handleEvent(e: KeyboardEvent, activeScope?: string): boolean {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return false;
    for (const [k, sc] of registry) {
      if (activeScope && !(k.startsWith(`${activeScope}::`) || k.startsWith("global::"))) continue;
      if (matches(e, sc.combo)) { sc.action(); return true; }
    }
    return false;
  },
};

/* ---------------------------- Default shortcuts ---------------------------- */

focusShortcuts.register({
  combo: "?", scope: "global", description: "Show keyboard shortcuts",
  action: () => {
    if (typeof window === "undefined") return;
    try { window.dispatchEvent(new CustomEvent("anusandhan:focus:show-shortcuts")); } catch { /* ignore */ }
  },
});
