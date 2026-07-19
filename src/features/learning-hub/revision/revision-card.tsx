import { Link } from "@tanstack/react-router";
import { Clock, RefreshCw, Sparkles, ArrowRight, Flame } from "lucide-react";
import type { RevisionCard } from "./queue";

const DIFF_TONE: Record<RevisionCard["difficulty"], string> = {
  easy: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  medium: "bg-amber-500/10 text-amber-600 border-amber-500/20",
  hard: "bg-red-500/10 text-red-600 border-red-500/20",
};

export function RevisionCardView({ card }: { card: RevisionCard }) {
  const overdue = card.bucket === "overdue";
  return (
    <div
      className={`group relative rounded-2xl border p-4 transition-all hover:shadow-md hover:-translate-y-0.5 ${
        overdue
          ? "border-red-500/30 bg-gradient-to-br from-red-500/5 to-transparent"
          : "border-border/60 bg-card/70"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground truncate">
            {card.subject ?? "Concept"}
          </div>
          <div className="font-semibold text-sm leading-snug truncate">
            {card.concept}
          </div>
        </div>
        <span
          className={`shrink-0 text-[10px] uppercase font-semibold tracking-wide px-2 py-0.5 rounded-full border ${DIFF_TONE[card.difficulty]}`}
        >
          {card.difficulty}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" /> {card.estimatedMinutes} min
        </span>
        <span className="inline-flex items-center gap-1">
          <RefreshCw className="h-3.5 w-3.5" /> Rev #{card.revisionNumber}
        </span>
        {overdue && (
          <span className="inline-flex items-center gap-1 text-red-600 font-medium">
            <Flame className="h-3.5 w-3.5" /> Overdue
          </span>
        )}
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between text-[11px] mb-1">
          <span className="text-muted-foreground">Predicted retention</span>
          <span className="font-semibold tabular-nums">{card.retentionScore}%</span>
        </div>
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-[width] duration-700 ${
              card.retentionScore >= 70
                ? "bg-emerald-500"
                : card.retentionScore >= 40
                ? "bg-amber-500"
                : "bg-red-500"
            }`}
            style={{ width: `${card.retentionScore}%` }}
          />
        </div>
      </div>

      <Link
        to={card.href}
        className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:gap-2 transition-all"
      >
        <Sparkles className="h-3.5 w-3.5" />
        Start revision
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
