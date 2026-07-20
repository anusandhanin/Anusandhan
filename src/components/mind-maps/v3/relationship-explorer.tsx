/**
 * Mind Maps V3 — Relationship Explorer.
 *
 * Compact dialog that opens when a cross-link is clicked. Uses the
 * deterministic edge-explain helper for the immediate reason; the
 * "Ask Raman" button is opt-in and only triggers an AI call for that
 * single edge — never the whole map.
 */
import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Sparkles, ArrowRight } from "lucide-react";
import { explainEdge } from "@/lib/mind-maps/v3/edge-explain";
import type { CrossLink } from "@/lib/mind-maps/v3/types";

export interface RelationshipExplorerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  link: CrossLink | null;
  fromTitle: string;
  toTitle: string;
  onAskRaman?: (link: CrossLink) => void;
}

export function RelationshipExplorer({
  open, onOpenChange, link, fromTitle, toTitle, onAskRaman,
}: RelationshipExplorerProps) {
  const explanation = React.useMemo(
    () => (link ? explainEdge(link, fromTitle, toTitle) : null),
    [link, fromTitle, toTitle],
  );

  return (
    <Dialog open={open && !!link} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <span className="truncate">{fromTitle}</span>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="truncate">{toTitle}</span>
          </DialogTitle>
        </DialogHeader>

        {link && explanation && (
          <div className="space-y-3">
            <Badge variant="outline" className="capitalize">{link.label}</Badge>

            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">
                Why this link exists
              </h3>
              <p className="text-sm text-foreground/90 leading-relaxed">{explanation.reason}</p>
            </section>

            <Separator />

            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">
                Exam significance
              </h3>
              <p className="text-sm text-foreground/90 leading-relaxed">
                {explanation.examSignificance}
              </p>
            </section>

            {onAskRaman && (
              <div className="pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => onAskRaman(link)}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden />
                  Ask Raman for a deeper take
                </Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
