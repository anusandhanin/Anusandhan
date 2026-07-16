/**
 * FocusShortcutsHelp — an overlay listing the currently registered
 * keyboard shortcuts. Opens on `?` (also emitted by the default
 * global shortcut) and closes on Esc or overlay click.
 */
import { useEffect, useState } from "react";
import { focusShortcuts, type FocusShortcut } from "@/lib/focus-mode/focus-shortcuts";

export function FocusShortcutsHelp({ scope }: { scope?: string }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<FocusShortcut[]>([]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const show = () => { setItems(focusShortcuts.list(scope)); setOpen(true); };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) setOpen(false);
    };
    window.addEventListener("anusandhan:focus:show-shortcuts", show);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("anusandhan:focus:show-shortcuts", show);
      window.removeEventListener("keydown", key);
    };
  }, [scope, open]);

  if (!open) return null;
  return (
    <div
      role="dialog" aria-label="Keyboard shortcuts"
      className="fixed inset-0 z-50 grid place-items-center bg-background/70 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border bg-card p-4 shadow-xl"
      >
        <h2 className="text-sm font-semibold mb-3">Keyboard Shortcuts</h2>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">No shortcuts registered for this profile.</p>
        ) : (
          <dl className="space-y-1">
            {items.map((s) => (
              <div key={`${s.scope}-${s.combo}`} className="flex items-center gap-3">
                <dt><kbd className="rounded border bg-muted px-1.5 py-0.5 text-xs">{s.combo}</kbd></dt>
                <dd className="text-sm text-muted-foreground">{s.description}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}
