/**
 * RecoveryDialog — user-facing escape hatch when a generation fails.
 *
 * Presents four actions: Retry, Regenerate (with fresh randomness),
 * Edit prompt, Report issue. Wire any AI-generation call site by
 * catching the error and rendering this dialog with a `RecoveryContext`.
 */

import { useState } from "react";
import { AlertOctagon, RefreshCw, Sparkles, Pencil, MessageSquareWarning } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { RecoveryContext } from "@/lib/reliability";

export interface RecoveryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  context: RecoveryContext;
  onRetry?: () => void;
  onRegenerate?: () => void;
  onEditPrompt?: (nextPrompt: string) => void;
  onReport?: (details: string) => void;
}

export function RecoveryDialog({
  open,
  onOpenChange,
  context,
  onRetry,
  onRegenerate,
  onEditPrompt,
  onReport,
}: RecoveryDialogProps) {
  const [mode, setMode] = useState<"idle" | "edit" | "report">("idle");
  const [draft, setDraft] = useState(context.prompt ?? "");
  const [report, setReport] = useState("");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertOctagon className="size-4 text-destructive" aria-hidden />
            Something interrupted this generation
          </DialogTitle>
          <DialogDescription>
            {context.message}{" "}
            {context.code ? <span className="font-mono text-xs">({context.code})</span> : null}
          </DialogDescription>
        </DialogHeader>

        {mode === "edit" ? (
          <div className="space-y-2">
            <label htmlFor="recovery-prompt" className="text-xs font-medium text-muted-foreground">
              Edit your prompt and try again
            </label>
            <Textarea
              id="recovery-prompt"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={4}
            />
          </div>
        ) : mode === "report" ? (
          <div className="space-y-2">
            <label htmlFor="recovery-report" className="text-xs font-medium text-muted-foreground">
              Tell us what happened (optional)
            </label>
            <Textarea
              id="recovery-report"
              value={report}
              onChange={(e) => setReport(e.target.value)}
              rows={4}
              placeholder="What were you doing when it broke?"
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 pt-1">
            {onRetry ? (
              <Button variant="outline" className="justify-start" onClick={() => { onRetry(); onOpenChange(false); }}>
                <RefreshCw className="size-4 mr-2" aria-hidden /> Retry
              </Button>
            ) : null}
            {onRegenerate ? (
              <Button variant="outline" className="justify-start" onClick={() => { onRegenerate(); onOpenChange(false); }}>
                <Sparkles className="size-4 mr-2" aria-hidden /> Regenerate
              </Button>
            ) : null}
            {onEditPrompt ? (
              <Button variant="outline" className="justify-start" onClick={() => setMode("edit")}>
                <Pencil className="size-4 mr-2" aria-hidden /> Edit prompt
              </Button>
            ) : null}
            {onReport ? (
              <Button variant="outline" className="justify-start" onClick={() => setMode("report")}>
                <MessageSquareWarning className="size-4 mr-2" aria-hidden /> Report issue
              </Button>
            ) : null}
          </div>
        )}

        <DialogFooter>
          {mode === "edit" ? (
            <Button onClick={() => { onEditPrompt?.(draft); onOpenChange(false); }}>
              Retry with edits
            </Button>
          ) : mode === "report" ? (
            <Button onClick={() => { onReport?.(report); onOpenChange(false); }}>
              Send report
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Close</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
