/**
 * Flashcards — generate sheet.
 *
 * Small, opinionated flow: student types a topic (or takes a suggested
 * subject/chapter), Raman drafts a set of cards, and we persist them
 * through the canonical FlashcardStore. No deck-management chrome.
 */

import { useState } from "react";
import { Loader2, Sparkles, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { generateFlashcards } from "@/lib/ai.functions";
import {
  acceptGeneratedProposals,
  type FlashcardProposal,
  type FlashcardStore,
} from "@/lib/flashcards";

type Raw = {
  front?: string;
  back?: string;
  question?: string;
  answer?: string;
  term?: string;
  definition?: string;
  concept?: string;
  hint?: string;
  explanation?: string;
};

function toProposals(rows: Raw[], topic: string): FlashcardProposal[] {
  const now = new Date().toISOString();
  const out: FlashcardProposal[] = [];
  for (const r of rows) {
    const q = r.front ?? r.question ?? r.term ?? r.concept;
    const a = r.back ?? r.answer ?? r.definition;
    if (!q || !a) continue;
    out.push({
      content: { type: "basic", question: q, answer: a, hint: r.hint, explanation: r.explanation },
      concept_ids: [],
      tags: [topic.toLowerCase()],
      source: { topic, captured_at: now },
      topic,
    });
  }
  return out;
}

export function GenerateSheet(props: {
  open: boolean;
  userId: string;
  store: FlashcardStore | null;
  onClose: () => void;
  onGenerated?: (count: number) => void;
}) {
  const { open, userId, store, onClose, onGenerated } = props;
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  async function run() {
    if (!store) return;
    const t = topic.trim();
    if (!t) { toast.error("Add a topic first."); return; }
    setBusy(true);
    try {
      const res = (await generateFlashcards({ data: { topic: t, count } })) as {
        cards?: Raw[];
        flashcards?: Raw[];
        items?: Raw[];
      };
      const raw = res.cards ?? res.flashcards ?? res.items ?? [];
      const proposals = toProposals(raw, t);
      if (!proposals.length) { toast.error("Raman couldn't draft cards for that topic. Try a more specific concept."); return; }
      const { created } = acceptGeneratedProposals({
        user_id: userId,
        store,
        action: "from-concept",
        proposals,
      });
      toast.success(`${created.length} cards added.`);
      onGenerated?.(created.length);
      setTopic("");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-end sm:place-items-center bg-black/30 motion-safe:animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="generate-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-canvas-bg text-canvas-ink rounded-t-3xl sm:rounded-3xl p-6 sm:p-8 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-xl bg-brand-soft text-brand grid place-items-center">
              <Wand2 className="size-4" />
            </div>
            <div>
              <h2 id="generate-title" className="font-heading text-xl font-semibold">Generate flashcards</h2>
              <p className="text-xs text-canvas-ink/60">Raman drafts a study set from any topic.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-9 grid place-items-center rounded-full hover:bg-canvas-bg-alt/70"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <label className="block text-xs font-semibold uppercase tracking-wider text-canvas-ink/60 mb-1.5">
          Topic
        </label>
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="e.g. Photosynthesis dark reactions"
          className="w-full h-11 px-4 rounded-xl bg-canvas-bg-alt/60 border border-transparent focus:border-canvas-ink/20 focus:outline-none text-sm"
          autoFocus
          disabled={busy}
        />

        <label className="block text-xs font-semibold uppercase tracking-wider text-canvas-ink/60 mt-4 mb-1.5">
          How many cards
        </label>
        <div className="flex items-center gap-2">
          {[5, 10, 15, 20].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setCount(n)}
              className={`min-h-10 px-4 rounded-full text-sm font-semibold border transition ${
                count === n
                  ? "bg-canvas-ink text-canvas-bg border-canvas-ink"
                  : "bg-canvas-bg-alt/40 hover:bg-canvas-bg-alt border-transparent"
              }`}
              disabled={busy}
            >
              {n}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={run}
          disabled={busy || !topic.trim()}
          className="mt-6 w-full h-12 rounded-xl bg-canvas-ink text-canvas-bg font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60 hover:opacity-90 transition"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          {busy ? "Drafting cards…" : `Generate ${count} cards`}
        </button>
      </div>
    </div>
  );
}
