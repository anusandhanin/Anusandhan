import { Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useSmartNotifications } from "@/lib/unified-intelligence";
import type { IntelligenceInputs, SmartNotificationKind } from "@/lib/unified-intelligence";

const TONE: Record<SmartNotificationKind, string> = {
  "stale-topic":         "border-amber-300/60",
  "strong-subject":      "border-emerald-300/60",
  "almost-complete":     "border-sky-300/60",
  "missing-prerequisite":"border-rose-300/60",
  "streak-risk":         "border-rose-300/60",
  "mock-pending-review": "border-primary/60",
};

export function SmartNotifications({
  inputs, limit = 4, className,
}: { inputs: IntelligenceInputs; limit?: number; className?: string }) {
  const items = useSmartNotifications(inputs).slice(0, limit);
  if (!items.length) return null;
  return (
    <Card className={className}>
      <div className="p-5">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">Smart nudges</div>
        <ul className="mt-3 space-y-2">
          {items.map((n) => (
            <li key={n.id} className={`rounded-lg border ${TONE[n.kind]} bg-background/40 px-3 py-2`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{n.title}</div>
                  <div className="text-xs text-muted-foreground">{n.body}</div>
                </div>
                {n.href ? (
                  <Link to={n.href as never} className="shrink-0 text-xs text-primary hover:underline">Open</Link>
                ) : (
                  <Badge variant="outline" className="shrink-0 text-[10px]">Insight</Badge>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
