import { memo, useState, useRef, useEffect } from "react";
import { CONFIDENCE_META, type Confidence } from "@/lib/ask-raman/intelligence";

export type ConfidenceBadgeProps = {
  confidence: Confidence;
  reasoning?: string[];
  className?: string;
};

function ConfidenceBadgeImpl({ confidence, reasoning, className }: ConfidenceBadgeProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const m = CONFIDENCE_META[confidence];

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div ref={ref} className={`relative inline-block ${className ?? ""}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Confidence: ${m.label}. Click to explain.`}
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 ${m.tone}`}
      >
        <span className={`inline-block size-1.5 rounded-full ${m.dot}`} aria-hidden />
        <span>{m.label} confidence</span>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Confidence explanation"
          className="absolute z-30 mt-2 w-72 rounded-xl border border-border bg-card p-3 shadow-lg text-[12.5px] text-foreground/90 space-y-2"
        >
          <p>{m.why}</p>
          {reasoning && reasoning.length > 0 && (
            <ul className="text-[12px] text-muted-foreground list-disc pl-4 space-y-0.5">
              {reasoning.slice(0, 4).map((r, i) => <li key={i}>{r}</li>)}
            </ul>
          )}
          {(confidence === "partial" || confidence === "low") && (
            <p className="text-[11.5px] text-muted-foreground">Recommend verifying critical facts from a textbook or PYQ.</p>
          )}
        </div>
      )}
    </div>
  );
}
export const ConfidenceBadge = memo(ConfidenceBadgeImpl);
