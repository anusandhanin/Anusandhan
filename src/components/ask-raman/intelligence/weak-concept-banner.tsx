import { memo } from "react";
import { AlertTriangle } from "lucide-react";

export type WeakConceptBannerProps = {
  concept: string;
  onGenerate: (kind: "mindmap" | "flashcards" | "quiz") => void;
};

function WeakConceptBannerImpl({ concept, onGenerate }: WeakConceptBannerProps) {
  return (
    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-900 flex flex-wrap items-center gap-2" role="note" aria-label="Weak concept">
      <AlertTriangle className="size-4 shrink-0" />
      <span className="flex-1 min-w-0">
        <span className="font-semibold">{concept}</span> is one of your weaker topics. Recommended:
      </span>
      <div className="flex gap-1">
        <button onClick={() => onGenerate("mindmap")} className="px-2 py-0.5 rounded-full bg-white/70 hover:bg-white transition text-[11.5px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">Mind Map</button>
        <button onClick={() => onGenerate("flashcards")} className="px-2 py-0.5 rounded-full bg-white/70 hover:bg-white transition text-[11.5px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">Flashcards</button>
        <button onClick={() => onGenerate("quiz")} className="px-2 py-0.5 rounded-full bg-white/70 hover:bg-white transition text-[11.5px] font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">Quiz</button>
      </div>
    </div>
  );
}
export const WeakConceptBanner = memo(WeakConceptBannerImpl);
