import { memo } from "react";
import { ArrowUpRight } from "lucide-react";

export type RelatedConceptsProps = {
  concepts: string[];
  onOpen: (concept: string) => void;
};

function RelatedConceptsImpl({ concepts, onOpen }: RelatedConceptsProps) {
  if (!concepts.length) return null;
  return (
    <section className="mt-3" aria-label="Related concepts">
      <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">You may also want to study</div>
      <div className="flex flex-wrap gap-1.5">
        {concepts.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onOpen(c)}
            className="group inline-flex items-center gap-1 text-[12px] px-2.5 py-1 rounded-full bg-muted hover:bg-brand-soft hover:text-brand transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <span className="truncate max-w-[220px]">{c}</span>
            <ArrowUpRight className="size-3 opacity-60 group-hover:opacity-100" />
          </button>
        ))}
      </div>
    </section>
  );
}
export const RelatedConcepts = memo(RelatedConceptsImpl);
