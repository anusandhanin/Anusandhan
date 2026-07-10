import { ArrowRight, Sparkles } from "lucide-react";
import type { AdaptiveRecommendation } from "./recommendation-service";

/**
 * Phase E — single primary next-best-action banner. Rendered at the end of
 * the reading surface. Additive; does not replace the existing insight card.
 */
export function AdaptiveRecommendationBanner({ rec }: { rec: AdaptiveRecommendation }) {
  if (!rec) return null;
  return (
    <div
      role="complementary"
      aria-label="Next recommended action"
      className="mt-6 mx-auto max-w-2xl rounded-[var(--fx-radius-lg)] border border-brand/30 bg-brand/[0.05] p-4 flex items-center gap-3 reader-glass elev-1 motion-fx-rise"
    >
      <Sparkles className="size-4 text-brand shrink-0" aria-hidden />
      <div className="flex-1 min-w-0 text-sm text-foreground truncate">{rec.headline}</div>
      <button
        type="button"
        onClick={rec.run}
        aria-label={rec.actionLabel}
        className="interactive-fx inline-flex items-center gap-1.5 h-8 px-3 rounded-[var(--fx-radius-sm)] text-xs font-medium bg-foreground text-background shrink-0"
      >
        {rec.actionLabel}
        <ArrowRight className="size-3" />
      </button>
    </div>
  );
}
