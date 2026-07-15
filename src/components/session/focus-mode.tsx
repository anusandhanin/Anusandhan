/**
 * FocusMode — chromeless container for Learning Sessions.
 * Only Question / Progress / Timer / Hints / Ask Raman / Exit.
 */
import { useEffect } from "react";
import { X, Lightbulb, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  title: string;
  progressPct: number;
  timerLabel?: string;
  onExit: () => void;
  onHint?: () => void;
  onAskRaman?: () => void;
  children: React.ReactNode;
  className?: string;
}

export function FocusMode({
  title, progressPct, timerLabel, onExit, onHint, onAskRaman, children, className,
}: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onExit();
      else if (e.key === "?" && onHint) onHint();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onExit, onHint]);

  return (
    <div className={cn("fixed inset-0 z-50 bg-background flex flex-col animate-fade-in", className)} role="dialog" aria-modal="true" aria-label={title}>
      <header className="border-b bg-card/60 backdrop-blur px-4 py-3 flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="text-xs text-muted-foreground">Focus Mode</div>
          <div className="text-sm font-medium truncate">{title}</div>
        </div>
        {timerLabel && <div className="text-xs tabular-nums text-muted-foreground">{timerLabel}</div>}
        <Button variant="ghost" size="icon" onClick={onExit} aria-label="Exit focus mode">
          <X className="h-4 w-4" />
        </Button>
      </header>
      <div
        className="h-1 bg-muted"
        role="progressbar"
        aria-valuenow={Math.round(progressPct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none" style={{ width: `${progressPct}%` }} />
      </div>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl w-full px-4 py-6">{children}</div>
      </main>
      <footer className="border-t bg-card/60 backdrop-blur px-4 py-2 flex items-center justify-end gap-2">
        {onHint && (
          <Button variant="ghost" size="sm" onClick={onHint} aria-label="Show a hint (?)">
            <Lightbulb className="h-4 w-4 mr-1" /> Hint
          </Button>
        )}
        {onAskRaman && (
          <Button variant="ghost" size="sm" onClick={onAskRaman} aria-label="Ask Raman">
            <MessageCircle className="h-4 w-4 mr-1" /> Ask Raman
          </Button>
        )}
      </footer>
    </div>
  );
}
