/**
 * Raman Quest — Raman's learning journal.
 *
 * Personal reflection surface at end of quest. Reads deterministic
 * journal derived from the summary.
 */
import { NotebookPen } from "lucide-react";
import type { QuestDefinition, RoomResult } from "@/lib/quest/types";
import type { QuestSummary } from "@/lib/quest/scoring";
import { writeQuestJournal } from "@/lib/quest/reflection";
import { SectionHeader } from "@/components/system";
import { COPY } from "@/lib/microcopy";
import { cn } from "@/lib/utils";

type Props = {
  quest: QuestDefinition;
  results: RoomResult[];
  summary: QuestSummary;
};

export function RamanJournal({ quest, results, summary }: Props) {
  const j = writeQuestJournal(quest, results, summary);
  return (
    <section
      aria-label="Raman's reflection"
      className={cn("rounded-3xl border border-border bg-card p-6")}
    >
      <SectionHeader
        as="h2"
        eyebrow={<span className="inline-flex items-center gap-1"><NotebookPen className="size-3.5" aria-hidden /> {COPY.terms.raman}'s reflection</span>}
        title="Today's learning journal"
        className="mb-3"
      />
      <div className="space-y-2 text-sm text-foreground leading-relaxed">
        <p>{j.today}</p>
        {j.hesitation && <p className="text-muted-foreground">{j.hesitation}</p>}
        <p className="text-muted-foreground">{j.tomorrow}</p>
      </div>
      <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
        Estimated retention · {j.estimatedRetentionPct}%
      </p>
    </section>
  );
}
