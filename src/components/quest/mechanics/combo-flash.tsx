/**
 * Raman Quest — combo flash.
 *
 * Non-anxious combo indicator. Bumps at ×3 / ×7 / ×12. Zero on miss.
 * Announced politely via aria-live so screen readers get the milestone
 * but never the constant counter.
 */
import { useEffect, useState } from "react";
import { Flame } from "lucide-react";
import { cn } from "@/lib/utils";
import { MOTION } from "@/lib/motion-tokens";

const MILESTONES = new Set([3, 7, 12, 20]);

export function ComboFlash({ combo }: { combo: number }) {
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (MILESTONES.has(combo)) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 1400);
      return () => clearTimeout(t);
    }
  }, [combo]);

  if (combo < 2) return null;
  return (
    <div
      role="status"
      aria-live={flash ? "polite" : "off"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold tabular-nums text-amber-700 dark:text-amber-400 transition-transform",
        MOTION.base,
        flash && "motion-safe:animate-in motion-safe:zoom-in-50 scale-110",
      )}
    >
      <Flame className="size-3.5" aria-hidden />
      Combo ×{combo}
    </div>
  );
}
