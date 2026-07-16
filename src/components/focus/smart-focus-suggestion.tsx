/**
 * SmartFocusSuggestion — a dismissible, non-blocking nudge that Raman /
 * any module can render when a long or demanding session is about to
 * start. Renders nothing when Focus Mode is already active or when the
 * user recently dismissed the suggestion for this module.
 */
import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFocusMode } from "@/components/learning/focus-mode";
import type { FocusModule } from "@/lib/focus-mode/deep-focus-analytics";
import { cn } from "@/lib/utils";

const DISMISS_KEY = (module: FocusModule) => `anusandhan.focus.suggest.dismissed.${module}`;
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000;

/** Heuristic: recommend Focus Mode for long, timed, or demanding tasks. */
export function shouldSuggestFocus(opts: { estimatedMinutes?: number; isExam?: boolean; itemCount?: number }): boolean {
  if (opts.isExam) return true;
  if ((opts.estimatedMinutes ?? 0) >= 25) return true;
  if ((opts.itemCount ?? 0) >= 30) return true;
  return false;
}

interface Props {
  module: FocusModule;
  message: string;
  className?: string;
}

export function SmartFocusSuggestion({ module, message, className }: Props) {
  const { active, enter } = useFocusMode();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(DISMISS_KEY(module));
      if (!raw) { setDismissed(false); return; }
      const at = Number(raw);
      setDismissed(!(Number.isFinite(at) && Date.now() - at > DISMISS_TTL_MS));
    } catch { setDismissed(false); }
  }, [module]);

  if (active || dismissed) return null;

  const dismiss = () => {
    try { window.localStorage.setItem(DISMISS_KEY(module), String(Date.now())); } catch { /* ignore */ }
    setDismissed(true);
  };

  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-3 rounded-xl border bg-card/80 backdrop-blur px-3 py-2 text-sm shadow-sm",
        className,
      )}
    >
      <Sparkles className="h-4 w-4 text-primary shrink-0" aria-hidden />
      <span className="flex-1 text-muted-foreground">{message}</span>
      <Button size="sm" variant="default" onClick={() => { void enter(); dismiss(); }}>
        Enter Focus
      </Button>
      <button
        type="button" aria-label="Dismiss suggestion" onClick={dismiss}
        className="p-1 rounded-md text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
