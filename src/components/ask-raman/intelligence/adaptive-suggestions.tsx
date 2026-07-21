import { memo } from "react";

export type AdaptiveSuggestionsProps = {
  suggestions: { label: string; prompt: string }[];
  onPick: (prompt: string) => void;
};

function AdaptiveSuggestionsImpl({ suggestions, onPick }: AdaptiveSuggestionsProps) {
  if (!suggestions.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Adaptive follow-up suggestions">
      {suggestions.map((s) => (
        <button
          key={s.label}
          type="button"
          onClick={() => onPick(s.prompt)}
          className="text-[11.5px] px-2.5 py-1 rounded-full bg-muted hover:bg-brand-soft hover:text-brand transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}
export const AdaptiveSuggestions = memo(AdaptiveSuggestionsImpl);
