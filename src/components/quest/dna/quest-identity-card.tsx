/**
 * Raman Quest — Quest Identity Card.
 *
 * Small themed card that surfaces the derived Quest DNA: mission,
 * objective, and follow-up. Used on the player rail and hub cards.
 */
import { Compass, Target, ArrowRight } from "lucide-react";
import type { QuestDefinition } from "@/lib/quest/types";
import { deriveQuestDna } from "@/lib/quest/dna";
import { SectionHeader } from "@/components/system";
import { cn } from "@/lib/utils";

export function QuestIdentityCard({ quest }: { quest: QuestDefinition }) {
  const dna = deriveQuestDna(quest);
  const Icon = dna.theme.icon;
  return (
    <section
      aria-label="Quest identity"
      className={cn("rounded-3xl border border-border bg-card p-5 overflow-hidden", dna.theme.backdropClass)}
    >
      <div className="flex items-center gap-2 mb-3">
        <Icon className={cn("size-4", dna.theme.accentClass)} aria-hidden />
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          {dna.theme.world}
        </p>
      </div>
      <SectionHeader
        as="h3"
        eyebrow={<span className="inline-flex items-center gap-1"><Compass className="size-3 mr-0.5" aria-hidden /> Mission</span>}
        title={dna.mission}
        className="mb-3"
      />
      <div className="space-y-2 text-xs">
        <p className="flex items-start gap-1.5 text-muted-foreground">
          <Target className="size-3.5 mt-0.5 shrink-0" aria-hidden />
          <span><span className="text-foreground font-medium">Objective: </span>{dna.learningObjective}</span>
        </p>
        <p className="flex items-start gap-1.5 text-muted-foreground">
          <ArrowRight className="size-3.5 mt-0.5 shrink-0" aria-hidden />
          <span>{dna.followUpSuggestion}</span>
        </p>
      </div>
      {dna.relatedConcepts.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1">
          {dna.relatedConcepts.map((c) => (
            <span key={c} className="rounded-full border border-border bg-background/60 px-2 py-0.5 text-[10px] text-muted-foreground">
              {c}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
