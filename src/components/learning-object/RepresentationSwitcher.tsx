/**
 * RepresentationSwitcher — horizontal switcher that jumps between the
 * representations of the same Learning Object without losing context.
 *
 * Purely presentational. The parent decides how to render each target
 * (a Study Workspace uses tabs; a standalone studio navigates).
 */
import { motion } from "framer-motion";

import { REPRESENTATIONS, REPRESENTATION_ORDER } from "@/lib/learning-object";
import type { LearningObject, RepresentationKind } from "@/lib/learning-object";
import { cn } from "@/lib/utils";

type Props = {
  object: LearningObject;
  active?: RepresentationKind;
  onSelect: (kind: RepresentationKind) => void;
  className?: string;
};

export function RepresentationSwitcher({ object, active, onSelect, className }: Props) {
  const map = new Map(object.representations.map((r) => [r.kind, r]));

  return (
    <div
      role="tablist"
      aria-label="Learning representations"
      className={cn(
        "flex items-center gap-1.5 overflow-x-auto no-scrollbar",
        "rounded-2xl bg-white border border-canvas-line/60 p-1.5",
        "shadow-[0_1px_2px_rgba(0,0,0,0.02)]",
        className,
      )}
    >
      {REPRESENTATION_ORDER.map((kind) => {
        const spec = REPRESENTATIONS[kind];
        const rep = map.get(kind);
        const isActive = active === kind;
        const missing = rep?.status === "missing";
        const Icon = spec.icon;
        return (
          <button
            key={kind}
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(kind)}
            className={cn(
              "group relative inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-all",
              isActive
                ? "bg-canvas-ink text-white shadow-sm"
                : missing
                  ? "text-canvas-ink/45 hover:text-canvas-ink hover:bg-canvas-bg"
                  : "text-canvas-ink/75 hover:text-canvas-ink hover:bg-canvas-bg",
            )}
            title={missing ? `${spec.label} — generate now` : spec.label}
          >
            <Icon className="size-3.5" aria-hidden />
            <span>{spec.short}</span>
            {rep?.count && rep.count > 0 ? (
              <span className={cn(
                "ml-0.5 text-[10.5px] tabular-nums",
                isActive ? "text-white/70" : "text-canvas-ink/45",
              )}>
                {rep.count}
              </span>
            ) : null}
            {missing ? (
              <motion.span
                aria-hidden
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="size-1.5 rounded-full bg-amber-400"
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
