/**
 * V8 — Unified error surface.
 *
 * Every catch block in the platform renders `<ErrorState>` so students
 * see the same tone, iconography and retry affordance regardless of
 * which system failed. Composes `ThemedEmptyState` styling with an
 * explicit error taxonomy.
 *
 * Kinds:
 *   offline    — no network / navigator.onLine === false
 *   api        — generic server/HTTP failure
 *   permission — 403 / RLS / role missing
 *   ai         — AI provider timeout or rate limit
 *   empty      — request succeeded but returned nothing
 *   expired    — auth session expired
 *   generic    — unknown failure
 */
import type { ReactNode } from "react";
import {
  WifiOff, ServerCrash, ShieldAlert, Sparkles, Inbox, TimerOff, AlertTriangle, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ErrorKind = "offline" | "api" | "permission" | "ai" | "empty" | "expired" | "generic";

type Preset = { icon: typeof WifiOff; title: string; body: string; retryLabel: string };

const PRESETS: Record<ErrorKind, Preset> = {
  offline:    { icon: WifiOff,       title: "You're offline",              body: "Check your connection and try again — your progress is safe.", retryLabel: "Retry" },
  api:        { icon: ServerCrash,   title: "We couldn't reach the server", body: "Something interrupted the request. It usually helps to try again.", retryLabel: "Try again" },
  permission: { icon: ShieldAlert,   title: "You don't have access here",  body: "Ask an admin to grant permission, or return to a section you own.", retryLabel: "Go back" },
  ai:         { icon: Sparkles,      title: "Raman is catching a breath",  body: "The AI service didn't respond in time. Please retry in a moment.", retryLabel: "Ask again" },
  empty:      { icon: Inbox,         title: "Nothing to show yet",         body: "There's no data here right now.", retryLabel: "Refresh" },
  expired:    { icon: TimerOff,      title: "Your session expired",        body: "Sign in again to pick up where you left off.", retryLabel: "Sign in" },
  generic:    { icon: AlertTriangle, title: "Something went wrong",        body: "An unexpected error occurred. Please try again.", retryLabel: "Retry" },
};

export type ErrorStateProps = {
  kind?: ErrorKind;
  title?: string;
  body?: string;
  onRetry?: () => void;
  retryLabel?: string;
  extra?: ReactNode;
  className?: string;
  compact?: boolean;
};

export function ErrorState({
  kind = "generic",
  title,
  body,
  onRetry,
  retryLabel,
  extra,
  className,
  compact,
}: ErrorStateProps) {
  const preset = PRESETS[kind];
  const Icon = preset.icon;
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/70 bg-card/40 text-center motion-fx-fade",
        compact ? "px-4 py-6" : "px-6 py-10",
        className,
      )}
    >
      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
        <Icon className="h-6 w-6" aria-hidden />
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-semibold text-foreground">{title ?? preset.title}</h3>
        <p className="max-w-md text-sm text-muted-foreground">{body ?? preset.body}</p>
      </div>
      {onRetry ? (
        <Button size="sm" variant="outline" onClick={onRetry}>
          <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
          {retryLabel ?? preset.retryLabel}
        </Button>
      ) : null}
      {extra}
    </div>
  );
}

/**
 * Map an unknown thrown value to an ErrorKind. Consumers can call this
 * inside a catch block to render the right surface with no branching.
 */
export function classifyError(err: unknown): ErrorKind {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
  const msg = err instanceof Error ? err.message : String(err ?? "");
  const lower = msg.toLowerCase();
  if (lower.includes("unauthor") || lower.includes("session") || lower.includes("expired")) return "expired";
  if (lower.includes("forbidden") || lower.includes("permission") || lower.includes("403")) return "permission";
  if (lower.includes("ai") || lower.includes("openai") || lower.includes("timeout") || lower.includes("rate limit")) return "ai";
  if (lower.includes("network") || lower.includes("fetch")) return "api";
  return "generic";
}
