import { memo, useState } from "react";
import { ChevronDown, Info } from "lucide-react";

export type ExplainAnswerProps = {
  reasoning: string[];
  sourceCount: number;
  contextSummary?: string;
  related?: string[];
};

function ExplainAnswerImpl({ reasoning, sourceCount, contextSummary, related }: ExplainAnswerProps) {
  const [open, setOpen] = useState(false);
  return (
    <section className="mt-3 rounded-2xl border border-border/60 bg-card/40" aria-label="How Raman arrived at this answer">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-[12.5px] font-semibold text-foreground/80 hover:bg-muted/50 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
      >
        <span className="inline-flex items-center gap-2">
          <Info className="size-3.5" />
          How did Raman arrive at this?
        </span>
        <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-3.5 pb-3 pt-1 text-[12.5px] text-foreground/85 space-y-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Reasoning summary</div>
            <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground">
              {reasoning.map((r, i) => <li key={i}>{r}</li>)}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11.5px]">
            <div className="rounded-lg bg-muted/50 px-2.5 py-1.5">
              <div className="text-muted-foreground">Sources consulted</div>
              <div className="font-semibold tabular-nums">{sourceCount}</div>
            </div>
            <div className="rounded-lg bg-muted/50 px-2.5 py-1.5">
              <div className="text-muted-foreground">Context</div>
              <div className="font-medium truncate">{contextSummary || "General knowledge"}</div>
            </div>
          </div>
          {related && related.length > 0 && (
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Related concepts</div>
              <div className="flex flex-wrap gap-1">
                {related.map((c) => <span key={c} className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{c}</span>)}
              </div>
            </div>
          )}
          <p className="text-[11px] text-muted-foreground/80 pt-1 border-t border-border/50">
            Raman shows evidence and context — not internal reasoning steps.
          </p>
        </div>
      )}
    </section>
  );
}
export const ExplainAnswer = memo(ExplainAnswerImpl);
