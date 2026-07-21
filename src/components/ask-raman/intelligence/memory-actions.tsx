import { memo, useState } from "react";
import { Star, Pin, RefreshCcw, Brain, Check } from "lucide-react";
import { findByTitle, saveMemory, updateMemory } from "@/lib/ask-raman/learning-memory";

export type MemoryActionsProps = {
  concept: string;
  summary: string;
  subject?: string;
  chapter?: string;
  threadId: string;
  messageId: string;
  onSaved?: () => void;
};

function MemoryActionsImpl({ concept, summary, subject, chapter, threadId, messageId, onSaved }: MemoryActionsProps) {
  const [saved, setSaved] = useState<null | "saved" | "updated" | "pinned">(null);
  const existing = typeof window !== "undefined" ? findByTitle(concept, subject) : null;

  const doSave = (pinned = false) => {
    const label = concept.trim();
    if (!label) return;
    if (existing) {
      updateMemory(existing.id, { summary, pinned: pinned || existing.pinned });
      setSaved("updated");
    } else {
      saveMemory({ title: label, summary, subject, chapter, threadId, messageId, pinned });
      setSaved(pinned ? "pinned" : "saved");
    }
    onSaved?.();
    setTimeout(() => setSaved(null), 1600);
  };

  const btn = "inline-flex items-center gap-1 px-2 py-1 rounded-full bg-muted hover:bg-brand-soft hover:text-brand text-[11.5px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40";

  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-label="Learning memory actions">
      <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Learning Memory</span>
      {existing ? (
        <button className={btn} onClick={() => doSave(false)} aria-label="Update existing memory">
          <RefreshCcw className="size-3" /> Update existing
        </button>
      ) : (
        <button className={btn} onClick={() => doSave(false)} aria-label="Save concept to learning memory">
          <Star className="size-3" /> Save concept
        </button>
      )}
      <button className={btn} onClick={() => doSave(true)} aria-label="Pin to learning memory">
        <Pin className="size-3" /> Pin
      </button>
      <button className={btn} onClick={() => doSave(false)} aria-label="Add to learning memory">
        <Brain className="size-3" /> Add to memory
      </button>
      {saved && (
        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700" role="status" aria-live="polite">
          <Check className="size-3" />
          {saved === "updated" ? "Updated" : saved === "pinned" ? "Pinned" : "Saved"}
        </span>
      )}
    </div>
  );
}
export const MemoryActions = memo(MemoryActionsImpl);
