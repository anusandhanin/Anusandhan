/**
 * Raman Quest — Living Progress bar.
 *
 * Segmented bar with a "Knowledge Restored NN%" label. Feels meaningful
 * without being loud. Uses existing tokens only.
 */
import { cn } from "@/lib/utils";
import { MOTION } from "@/lib/motion-tokens";

type Props = {
  total: number;
  completed: number;
  label?: string;
  className?: string;
};

export function KnowledgeBar({ total, completed, label = "Knowledge restored", className }: Props) {
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  return (
    <div className={cn("space-y-1.5", className)} aria-label={`${label} ${pct} percent`}>
      <div className="flex items-center justify-between text-xs">
        <span className="uppercase tracking-widest text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums text-foreground">{pct}%</span>
      </div>
      <div className="flex gap-1" role="presentation">
        {Array.from({ length: total }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-2 flex-1 rounded-full transition-colors",
              MOTION.base,
              i < completed ? "bg-primary" : "bg-muted",
            )}
          />
        ))}
      </div>
    </div>
  );
}
