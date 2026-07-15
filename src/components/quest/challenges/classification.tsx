/**
 * Raman Quest — Classification challenge.
 *
 * Each item shows the list of buckets as buttons; a click drops the item
 * into that bucket. Fully accessible, no drag lib.
 */
import { useMemo, useRef, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import type { ChallengeProps, ClassificationPayload } from "@/lib/quest/types";
import { toRoomResult } from "@/lib/quest/scoring";
import { MOTION } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function Classification({ payload, onSubmit, onHint }: ChallengeProps<ClassificationPayload>) {
  const startedAt = useRef(Date.now());
  const orderedItems = useMemo(() => [...payload.items].sort(() => Math.random() - 0.5), [payload]);
  const [placement, setPlacement] = useState<Record<string, string | undefined>>({});
  const [hintsUsed, setHintsUsed] = useState(0);

  const setBucket = (itemId: string, bucketId: string) => {
    setPlacement((p) => ({ ...p, [itemId]: bucketId }));
  };

  const handleHint = () => {
    // Auto-place one still-unplaced item correctly.
    const target = orderedItems.find((it) => placement[it.id] !== it.bucketId && !placement[it.id]);
    if (!target) return;
    setPlacement((p) => ({ ...p, [target.id]: target.bucketId }));
    setHintsUsed((n) => n + 1);
    onHint();
  };

  const submit = () => {
    let correct = 0;
    for (const it of payload.items) if (placement[it.id] === it.bucketId) correct++;
    onSubmit(toRoomResult({
      startedAt: startedAt.current,
      correctItemCount: correct,
      totalItemCount: payload.items.length,
      hintsUsed,
      conceptKeys: payload.items.map((i) => i.conceptKey).filter(Boolean) as string[],
    }));
  };

  const placedCount = Object.values(placement).filter(Boolean).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{payload.instruction}</p>
        <p className="text-xs tabular-nums text-muted-foreground">
          {placedCount} / {payload.items.length} placed
        </p>
      </div>
      <ul className="space-y-2">
        {orderedItems.map((it) => {
          const currentBucket = placement[it.id];
          return (
            <li key={it.id} className={cn(
              "rounded-2xl border border-border bg-card p-3 transition-colors",
              MOTION.fast,
              currentBucket && "border-primary/40 bg-primary/5",
            )}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 text-sm font-medium text-foreground">{it.label}</span>
                <div role="radiogroup" aria-label={`Bucket for ${it.label}`} className="flex flex-wrap gap-1.5">
                  {payload.buckets.map((b) => {
                    const active = currentBucket === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setBucket(it.id, b.id)}
                        className={cn(
                          "px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          MOTION.fast,
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background hover:bg-accent/40 text-foreground",
                        )}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-2 justify-end">
        <Button variant="ghost" size="sm" onClick={handleHint} aria-label="Place one item for me">
          <Sparkles className="size-4 mr-1" aria-hidden /> Hint
        </Button>
        <Button size="sm" onClick={submit} aria-label="Submit classifications">
          <Check className="size-4 mr-1" aria-hidden /> Submit
        </Button>
      </div>
    </div>
  );
}
