/**
 * Polish pass — premium error card.
 *
 * Layered on top of `ErrorState` in `state.tsx` for surfaces that need
 * offline awareness, a secondary action, or a longer explanation.
 * Never shows raw error messages to the student — the `technical`
 * prop is rendered inside a collapsible <details> so it's available
 * for support without polluting the primary UI.
 */

import { AlertTriangle, RefreshCcw, WifiOff } from "lucide-react";
import type { ReactNode } from "react";

import { useOnlineStatus } from "@/hooks/use-online-status";
import { Button } from "@/components/ui/button";

type Props = {
  title?: string;
  description?: string;
  onRetry?: () => void;
  secondaryAction?: ReactNode;
  /** Raw error / stack — hidden behind a disclosure. */
  technical?: string;
  className?: string;
};

export function PremiumErrorCard({
  title,
  description,
  onRetry,
  secondaryAction,
  technical,
  className = "",
}: Props) {
  const online = useOnlineStatus();
  const resolvedTitle =
    title ?? (online ? "Something went wrong" : "You appear to be offline");
  const resolvedDescription =
    description ??
    (online
      ? "We couldn't load this section. Try again in a moment."
      : "Reconnect to the internet and we'll pick up right where you left off.");
  const Icon = online ? AlertTriangle : WifiOff;

  return (
    <div
      role="alert"
      className={`rounded-2xl border border-border bg-card p-6 flex flex-col items-center text-center gap-3 ${className}`}
    >
      <div
        aria-hidden
        className="size-12 rounded-2xl bg-destructive/10 grid place-items-center text-destructive"
      >
        <Icon className="size-5" />
      </div>
      <div className="space-y-1 max-w-md">
        <div className="text-sm font-heading font-bold">{resolvedTitle}</div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {resolvedDescription}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        {onRetry && (
          <Button
            type="button"
            onClick={onRetry}
            className="h-11 min-w-11 gap-1.5 rounded-full"
          >
            <RefreshCcw className="size-3.5" aria-hidden /> Try again
          </Button>
        )}
        {secondaryAction}
      </div>
      {technical && (
        <details className="w-full max-w-md text-left mt-2">
          <summary className="text-[11px] uppercase tracking-wide text-muted-foreground cursor-pointer">
            Technical details
          </summary>
          <pre className="mt-2 text-[11px] text-muted-foreground bg-muted/60 rounded-xl p-3 overflow-x-auto whitespace-pre-wrap break-words">
            {technical}
          </pre>
        </details>
      )}
    </div>
  );
}
