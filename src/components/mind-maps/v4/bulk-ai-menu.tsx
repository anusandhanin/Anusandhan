/**
 * Mind Maps V4 — Bulk AI dialog.
 *
 * Shows the catalog from `bulk-ai.ts`, disables actions that need more
 * nodes than are selected, and calls the injected `runner`. All state
 * lives here; the parent just supplies the selection and runner.
 */

import { useState } from "react";
import * as Icons from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BULK_ACTIONS, type BulkAction, type BulkRunner, type BulkRunResult } from "@/lib/mind-maps/v4/bulk-ai";

interface BulkAiMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nodeIds: string[];
  mapId: string;
  runner: BulkRunner;
  onResult?: (result: BulkRunResult) => void;
}

export function BulkAiMenu({ open, onOpenChange, nodeIds, mapId, runner, onResult }: BulkAiMenuProps) {
  const [running, setRunning] = useState<BulkAction | null>(null);
  const [lastMessage, setLastMessage] = useState<string | null>(null);

  const run = async (action: BulkAction) => {
    setRunning(action);
    setLastMessage(null);
    try {
      const result = await runner({ intent: action.id, nodeIds, mapId });
      setLastMessage(result.message);
      onResult?.(result);
    } catch (err) {
      setLastMessage(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setRunning(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Bulk AI actions</DialogTitle>
          <DialogDescription>
            {nodeIds.length} node{nodeIds.length === 1 ? "" : "s"} selected. Only selected nodes will change.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2">
          {BULK_ACTIONS.map((action) => {
            const IconComp = (Icons as unknown as Record<string, React.FC<{ className?: string }>>)[action.icon] ?? Icons.Sparkles;
            const min = action.min ?? 1;
            const disabled = nodeIds.length < min || running !== null;
            const showHint = action.suggestedMin && nodeIds.length < action.suggestedMin;
            return (
              <button
                key={action.id}
                type="button"
                disabled={disabled}
                onClick={() => run(action)}
                className={`group flex flex-col items-start gap-1 rounded-xl border border-border/60 bg-muted/40 p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  disabled ? "opacity-50" : "hover:border-border hover:bg-muted"
                } ${action.destructive ? "hover:border-destructive/40" : ""}`}
              >
                <div className="flex w-full items-center justify-between">
                  <IconComp className="size-4 text-foreground/70" />
                  {running?.id === action.id && (
                    <Icons.Loader2 className="size-3.5 animate-spin text-foreground/70" />
                  )}
                </div>
                <div className="text-sm font-medium text-foreground">{action.label}</div>
                <div className="text-xs text-muted-foreground">{action.description}</div>
                {showHint && (
                  <div className="text-[11px] text-muted-foreground/70">
                    Best with {action.suggestedMin}+ nodes
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {lastMessage && (
          <div className="rounded-lg bg-muted px-3 py-2 text-sm text-foreground/80" role="status">
            {lastMessage}
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
