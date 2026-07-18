/**
 * Flashcards — generate sheet V3.
 *
 * A soft dialog that opens as a large, warm surface. Instead of a bare
 * form, the student first picks a source — PDF, Notes, Chapter, PYQs,
 * or Raman — via large, tactile tiles. The chosen source shapes the
 * copy and default topic. All sources currently generate through the
 * same Raman drafting call; the tile picker is real UX today and a
 * seam for source-specific pipelines tomorrow.
 */

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  BookOpen,
  FileText,
  HelpCircle,
  Loader2,
  NotebookPen,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { generateFlashcards } from "@/lib/ai.functions";
import {
  acceptGeneratedProposals,
  type FlashcardProposal,
  type FlashcardStore,
} from "@/lib/flashcards";
import { GOAL_PRESETS, type GenerationGoal } from "@/lib/flashcards/v4";

export type GenerateSource = "pdf" | "notes" | "chapter" | "pyqs" | "concept" | "weak";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const COLOR = {
  bg: "#F7F4EE",
  ink: "#0B1220",
  inkMuted: "#5B667A",
  navy: "#0F172A",
  pill: "#EEE9DF",
  tileHover: "#F0EBDD",
} as const;

const TILES: {
  id: GenerateSource;
  title: string;
  copy: string;
  icon: React.ReactNode;
  accent: string;
  hint: string;
}[] = [
  { id: "pdf",     title: "PDF",           copy: "Generate from a document",        icon: <FileText className="size-6" />,     accent: "#F4E4C7", hint: "the uploaded document" },
  { id: "notes",   title: "Notes",         copy: "Convert your notes to cards",     icon: <NotebookPen className="size-6" />,  accent: "#D9EED9", hint: "your notes" },
  { id: "chapter", title: "Chapter",       copy: "Create from any lesson",          icon: <BookOpen className="size-6" />,     accent: "#BFEFF2", hint: "" },
  { id: "pyqs",    title: "PYQs",          copy: "Learn from previous exams",       icon: <HelpCircle className="size-6" />,   accent: "#D6E7F7", hint: "previous-year questions" },
  { id: "concept", title: "Raman",         copy: "Generate from a conversation",    icon: <Sparkles className="size-6" />,     accent: "#F7D9D6", hint: "" },
];

type Raw = {
  front?: string;  back?: string;
  question?: string; answer?: string;
  term?: string; definition?: string;
  concept?: string; hint?: string; explanation?: string;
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
  source?: GenerateSource;
  userId: string;
  store: FlashcardStore | null;
  onClose: () => void;
  onGenerated?: (count: number) => void;
}) {
  const { open, source, userId, store, onClose, onGenerated } = props;
  const [picked, setPicked] = useState<GenerateSource | null>(null);
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(10);
  const [goal, setGoal] = useState<GenerationGoal>("revision");
  const [busy, setBusy] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (open) {
      setPicked(source && source !== "concept" ? source : null);
      setTopic("");
      setBusy(false);
    }
  }, [open, source]);

  if (!open) return null;

  const activeTile = TILES.find((t) => t.id === picked) ?? null;

  async function run() {
    if (!store) return;
    const t = topic.trim();
    if (!t) { toast.error("Add a topic first."); return; }
    const preset = GOAL_PRESETS.find((g) => g.id === goal);
    const promptTopic = preset ? `${t} — ${preset.promptFragment}` : t;
    setBusy(true);
    try {
      const res = (await generateFlashcards({ data: { topic: promptTopic, count } })) as {
        cards?: Raw[]; flashcards?: Raw[]; items?: Raw[];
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
    <AnimatePresence>
      <motion.div
        key="scrim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
        className="fixed inset-0 z-50 grid place-items-end sm:place-items-center"
        style={{ background: "rgba(11,18,32,0.36)" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="generate-title"
        onClick={onClose}
      >
        <motion.div
          key="sheet"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
          transition={{ duration: 0.35, ease: EASE_OUT }}
          className="w-full sm:max-w-2xl rounded-t-[32px] sm:rounded-[32px] p-6 sm:p-10 shadow-2xl"
          style={{ background: COLOR.bg, color: COLOR.ink }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between mb-8">
            <div className="flex items-center gap-3">
              {picked ? (
                <button
                  type="button"
                  onClick={() => setPicked(null)}
                  className="size-9 grid place-items-center rounded-full"
                  style={{ background: COLOR.pill, color: COLOR.ink }}
                  aria-label="Back"
                >
                  <ArrowLeft className="size-4" />
                </button>
              ) : null}
              <div>
                <div
                  className="text-[11px] font-semibold tracking-[0.22em] mb-1"
                  style={{ color: COLOR.inkMuted }}
                >
                  {picked ? activeTile?.title.toUpperCase() : "GENERATE"}
                </div>
                <h2
                  id="generate-title"
                  className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight"
                  style={{ color: COLOR.ink }}
                >
                  {picked ? "What should Raman draft?" : "Where should we start?"}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="size-9 grid place-items-center rounded-full"
              style={{ background: COLOR.pill, color: COLOR.ink }}
              aria-label="Close"
            >
              <X className="size-4" />
            </button>
          </div>

          <AnimatePresence mode="wait">
            {!picked ? (
              <motion.div
                key="picker"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: EASE_OUT }}
                className="grid gap-3 sm:grid-cols-2"
              >
                {TILES.map((t) => (
                  <motion.button
                    key={t.id}
                    type="button"
                    onClick={() => setPicked(t.id)}
                    whileHover={{ y: -4 }}
                    whileTap={{ scale: 0.985 }}
                    transition={{ type: "spring", stiffness: 340, damping: 24 }}
                    className="text-left p-5 rounded-2xl"
                    style={{
                      background: "#FFFFFF",
                      boxShadow: "0 10px 24px -18px rgba(15,23,42,0.25), inset 0 0 0 1px rgba(15,23,42,0.06)",
                    }}
                  >
                    <div
                      className="size-11 rounded-2xl grid place-items-center mb-4"
                      style={{ background: t.accent, color: COLOR.ink }}
                    >
                      {t.icon}
                    </div>
                    <div className="font-heading text-lg font-semibold" style={{ color: COLOR.ink }}>{t.title}</div>
                    <div className="text-sm mt-1" style={{ color: COLOR.inkMuted }}>{t.copy}</div>
                  </motion.button>
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="form"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: EASE_OUT }}
              >
                <label className="block text-[11px] font-semibold tracking-[0.22em] mb-2" style={{ color: COLOR.inkMuted }}>
                  TOPIC
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder={
                    activeTile?.hint
                      ? `A concept from ${activeTile.hint}…`
                      : "e.g. Photosynthesis dark reactions"
                  }
                  className="w-full h-12 px-4 rounded-2xl text-[15px] outline-none"
                  style={{
                    background: "#FFFFFF",
                    color: COLOR.ink,
                    boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.08)",
                  }}
                  autoFocus
                  disabled={busy}
                  onKeyDown={(e) => { if (e.key === "Enter") run(); }}
                />

                <label className="block text-[11px] font-semibold tracking-[0.22em] mt-6 mb-2" style={{ color: COLOR.inkMuted }}>
                  HOW MANY CARDS
                </label>
                <div className="flex items-center gap-2">
                  {[5, 10, 15, 20].map((n) => (
                    <motion.button
                      key={n}
                      type="button"
                      onClick={() => setCount(n)}
                      whileTap={{ scale: 0.96 }}
                      className="min-h-11 px-5 rounded-full text-sm font-semibold"
                      style={
                        count === n
                          ? { background: COLOR.navy, color: "#F7F4EE" }
                          : { background: "#FFFFFF", color: COLOR.ink, boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.08)" }
                      }
                      disabled={busy}
                    >
                      {n}
                    </motion.button>
                  ))}
                </div>

                <label className="block text-[11px] font-semibold tracking-[0.22em] mt-6 mb-2" style={{ color: COLOR.inkMuted }}>
                  GOAL
                </label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {GOAL_PRESETS.map((g) => {
                    const active = goal === g.id;
                    return (
                      <motion.button
                        key={g.id}
                        type="button"
                        onClick={() => setGoal(g.id)}
                        whileTap={{ scale: 0.98 }}
                        className="text-left p-3 rounded-2xl"
                        style={
                          active
                            ? { background: COLOR.navy, color: "#F7F4EE" }
                            : { background: "#FFFFFF", color: COLOR.ink, boxShadow: "inset 0 0 0 1px rgba(15,23,42,0.08)" }
                        }
                        disabled={busy}
                      >
                        <div className="text-sm font-semibold">{g.label}</div>
                        <div className="text-xs opacity-80 mt-0.5">{g.copy}</div>
                      </motion.button>
                    );
                  })}
                </div>

                <motion.button
                  type="button"
                  onClick={run}
                  disabled={busy || !topic.trim()}
                  whileHover={busy ? undefined : { y: -2 }}
                  whileTap={busy ? undefined : { scale: 0.98 }}
                  className="mt-8 w-full h-14 rounded-full text-base font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  style={{
                    background: COLOR.navy,
                    color: "#F7F4EE",
                    boxShadow: "0 20px 40px -20px rgba(15,23,42,0.6)",
                  }}
                >
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />}
                  {busy ? "Drafting cards…" : `Generate ${count} cards`}
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
