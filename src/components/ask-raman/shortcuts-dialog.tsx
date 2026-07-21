import { useEffect, useState } from "react";
import { Keyboard } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ["⌘", "K"], label: "Search across conversations" },
  { keys: ["/"], label: "Focus the composer" },
  { keys: ["Esc"], label: "Close open panel or dialog" },
  { keys: ["⌘", "Enter"], label: "Send your question" },
  { keys: ["↑"], label: "Edit your last question" },
  { keys: ["?"], label: "Open this shortcut sheet" },
];

/**
 * Global shortcut dialog. Opens on `?` press (outside inputs). Also exposes
 * an imperative open control via the returned tuple so it can be triggered
 * from a toolbar/help button.
 */
export function ShortcutsDialog() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const inField = !!t && (
        t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable
      );
      if (inField) return;
      if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        e.preventDefault();
        setOpen((s) => !s);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Keyboard className="size-4 text-brand" aria-hidden /> Keyboard shortcuts
          </DialogTitle>
          <DialogDescription>Move faster through Raman Studio.</DialogDescription>
        </DialogHeader>
        <ul className="mt-2 divide-y divide-border/60" aria-label="Available shortcuts">
          {SHORTCUTS.map((s) => (
            <li key={s.label} className="flex items-center justify-between py-2.5">
              <span className="text-[13px] text-foreground">{s.label}</span>
              <span className="flex items-center gap-1">
                {s.keys.map((k) => (
                  <kbd
                    key={k}
                    className="h-6 min-w-6 px-1.5 inline-flex items-center justify-center rounded-md border border-border/70 bg-muted text-[11px] font-mono text-foreground"
                  >
                    {k}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
