/**
 * UniversalGenerateMenu — every representation can generate every other.
 * A single dropdown reused across Notes, Flashcards, Quiz, Mind Map…
 */
import { useState } from "react";
import { Sparkles, ChevronDown } from "lucide-react";

import { REPRESENTATIONS, REPRESENTATION_ORDER } from "@/lib/learning-object";
import type { RepresentationKind } from "@/lib/learning-object";
import { cn } from "@/lib/utils";

type Props = {
  currentKind: RepresentationKind;
  onGenerate: (kind: RepresentationKind) => void;
  className?: string;
};

export function UniversalGenerateMenu({ currentKind, onGenerate, className }: Props) {
  const [open, setOpen] = useState(false);
  const options = REPRESENTATION_ORDER.filter((k) => k !== currentKind);
  return (
    <div className={cn("relative inline-block", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-canvas-ink text-white px-3 py-1.5 text-[12.5px] font-medium hover:bg-canvas-ink/90"
      >
        <Sparkles className="size-3.5" aria-hidden /> Generate
        <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open ? (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden />
          <div
            role="menu"
            className="absolute right-0 z-40 mt-2 min-w-[220px] rounded-2xl border border-canvas-line/60 bg-white p-1.5 shadow-xl"
          >
            {options.map((k) => {
              const spec = REPRESENTATIONS[k];
              const Icon = spec.icon;
              return (
                <button
                  key={k}
                  role="menuitem"
                  onClick={() => { onGenerate(k); setOpen(false); }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] text-canvas-ink/80 hover:text-canvas-ink hover:bg-canvas-bg"
                >
                  <Icon className="size-3.5 text-emerald-600" aria-hidden />
                  {spec.label}
                </button>
              );
            })}
          </div>
        </>
      ) : null}
    </div>
  );
}
