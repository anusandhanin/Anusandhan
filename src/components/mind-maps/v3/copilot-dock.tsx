/**
 * Mind Maps V3 — floating Co-Pilot dock.
 *
 * A small, warm-white, keyboard-friendly dock that stays with the
 * selected node. Purely presentational: it dispatches `CopilotRequest`
 * objects to the parent. The parent owns the AI call and the map
 * mutation.
 *
 * Design language: warm white, rounded 2xl, hairline border, soft two-
 * stop shadow, no purple, blue/emerald/amber accents, subtle spring on
 * hover. Reduced-motion aware.
 */
import * as React from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Sparkles, Wand2, GraduationCap, BookOpen, Sigma, Brain, Globe2,
  Baby, Rocket, MessageCircleQuestion, Scissors, X, ChevronRight,
  Mic, MicOff, ShieldCheck, ShieldAlert, HelpCircle,
} from "lucide-react";
import {
  COPILOT_INTENTS, COPILOT_LABELS, DIFFICULTY_TIERS,
  type CopilotIntent, type DifficultyTier, type Confidence,
} from "@/lib/mind-maps/v3/types";
import type { CopilotRequest } from "@/lib/mind-maps/v3/copilot";

const ICONS: Record<CopilotIntent, React.ComponentType<{ className?: string }>> = {
  expand: Wand2, simplify: Sparkles, examples: BookOpen, pyqs: GraduationCap,
  formulas: Sigma, mnemonics: Brain, "real-world": Globe2,
  "to-beginner": Baby, "to-advanced": Rocket, interview: MessageCircleQuestion,
  prune: Scissors,
};

export interface CopilotDockProps {
  open: boolean;
  onClose: () => void;
  /** Node the dock is currently targeting. */
  node: { id: string; title: string; ancestors: string[]; confidence?: Confidence } | null;
  /** True while a co-pilot request is in flight — disables buttons. */
  busy?: CopilotIntent | null;
  /** Fires when the learner picks an intent. */
  onIntent: (req: CopilotRequest) => void;
  /** Voice mode toggle — parent owns the SpeechRecognition instance. */
  voiceOn?: boolean;
  onToggleVoice?: () => void;
  /** Anchor position (screen px). If omitted the dock docks to the
   *  bottom-right of the viewport. */
  anchor?: { x: number; y: number } | null;
}

export function CopilotDock({
  open, onClose, node, busy, onIntent, voiceOn, onToggleVoice, anchor,
}: CopilotDockProps) {
  const reduce = useReducedMotion();
  const [level, setLevel] = React.useState<DifficultyTier | "">("");

  // Reset level when the target node changes.
  React.useEffect(() => { setLevel(""); }, [node?.id]);

  // Escape closes the dock without stealing global keys.
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!node) return null;

  const style: React.CSSProperties = anchor
    ? { position: "fixed", left: Math.min(anchor.x, window.innerWidth - 340), top: Math.min(anchor.y, window.innerHeight - 480), zIndex: 60 }
    : { position: "fixed", right: 24, bottom: 24, zIndex: 60 };

  return (
    <AnimatePresence>
      {open ? (
        <motion.aside
          role="dialog"
          aria-label={`Raman co-pilot for ${node.title}`}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
          transition={{ type: "spring", stiffness: 260, damping: 26 }}
          style={style}
          className="w-[320px] max-w-[calc(100vw-2rem)] rounded-3xl border border-black/[0.06] bg-[#faf7f1]/95 shadow-[0_2px_4px_rgba(15,23,42,.05),0_20px_50px_-20px_rgba(15,23,42,.25)] backdrop-blur-md dark:border-white/[0.06] dark:bg-slate-900/90"
        >
          {/* Header */}
          <header className="flex items-start justify-between gap-2 px-4 pt-4 pb-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                <Sparkles className="size-3.5 text-emerald-600" aria-hidden />
                Raman co-pilot
              </div>
              <h3 className="mt-1 truncate text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                {node.title}
              </h3>
              {node.ancestors.length > 0 ? (
                <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {node.ancestors.join(" › ")}
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {onToggleVoice ? (
                <button
                  type="button"
                  onClick={onToggleVoice}
                  aria-label={voiceOn ? "Stop voice" : "Start voice"}
                  aria-pressed={!!voiceOn}
                  className={
                    "grid h-8 w-8 place-items-center rounded-xl transition-colors " +
                    (voiceOn
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800")
                  }
                >
                  {voiceOn ? <Mic className="size-4" /> : <MicOff className="size-4" />}
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close co-pilot"
                className="grid h-8 w-8 place-items-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="size-4" />
              </button>
            </div>
          </header>

          {/* Confidence banner (only when medium/verify) */}
          {node.confidence && node.confidence !== "high" ? (
            <div className="mx-4 mb-2 flex items-start gap-2 rounded-2xl bg-amber-50/70 px-3 py-2 text-[12px] leading-snug text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
              {node.confidence === "verify" ? <ShieldAlert className="mt-0.5 size-3.5 shrink-0" /> : <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />}
              <span>
                {node.confidence === "verify"
                  ? "This node is worth double-checking. Ask Raman to cite a source."
                  : "Medium confidence — Raman can add sources or examples."}
              </span>
            </div>
          ) : null}

          {/* Difficulty slider (compact) */}
          <div className="px-4 pb-2">
            <label htmlFor="mm-v3-level" className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Regenerate at level
              <HelpCircle className="size-3 opacity-60" aria-hidden />
            </label>
            <select
              id="mm-v3-level"
              value={level}
              onChange={(e) => setLevel(e.target.value as DifficultyTier | "")}
              className="w-full rounded-xl border border-black/[0.06] bg-white/80 px-2.5 py-1.5 text-[12px] text-slate-700 shadow-inner focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/30 dark:border-white/[0.06] dark:bg-slate-800/70 dark:text-slate-200"
            >
              <option value="">Keep current level</option>
              {DIFFICULTY_TIERS.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>

          {/* Actions grid */}
          <ul className="grid grid-cols-1 gap-1 px-2 pb-3">
            {COPILOT_INTENTS.map((intent) => {
              const Icon = ICONS[intent];
              const isBusy = busy === intent;
              const tone =
                intent === "prune" ? "hover:bg-rose-50/70 dark:hover:bg-rose-500/10 text-rose-700 dark:text-rose-300"
                : intent === "expand" ? "hover:bg-emerald-50/70 dark:hover:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : intent === "pyqs" || intent === "interview" ? "hover:bg-amber-50/70 dark:hover:bg-amber-500/10 text-amber-800 dark:text-amber-300"
                : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200";
              return (
                <li key={intent}>
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => onIntent({
                      intent,
                      nodeId: node.id,
                      nodeTitle: node.title,
                      ancestorTitles: node.ancestors,
                      level: level || undefined,
                    })}
                    className={
                      "group flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-left text-[13px] font-medium transition-colors " +
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/40 dark:focus-visible:ring-white/40 " +
                      "disabled:cursor-not-allowed disabled:opacity-60 " + tone
                    }
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-xl bg-white/70 shadow-sm dark:bg-slate-800/80">
                      <Icon className={"size-3.5 " + (isBusy ? "animate-pulse" : "")} aria-hidden />
                    </span>
                    <span className="flex-1 truncate">{COPILOT_LABELS[intent]}</span>
                    <ChevronRight className="size-3.5 shrink-0 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Footer hint */}
          <footer className="border-t border-black/[0.06] px-4 py-2 text-[11px] text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
            Only this branch will update. The rest of your map stays intact.
          </footer>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}

/* -------------------- confidence & source chips (reusable) -------------------- */

export function ConfidenceBadge({ level }: { level: Confidence }) {
  const meta = {
    high:   { label: "High confidence",  cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300", Icon: ShieldCheck },
    medium: { label: "Medium confidence",cls: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",         Icon: ShieldCheck },
    verify: { label: "Needs verification", cls: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",             Icon: ShieldAlert },
  }[level];
  return (
    <span className={"inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium " + meta.cls}>
      <meta.Icon className="size-3" aria-hidden />
      {meta.label}
    </span>
  );
}
