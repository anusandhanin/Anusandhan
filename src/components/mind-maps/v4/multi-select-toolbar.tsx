/**
 * Mind Maps V4 — Multi-select floating toolbar.
 *
 * Appears when 2+ nodes are selected. Delegates every action out via
 * callbacks so the route owns the mutation logic and history push.
 */

import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  ChevronsUp,
  ChevronsDown,
  Combine,
  Download,
  FileText,
  HelpCircle,
  Layers,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { prefersReducedMotion } from "@/lib/mind-maps/v4/a11y";

export interface MultiSelectToolbarProps {
  count: number;
  onMerge: () => void;
  onDelete: () => void;
  onCollapse: () => void;
  onExpand: () => void;
  onRegenerate: () => void;
  onGenerateNotes: () => void;
  onGenerateFlashcards: () => void;
  onExport: () => void;
  onCreateQuiz: () => void;
  onOpenBulkAi: () => void;
  onDismiss: () => void;
}

export function MultiSelectToolbar(props: MultiSelectToolbarProps) {
  const reduce = prefersReducedMotion();
  const enter = reduce ? { opacity: 1, y: 0 } : { opacity: 1, y: 0 };
  const initial = reduce ? { opacity: 0 } : { opacity: 0, y: 24 };

  return (
    <AnimatePresence>
      {props.count >= 1 && (
        <motion.div
          initial={initial}
          animate={enter}
          exit={initial}
          transition={{ duration: reduce ? 0 : 0.18, ease: "easeOut" }}
          role="toolbar"
          aria-label={`Multi-select actions for ${props.count} node${props.count === 1 ? "" : "s"}`}
          className="pointer-events-auto fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-2xl border border-border/70 bg-card/95 px-3 py-2 shadow-xl backdrop-blur"
        >
          <div className="flex items-center gap-1">
            <div className="mr-1 flex items-center gap-2 rounded-lg bg-muted px-2.5 py-1 text-xs font-medium text-foreground/80">
              <span className="inline-flex size-5 items-center justify-center rounded-full bg-foreground text-[10px] font-semibold text-background">
                {props.count}
              </span>
              selected
            </div>
            <ToolbarButton label="Merge" icon={<Combine className="size-4" />} onClick={props.onMerge} />
            <ToolbarButton label="Expand" icon={<ChevronsDown className="size-4" />} onClick={props.onExpand} />
            <ToolbarButton label="Collapse" icon={<ChevronsUp className="size-4" />} onClick={props.onCollapse} />
            <ToolbarButton label="Regenerate" icon={<RefreshCw className="size-4" />} onClick={props.onRegenerate} />
            <span className="mx-1 h-6 w-px bg-border" aria-hidden />
            <ToolbarButton label="Notes" icon={<FileText className="size-4" />} onClick={props.onGenerateNotes} />
            <ToolbarButton label="Flashcards" icon={<Layers className="size-4" />} onClick={props.onGenerateFlashcards} />
            <ToolbarButton label="Quiz" icon={<HelpCircle className="size-4" />} onClick={props.onCreateQuiz} />
            <ToolbarButton label="Export" icon={<Download className="size-4" />} onClick={props.onExport} />
            <span className="mx-1 h-6 w-px bg-border" aria-hidden />
            <Button
              size="sm"
              onClick={props.onOpenBulkAi}
              className="h-8 gap-1.5 rounded-lg px-2.5 text-xs font-medium"
            >
              <Sparkles className="size-3.5" />
              Bulk AI
              <ChevronDown className="size-3.5 opacity-60" />
            </Button>
            <ToolbarButton
              label="Delete"
              icon={<Trash2 className="size-4" />}
              onClick={props.onDelete}
              tone="danger"
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={props.onDismiss}
              className="ml-1 size-8 rounded-lg p-0"
              aria-label="Clear selection"
            >
              <X className="size-4" />
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ToolbarButton({
  label,
  icon,
  onClick,
  tone,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  tone?: "danger";
}) {
  const toneClass =
    tone === "danger"
      ? "text-destructive hover:bg-destructive/10 hover:text-destructive"
      : "text-foreground/80 hover:bg-muted hover:text-foreground";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${toneClass}`}
      aria-label={label}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
