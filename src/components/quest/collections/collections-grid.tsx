/**
 * Raman Quest — Collections grid.
 *
 * Reads derived badges from existing attempts. No new schema.
 */
import type { CollectionBadge } from "@/lib/quest/collections";
import { cn } from "@/lib/utils";

export function CollectionsGrid({ badges }: { badges: CollectionBadge[] }) {
  return (
    <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {badges.map((b) => (
        <li
          key={b.id}
          className={cn(
            "rounded-3xl border p-4 text-center transition-colors",
            b.earned
              ? "border-primary/40 bg-primary/5"
              : "border-border bg-card opacity-70",
          )}
        >
          <p className="text-3xl leading-none" aria-hidden>{b.emoji}</p>
          <p className="mt-2 text-sm font-semibold text-foreground">{b.label}</p>
          <p className="text-[11px] text-muted-foreground tabular-nums">{b.progress}</p>
        </li>
      ))}
    </ul>
  );
}
