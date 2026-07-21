// Ask Raman — Difficulty Switch. Regenerates ONLY the current explanation
// at a new level. Selection persists across messages.

import { useState } from "react";
import { GraduationCap, ChevronDown } from "lucide-react";
import { DIFFICULTY_LEVELS, type DifficultyId, loadDifficulty, saveDifficulty, difficultyRegeneratePrompt } from "@/lib/ask-raman/coach";

type Props = {
  question?: string;
  onRegenerate: (prompt: string) => void;
};

export function DifficultySwitch({ question, onRegenerate }: Props) {
  const [level, setLevel] = useState<DifficultyId>(() => loadDifficulty());
  const [open, setOpen] = useState(false);
  const current = DIFFICULTY_LEVELS.find((l) => l.id === level)!;

  return (
    <div className="mt-3 relative">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[10.5px] font-semibold uppercase tracking-widest text-muted-foreground inline-flex items-center gap-1">
          <GraduationCap className="size-3.5" /> Explain at
        </span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="listbox"
          aria-expanded={open}
          className="text-[12px] px-2.5 py-1 rounded-full bg-muted hover:bg-brand-soft hover:text-brand transition inline-flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          {current.label} <ChevronDown className="size-3" />
        </button>
      </div>
      {open && (
        <ul
          role="listbox"
          aria-label="Difficulty level"
          className="absolute z-20 mt-1 min-w-[220px] rounded-xl border border-border bg-card shadow-lg p-1"
        >
          {DIFFICULTY_LEVELS.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                role="option"
                aria-selected={l.id === level}
                onClick={() => {
                  setLevel(l.id); saveDifficulty(l.id); setOpen(false);
                  onRegenerate(difficultyRegeneratePrompt(question, l.id));
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[12.5px] hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 ${l.id === level ? "bg-brand-soft text-brand" : ""}`}
              >
                <div className="font-medium">{l.label}</div>
                <div className="text-[11px] text-muted-foreground">{l.detail}</div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
