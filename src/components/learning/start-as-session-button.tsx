/**
 * Universal opt-in CTA. Wraps a set of LearningItems into a SessionShell.
 * Drop-in for any existing tool that already has questions/items.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SessionShell } from "@/components/session/session-shell";
import type { LearningItem } from "@/lib/session/learning-item";
import type { SessionGoal } from "@/lib/session/types";
import { Sparkles } from "lucide-react";

interface Props {
  items: LearningItem[];
  scope: { kind: "chapter" | "topic" | "concept" | "pdf" | "mock"; label: string };
  defaultGoal?: SessionGoal;
  label?: string;
  variant?: "default" | "outline" | "ghost" | "secondary";
}

export function StartAsSessionButton({ items, scope, defaultGoal, label = "Start as Learning Session", variant = "outline" }: Props) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  return (
    <>
      <Button variant={variant} size="sm" onClick={() => setOpen(true)}>
        <Sparkles className="h-4 w-4 mr-1" aria-hidden /> {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Learning Session — {scope.label}</DialogTitle>
          </DialogHeader>
          <SessionShell
            scope={scope}
            defaultGoal={defaultGoal}
            totalQuestions={items.length}
            renderLearn={(ctrl) => (
              <div className="rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
                {ctrl.state?.answers.length ?? 0} / {items.length} answered ·
                integrate your existing question runner here by calling
                <code className="mx-1 rounded bg-background px-1 py-0.5 text-xs">ctrl.recordAnswer(...)</code>
                per response and <code className="rounded bg-background px-1 py-0.5 text-xs">ctrl.complete()</code> at the end.
              </div>
            )}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
