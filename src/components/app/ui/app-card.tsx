import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * AppCard — the canonical premium surface for the authenticated workspace.
 *
 * Mirrors the marketing MarketingCard's visual language (soft border, layered
 * shadow, hover lift) but reads app-side tokens (`--card`, `--border`,
 * `--radius`, `--shadow-card`, `--ease-calm`) so it drops into dashboards,
 * classroom, exam-hub and profile without adopting the warm marketing palette.
 *
 * Consolidates the ~40 hand-rolled `rounded-2xl bg-card border p-*` blocks
 * scattered across app pages. Zero behavior change; visual delta is limited
 * to the lift/shadow interaction which is opt-in via `hoverLift`.
 */
export type AppCardProps = HTMLAttributes<HTMLDivElement> & {
  /** Padding preset. Defaults to `md`. */
  padding?: "none" | "sm" | "md" | "lg";
  /** Adds a shared translateY hover-lift + elevated shadow. */
  hoverLift?: boolean;
  /** Adds subtle backdrop-blur for glass surfaces (context panels, popovers). */
  glass?: boolean;
  /** Emphasizes the card as the primary hero surface of a section. */
  emphasis?: "default" | "raised" | "muted";
  as?: "div" | "article" | "section";
};

const PADDING = {
  none: "",
  sm: "p-3 sm:p-4",
  md: "p-5 sm:p-6",
  lg: "p-6 sm:p-8",
} as const;

const EMPHASIS = {
  default: "bg-card border-border/60 shadow-[var(--shadow-card,0_1px_2px_rgba(0,0,0,0.04))]",
  raised: "bg-card border-border/70 shadow-[var(--shadow-pop,0_18px_40px_-20px_rgba(15,23,42,0.18))]",
  muted: "bg-muted/40 border-border/50",
} as const;

export const AppCard = forwardRef<HTMLDivElement, AppCardProps>(
  function AppCard(
    { className, padding = "md", hoverLift, glass, emphasis = "default", as: As = "div", ...rest },
    ref,
  ) {
    return (
      <As
        ref={ref}
        className={cn(
          "rounded-2xl border transition-[transform,box-shadow] duration-[220ms] [transition-timing-function:var(--ease-calm)] motion-reduce:transition-none",
          EMPHASIS[emphasis],
          PADDING[padding],
          glass && "backdrop-blur-md supports-[backdrop-filter]:bg-card/70",
          hoverLift &&
            "hover:-translate-y-0.5 hover:shadow-[var(--shadow-pop,0_24px_48px_-24px_rgba(15,23,42,0.28))]",
          className,
        )}
        {...rest}
      />
    );
  },
);
