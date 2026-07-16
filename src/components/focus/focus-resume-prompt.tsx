/**
 * FocusResumePrompt — non-blocking card that surfaces a previously
 * interrupted Focus session on mount. The engine writes snapshots
 * to `focusResume`; consumers render this component and call the
 * provided handlers to accept or discard.
 */
import { useEffect, useState } from "react";
import { PlayCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { focusResume, type FocusResumeSnapshot } from "@/lib/focus-mode/focus-resume";
import { cn } from "@/lib/utils";

interface Props {
  onResume: (snap: FocusResumeSnapshot) => void;
  onDismiss?: (snap: FocusResumeSnapshot) => void;
  className?: string;
}

export function FocusResumePrompt({ onResume, onDismiss, className }: Props) {
  const [snap, setSnap] = useState<FocusResumeSnapshot | null>(null);
  useEffect(() => { setSnap(focusResume.peek()); }, []);
  if (!snap) return null;

  const accept  = () => { const s = focusResume.take()!; setSnap(null); onResume(s); };
  const dismiss = () => { const s = focusResume.take()!; setSnap(null); onDismiss?.(s); };

  return (
    <div role="status" className={cn(
      "rounded-xl border bg-card/80 backdrop-blur px-3 py-2 text-sm shadow-sm flex items-center gap-3",
      className,
    )}>
      <PlayCircle className="h-4 w-4 text-primary shrink-0" aria-hidden />
      <span className="flex-1 text-muted-foreground truncate">
        Resume your previous {snap.module} focus session?
      </span>
      <Button size="sm" onClick={accept}>Resume</Button>
      <button
        type="button" onClick={dismiss} aria-label="Discard previous session"
        className="p-1 rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
