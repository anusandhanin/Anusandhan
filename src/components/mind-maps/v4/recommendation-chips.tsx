/**
 * Mind Maps V4 — Smart recommendation chips.
 *
 * Dismissible row of Raman suggestions. Purely presentational — the
 * parent supplies suggestions from `suggest()` and handles routing.
 */

import { AnimatePresence, motion } from "framer-motion";
import { Link } from "@tanstack/react-router";
import { Sparkles, X } from "lucide-react";
import type { Suggestion } from "@/lib/mind-maps/v4/recommendations";
import { prefersReducedMotion } from "@/lib/mind-maps/v4/a11y";

interface RecommendationChipsProps {
  suggestions: Suggestion[];
  onDismiss: (id: string) => void;
}

export function RecommendationChips({ suggestions, onDismiss }: RecommendationChipsProps) {
  const reduce = prefersReducedMotion();
  if (suggestions.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2" role="region" aria-label="Raman suggestions">
      <div className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
        <Sparkles className="size-3.5" />
        Raman suggests
      </div>
      <AnimatePresence initial={false}>
        {suggestions.map((s) => (
          <motion.div
            key={s.id}
            layout={!reduce}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
            transition={{ duration: reduce ? 0 : 0.18 }}
            className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card px-3 py-1 text-xs shadow-sm"
          >
            {s.actionHref ? (
              <Link to={s.actionHref} className="font-medium text-foreground hover:underline">
                {s.label}
              </Link>
            ) : (
              <span className="font-medium text-foreground">{s.label}</span>
            )}
            <span className="text-muted-foreground">· {s.reason}</span>
            <button
              type="button"
              onClick={() => onDismiss(s.id)}
              className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              aria-label={`Dismiss ${s.label}`}
            >
              <X className="size-3" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
