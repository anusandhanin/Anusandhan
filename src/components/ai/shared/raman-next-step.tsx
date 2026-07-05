// RamanNextStep — the single dominant "what to do next" affordance shown
// at the end of a Raman turn. Purely presentational; wire it up by passing
// a chosen next action from existing recommendation logic. No prompt/logic
// changes required to adopt this primitive.

import { Link } from "@tanstack/react-router";
import { ArrowRight, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

export type RamanNextStepAction = {
  /** Short imperative label, e.g. "Take a 5-question quiz". */
  label: string;
  /** Optional one-line rationale from Raman. */
  reason?: string;
  /** Optional emoji or lucide icon node. String is rendered as text. */
  icon?: ReactNode | string;
  /** Router destination. Prefer `to` over `onClick` when navigating. */
  to?: string;
  params?: Record<string, string>;
  onClick?: () => void;
};

export type RamanNextStepProps = {
  action: RamanNextStepAction;
  /** Secondary quiet actions — max 2. Rendered as small text buttons. */
  alternatives?: { label: string; to?: string; onClick?: () => void }[];
  /** Optional short caption above the CTA. */
  hint?: string;
  className?: string;
};

/**
 * One dominant CTA + up to two quiet alternatives. Keeps the "what next?"
 * question always answered without cluttering the transcript with tool
 * choices. Use once per Raman turn, at the very end of the message.
 */
export function RamanNextStep({
  action,
  alternatives = [],
  hint,
  className,
}: RamanNextStepProps) {
  const iconNode =
    typeof action.icon === "string" ? (
      <span aria-hidden className="text-base leading-none">{action.icon}</span>
    ) : (
      action.icon ?? <Sparkles className="size-4" aria-hidden />
    );

  const inner = (
    <span className="flex items-center gap-3 min-w-0">
      <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary shrink-0">
        {iconNode}
      </span>
      <span className="flex-1 min-w-0 text-left">
        <span className="block text-[13px] font-semibold text-foreground truncate">
          {action.label}
        </span>
        {action.reason && (
          <span className="block text-[11px] text-muted-foreground line-clamp-1">
            {action.reason}
          </span>
        )}
      </span>
      <ArrowRight className="size-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition" aria-hidden />
    </span>
  );

  const shell =
    "group block w-full rounded-2xl border border-border/60 bg-card/70 backdrop-blur px-3 py-2.5 hover:border-primary/40 hover:bg-card transition";

  const cta = action.to ? (
    <Link to={action.to as any} params={action.params as any} className={shell}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={action.onClick} className={shell}>
      {inner}
    </button>
  );

  return (
    <div className={`mt-4 ${className ?? ""}`}>
      {hint && (
        <div className="mb-1.5 px-0.5 text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">
          {hint}
        </div>
      )}
      {cta}
      {alternatives.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-0.5">
          <span className="text-[11px] text-muted-foreground">or</span>
          {alternatives.slice(0, 2).map((alt, i) =>
            alt.to ? (
              <Link
                key={i}
                to={alt.to as any}
                className="text-[12px] font-medium text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
              >
                {alt.label}
              </Link>
            ) : (
              <button
                key={i}
                type="button"
                onClick={alt.onClick}
                className="text-[12px] font-medium text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
              >
                {alt.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Reading-comfort wrapper for Raman replies. Constrains measure, tunes
 * leading and rhythm so long answers feel like a teacher's explanation
 * rather than a chat bubble. Drop around existing markdown views.
 */
export function RamanReadingSurface({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={
        "mx-auto max-w-[68ch] text-[15px] leading-[1.75] text-foreground/90 " +
        "[&_p]:my-3 [&_h1]:mt-6 [&_h2]:mt-5 [&_h3]:mt-4 " +
        "[&_h1]:font-heading [&_h2]:font-heading [&_h3]:font-heading " +
        "[&_ul]:my-3 [&_ol]:my-3 [&_li]:my-1 " +
        (className ?? "")
      }
    >
      {children}
    </div>
  );
}
