/**
 * Raman Quest — Timeline Builder.
 *
 * Ordered events start shuffled. Students move each one up or down
 * (keyboard-first: Alt+Up / Alt+Down when focused) until the sequence
 * reads correctly, then submit.
 */
import { useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, Sparkles } from "lucide-react";
import type { ChallengeProps, TimelineBuilderPayload } from "@/lib/quest/types";
import { toRoomResult } from "@/lib/quest/scoring";
import { MOTION } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function shuffle<T>(xs: T[]): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function TimelineBuilder({ payload, onSubmit, onHint }: ChallengeProps<TimelineBuilderPayload>) {
  const startedAt = useRef(Date.now());
  const correctIds = useMemo(() => payload.events.map((e) => e.id), [payload]);
  const [order, setOrder] = useState<string[]>(() => {
    const shuffled = shuffle(correctIds);
    // Guarantee at least one swap so it's not accidentally already correct.
    if (shuffled.every((id, i) => id === correctIds[i]) && shuffled.length > 1) {
      [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
    }
    return shuffled;
  });
  const [hintsUsed, setHintsUsed] = useState(0);
  const byId = new Map(payload.events.map((e) => [e.id, e]));

  const move = (id: string, delta: number) => {
    const i = order.indexOf(id);
    const j = i + delta;
    if (j < 0 || j >= order.length) return;
    const next = order.slice();
    [next[i], next[j]] = [next[j], next[i]];
    setOrder(next);
  };

  const handleHint = () => {
    // Snap the first out-of-place event into its correct spot.
    for (let i = 0; i < order.length; i++) {
      if (order[i] !== correctIds[i]) {
        const next = order.slice();
        const at = next.indexOf(correctIds[i]);
        [next[i], next[at]] = [next[at], next[i]];
        setOrder(next);
        setHintsUsed((n) => n + 1);
        onHint();
        return;
      }
    }
  };

  const submit = () => {
    let correct = 0;
    for (let i = 0; i < order.length; i++) if (order[i] === correctIds[i]) correct++;
    onSubmit(toRoomResult({
      startedAt: startedAt.current,
      correctItemCount: correct,
      totalItemCount: order.length,
      hintsUsed,
      conceptKeys: payload.events.map((e) => e.conceptKey).filter(Boolean) as string[],
    }));
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{payload.instruction}</p>
      <ol className="space-y-2">
        {order.map((id, i) => {
          const e = byId.get(id);
          if (!e) return null;
          return (
            <li key={id}>
              <div className={cn(
                "flex items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-colors",
                MOTION.fast,
              )}>
                <span className="w-8 shrink-0 text-center text-sm font-semibold tabular-nums text-muted-foreground">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-foreground">{e.label}</div>
                  {e.detail && (
                    <div className="text-xs text-muted-foreground">{e.detail}</div>
                  )}
                </div>
                <div className="flex flex-col shrink-0">
                  <Button
                    variant="ghost" size="icon"
                    aria-label={`Move ${e.label} up`}
                    disabled={i === 0}
                    onClick={() => move(id, -1)}
                  >
                    <ArrowUp className="size-4" aria-hidden />
                  </Button>
                  <Button
                    variant="ghost" size="icon"
                    aria-label={`Move ${e.label} down`}
                    disabled={i === order.length - 1}
                    onClick={() => move(id, 1)}
                  >
                    <ArrowDown className="size-4" aria-hidden />
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap gap-2 justify-end">
        <Button variant="ghost" size="sm" onClick={handleHint} aria-label="Snap one event into place">
          <Sparkles className="size-4 mr-1" aria-hidden /> Hint
        </Button>
        <Button size="sm" onClick={submit} aria-label="Submit this order">
          <Check className="size-4 mr-1" aria-hidden /> Submit order
        </Button>
      </div>
    </div>
  );
}
