/**
 * Flashcards V5 — Intelligent Next Action.
 *
 * After a completed session, offer exactly ONE next action derived from
 * the student's performance and origin. This is the single primary CTA
 * on the reflection surface — never two. Consumers pass the pre-computed
 * NextAction (from `chooseNextAction`) and the click handler.
 */

import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { NextAction } from "@/lib/flashcards/v5";
import { DURATION, EASE } from "@/lib/flashcards/v5";

export function NextActionCard(props: {
  action: NextAction;
  onGo: (action: NextAction) => void;
}) {
  const { action, onGo } = props;
  const reduced = useReducedMotion();
  return (
    <motion.button
      type="button"
      onClick={() => onGo(action)}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : DURATION.base, ease: EASE.out, delay: reduced ? 0 : 0.15 }}
      whileHover={reduced ? undefined : { y: -1 }}
      whileTap={reduced ? undefined : { scale: 0.99 }}
      aria-label={`${action.label}. ${action.helper}`}
      className="group w-full flex items-center justify-between gap-4 rounded-2xl bg-canvas-ink text-canvas-bg px-6 py-4 sm:px-7 sm:py-5 shadow-sm hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-ink/40 transition"
    >
      <span className="text-left">
        <span className="block font-heading text-lg sm:text-xl font-semibold tracking-tight">
          {action.label}
        </span>
        <span className="block text-xs text-canvas-bg/70 mt-0.5">{action.helper}</span>
      </span>
      <ArrowRight className="size-5 shrink-0 opacity-80 group-hover:translate-x-0.5 transition-transform" />
    </motion.button>
  );
}
