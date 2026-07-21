import { memo } from "react";
import { CONTEXT_META, type ContextChipKind } from "@/lib/ask-raman/intelligence";

export type ContextChipsProps = {
  chips: ContextChipKind[];
  className?: string;
};

function ContextChipsImpl({ chips, className }: ContextChipsProps) {
  if (!chips.length) return null;
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className ?? ""}`} aria-label="Context Raman used">
      {chips.map((k) => {
        const m = CONTEXT_META[k];
        return (
          <span
            key={k}
            title={m.blurb}
            tabIndex={0}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted/80 text-[11px] text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            <span aria-hidden>{m.icon}</span>
            <span>{m.label}</span>
          </span>
        );
      })}
    </div>
  );
}
export const ContextChips = memo(ContextChipsImpl);
