import { Loader2, RefreshCw, AlertCircle, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  THINKING_MESSAGES,
  LONG_REQUEST_LINES,
  useElapsedSeconds,
  useRotatingMessage,
  friendlyError,
} from "@/lib/ai-microcopy";

export function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 text-muted-foreground" aria-hidden>
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current [animation-delay:-0.3s]" />
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current [animation-delay:-0.15s]" />
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
    </span>
  );
}

/**
 * Rotating status line with optional "long request" reassurance after 8s.
 */
export function AIStreamingIndicator({
  label,
  pool = THINKING_MESSAGES,
  active = true,
  showLongHint = true,
}: {
  label?: string;
  pool?: string[];
  active?: boolean;
  showLongHint?: boolean;
}) {
  const rotating = useRotatingMessage(pool, active && !label);
  const elapsed = useElapsedSeconds(active);
  const hint = showLongHint && elapsed >= 8
    ? LONG_REQUEST_LINES[Math.min(LONG_REQUEST_LINES.length - 1, Math.floor((elapsed - 8) / 6))]
    : null;
  return (
    <div
      className="flex flex-col gap-1 text-sm text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2 animate-in fade-in">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span key={label ?? rotating} className="animate-in fade-in slide-in-from-bottom-1 duration-300">
          {label ?? rotating}
        </span>
      </div>
      {hint ? (
        <p key={hint} className="text-xs text-muted-foreground/80 animate-in fade-in pl-5">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function AIErrorCard({
  code,
  message,
  onRetry,
  onEdit,
}: {
  code?: string;
  message?: string;
  onRetry?: () => void;
  onEdit?: () => void;
}) {
  const fe = friendlyError(code, message);
  const isNetwork = code === "network" || code === "offline";
  const Icon = isNetwork ? WifiOff : AlertCircle;
  return (
    <div
      className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm animate-in fade-in slide-in-from-bottom-2"
      role="alert"
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
      <div className="flex-1 space-y-2">
        <p className="font-medium text-foreground">{fe.title}</p>
        <p className="text-muted-foreground">{fe.body}</p>
        {(onRetry || onEdit) ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {onRetry ? (
              <Button size="sm" variant="default" className="h-8" onClick={onRetry}>
                <RefreshCw className="mr-1.5 h-3 w-3" /> Retry
              </Button>
            ) : null}
            {onEdit ? (
              <Button size="sm" variant="outline" className="h-8" onClick={onEdit}>
                Edit prompt
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
