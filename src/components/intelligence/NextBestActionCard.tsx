import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNextBestAction } from "@/lib/unified-intelligence";
import type { OrchestrationSignals } from "@/lib/rc8";

/**
 * NextBestActionCard — one intelligent recommendation, opt-in.
 * Drop-in for any surface; delegates ranking to RC8. No local logic.
 */
export function NextBestActionCard({ signals, className }: { signals: OrchestrationSignals; className?: string }) {
  const action = useNextBestAction(signals);
  return (
    <Card className={className}>
      <div className="flex items-start justify-between gap-4 p-5">
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Next best action</div>
          <div className="mt-1 text-base font-semibold truncate">{action.label}</div>
          <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{action.description}</p>
        </div>
        <Button asChild size="sm" variant="secondary" className="shrink-0">
          <Link to={action.href as never}>
            Go <ArrowRight className="ml-1 h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>
    </Card>
  );
}
