/**
 * Raman Quest — Weekly Mega Quest hero.
 *
 * A single card on the Quest Hub. Generates a multi-chapter mega quest
 * on click; the deterministic weekly label lets the user know what
 * this week's mission is without any storage.
 */
import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Crown, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateQuest } from "@/lib/quest/quest.functions";
import { cn } from "@/lib/utils";
import { MOTION } from "@/lib/motion-tokens";

function weekLabel(): string {
  const d = new Date();
  const start = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - start.getTime()) / 86_400_000 + start.getDay() + 1) / 7);
  return `Week ${week} · ${d.getFullYear()}`;
}

export function WeeklyMegaQuest({ subject }: { subject?: string | null }) {
  const router = useRouter();
  const generate = useServerFn(generateQuest);
  const [busy, setBusy] = useState(false);

  const handleStart = async () => {
    setBusy(true);
    try {
      const q = await generate({
        data: {
          sourceKind: "manual",
          sourceLabel: `Mega Quest — ${weekLabel()}`,
          subject: subject ?? null,
          difficulty: "intense",
          roomCount: 7,
        },
      });
      router.navigate({ to: "/quest/$id", params: { id: q.id } });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/10 via-transparent to-transparent p-6 sm:p-7",
        MOTION.base,
      )}
      aria-label="Weekly mega quest"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-widest text-primary">
            <Crown className="size-3.5" aria-hidden /> {weekLabel()}
          </p>
          <h2 className="font-heading text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            This week's Mega Quest
          </h2>
          <p className="text-sm text-muted-foreground max-w-xl">
            One long adventure across multiple chapters. Ends with a Master Challenge.
          </p>
        </div>
        <Button onClick={handleStart} disabled={busy} aria-label="Start weekly mega quest">
          <Sparkles className="size-4 mr-1" aria-hidden />
          {busy ? "Preparing…" : "Start Mega Quest"}
        </Button>
      </div>
    </section>
  );
}
