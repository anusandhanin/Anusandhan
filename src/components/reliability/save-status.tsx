/**
 * SaveStatus — inline chip showing autosave state.
 *
 * Reads a `SaveStatus` and `SaveMeta` (from `useAutosave`) and renders
 * a compact, accessible status chip. Includes a Retry action when the
 * last attempt failed. Screen-reader friendly via `aria-live="polite"`.
 */

import { Check, CloudOff, Loader2, RefreshCw, TriangleAlert, GitMerge } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import type { SaveMeta, SaveStatus } from "@/lib/reliability";

export interface SaveStatusProps {
  status: SaveStatus;
  meta?: SaveMeta;
  onRetry?: () => void;
  className?: string;
}

export function SaveStatusChip({ status, meta, onRetry, className }: SaveStatusProps) {
  const savedLabel =
    meta?.lastSavedAt != null
      ? `Saved ${formatDistanceToNow(meta.lastSavedAt, { addSuffix: true })}`
      : "Saved";

  const config = {
    idle: { icon: Check, tone: "text-muted-foreground", label: "All changes saved" },
    dirty: { icon: Loader2, tone: "text-muted-foreground", label: "Unsaved changes" },
    saving: { icon: Loader2, tone: "text-muted-foreground animate-spin", label: "Saving…" },
    saved: { icon: Check, tone: "text-emerald-600", label: savedLabel },
    error: { icon: TriangleAlert, tone: "text-destructive", label: meta?.errorMessage ?? "Save failed" },
    "offline-queued": { icon: CloudOff, tone: "text-amber-600", label: "Offline — will sync when online" },
    conflict: { icon: GitMerge, tone: "text-amber-600", label: "Conflict detected" },
  }[status];

  const Icon = config.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 text-xs ${config.tone} ${className ?? ""}`}
    >
      <Icon className={`size-3.5 ${status === "saving" ? "animate-spin" : ""}`} aria-hidden />
      <span>{config.label}</span>
      {(status === "error" || status === "conflict") && onRetry ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-6 px-2 text-xs"
          onClick={onRetry}
        >
          <RefreshCw className="size-3 mr-1" aria-hidden />
          Retry
        </Button>
      ) : null}
    </div>
  );
}
