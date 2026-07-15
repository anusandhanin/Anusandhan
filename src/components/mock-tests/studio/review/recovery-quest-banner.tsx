/**
 * Mock Test Studio — Recovery Quest banner.
 *
 * Immediately after a mock, offers to convert detected mistakes into a
 * Raman Quest. One click. No manual revision.
 */
import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { LifeBuoy, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateQuest } from "@/lib/quest/quest.functions";
import { cn } from "@/lib/utils";
import { MOTION } from "@/lib/motion-tokens";

type Props = {
  mistakeCount: number;
  weakConceptKeys?: string[];
  subject?: string | null;
  chapter?: string | null;
  sourceId?: string | null;
  className?: string;
};

export function RecoveryQuestBanner({
  mistakeCount, weakConceptKeys, subject, chapter, sourceId, className,
}: Props) {
  const router = useRouter();
  const generate = useServerFn(generateQuest);
  const [busy, setBusy] = useState(false);
  if (mistakeCount <= 0) return null;

  const handleGenerate = async () => {
    setBusy(true);
    try {
      const q = await generate({
        data: {
          sourceKind: "mock",
          sourceId: sourceId ?? null,
          sourceLabel: `Recovery Quest · ${mistakeCount} mistakes`,
          subject: subject ?? null,
          chapter: chapter ?? null,
          difficulty: "balanced",
          conceptHints: weakConceptKeys,
          roomCount: Math.min(6, Math.max(4, Math.ceil(mistakeCount / 6))),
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
        "flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-amber-500/30 bg-amber-500/5 p-5 transition-colors",
        MOTION.base,
        className,
      )}
      aria-label="Recovery quest available"
    >
      <div className="flex items-start gap-3 min-w-0">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400">
          <LifeBuoy className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            {mistakeCount} mistakes detected
          </p>
          <p className="text-xs text-muted-foreground">
            Turn every miss into a targeted Raman Quest. No manual revision.
          </p>
        </div>
      </div>
      <Button onClick={handleGenerate} disabled={busy} aria-label="Generate recovery quest">
        <Sparkles className="size-4 mr-1" aria-hidden />
        {busy ? "Weaving quest…" : "Generate Recovery Quest"}
      </Button>
    </section>
  );
}
