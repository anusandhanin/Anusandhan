/**
 * RelatedRepresentations — compact panel that lists every available
 * representation of a Learning Object with its status. Missing ones
 * expose a "Generate now" affordance.
 */
import { Check, Sparkles } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { REPRESENTATIONS } from "@/lib/learning-object";
import type { LearningObject, RepresentationKind } from "@/lib/learning-object";
import { cn } from "@/lib/utils";

type Props = {
  object: LearningObject;
  onGenerate?: (kind: RepresentationKind) => void;
  className?: string;
  title?: string;
};

export function RelatedRepresentations({ object, onGenerate, className, title = "Available learning assets" }: Props) {
  return (
    <section className={cn(
      "rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-5",
      className,
    )}>
      <div className="text-[11px] font-semibold tracking-wider uppercase text-canvas-ink/55 mb-3">
        {title}
      </div>
      <ul className="grid gap-1.5">
        {object.representations.map((rep) => {
          const spec = REPRESENTATIONS[rep.kind];
          const Icon = spec.icon;
          const ready = rep.status === "ready";
          return (
            <li key={rep.kind}>
              <div className="flex items-center gap-2 rounded-lg border border-canvas-line/50 px-2.5 py-2">
                <span className={cn(
                  "inline-grid size-7 place-items-center rounded-lg",
                  ready ? "bg-emerald-50 text-emerald-700" : "bg-canvas-bg text-canvas-ink/45",
                )}>
                  <Icon className="size-3.5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-medium text-canvas-ink truncate">{spec.label}</div>
                  <div className="text-[11px] text-canvas-ink/55">
                    {ready ? (rep.count && rep.count > 1 ? `${rep.count} items` : "Ready") : "Not yet created"}
                  </div>
                </div>
                {ready ? (
                  rep.href ? (
                    <Link to={rep.href} className="text-[11.5px] font-medium text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1">
                      Open <Check className="size-3" aria-hidden />
                    </Link>
                  ) : (
                    <span className="text-[11.5px] text-canvas-ink/45">Ready</span>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => onGenerate?.(rep.kind)}
                    className="text-[11.5px] font-medium text-canvas-ink/80 hover:text-canvas-ink inline-flex items-center gap-1"
                  >
                    <Sparkles className="size-3" aria-hidden /> Generate
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
