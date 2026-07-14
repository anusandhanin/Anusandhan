/**
 * V7 — Shared themed empty states.
 *
 * A single primitive every workspace uses when there's nothing yet.
 * Text comes from the unified microcopy library so the whole platform
 * greets students with the same encouraging voice.
 */
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { COPY } from "@/lib/microcopy";

export type EmptyKind = keyof typeof COPY.empty;

type Props = {
  kind?: EmptyKind;
  title?: string;
  body?: string;
  cta?: string;
  onAction?: () => void;
  icon?: ReactNode;
  className?: string;
};

export function ThemedEmptyState({
  kind = "generic",
  title,
  body,
  cta,
  onAction,
  icon,
  className,
}: Props) {
  const preset = COPY.empty[kind];
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border/70 bg-card/40 px-6 py-12 text-center motion-fx-fade",
        className,
      )}
      role="status"
    >
      {icon ? (
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
          {icon}
        </div>
      ) : null}
      <div className="space-y-1">
        <h3 className="text-lg font-semibold text-foreground">{title ?? preset.title}</h3>
        <p className="max-w-md text-sm text-muted-foreground">{body ?? preset.body}</p>
      </div>
      {onAction ? (
        <Button size="sm" onClick={onAction}>
          {cta ?? preset.cta}
        </Button>
      ) : null}
    </div>
  );
}
