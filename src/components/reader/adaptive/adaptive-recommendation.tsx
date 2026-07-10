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
      className="mt-6 mx-auto max-w-2xl rounded-2xl border border-brand/30 bg-brand/[0.05] p-4 flex items-center gap-3 reader-glass"
    >
      <Sparkles className="size-4 text-brand shrink-0" />
      <div className="flex-1 text-sm text-foreground">{rec.headline}</div>
      <button
        type="button"
        onClick={rec.run}
        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium bg-foreground text-background hover:opacity-90 transition-opacity motion-reduce:transition-none"
      >
        {rec.actionLabel}
        <ArrowRight className="size-3" />
      </button>
    </div>
  );
}
