/**
 * NextActionCard — the one thing Raman thinks you should do next.
 */
import { ArrowRight } from "lucide-react";
import type { NextAction } from "@/lib/session/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  action: NextAction;
  onTake?: (a: NextAction) => void;
  className?: string;
}

export function NextActionCard({ action, onTake, className }: Props) {
  return (
    <div className={cn("rounded-2xl border bg-primary/5 p-5 flex items-center gap-4", className)}>
      <div className="flex-1 min-w-0">
        <div className="text-xs uppercase tracking-wide text-primary">Recommended next</div>
        <div className="mt-1 text-base font-semibold">{action.label}</div>
        <div className="text-sm text-muted-foreground mt-0.5">{action.reason} · ~{action.estMinutes} min</div>
      </div>
      <Button onClick={() => onTake?.(action)} className="shrink-0">
        Start <ArrowRight className="h-4 w-4 ml-1" />
      </Button>
    </div>
  );
}
