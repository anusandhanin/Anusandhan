import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * MarketingCard — the canonical premium surface for marketing / home surfaces.
 *
 * Consolidates the `rounded-[Npx] bg-white border border-black/5 shadow-[...]`
 * pattern that was hand-rolled across ~10 marketing components. Backed by the
 * `mk-card` utility in src/styles.css and (optionally) the `mk-lift` hover
 * elevation. Radius is exposed as a per-instance CSS var so sections can vary
 * their corner style without a new class.
 */
export type MarketingCardProps = HTMLAttributes<HTMLDivElement> & {
  /** Corner radius in px. Defaults to the token --marketing-radius. */
  radius?: number;
  /** Adds the shared hover-lift (translateY + elevated shadow). */
  hoverLift?: boolean;
  /** Optional warm-tint background (uses --warm-bg-2). */
  tinted?: boolean;
  as?: "div" | "article" | "section" | "li";
};

export const MarketingCard = forwardRef<HTMLDivElement, MarketingCardProps>(
  function MarketingCard(
    { className, radius, hoverLift, tinted, as: As = "div", style, children, ...rest },
    ref,
  ) {
    return (
      <As
        ref={ref as never}
        className={cn("mk-card", hoverLift && "mk-lift", className)}
        style={{
          ...(radius ? { borderRadius: `${radius}px` } : null),
          ...(tinted ? { background: "var(--warm-bg-2)" } : null),
          ...style,
        }}
        {...rest}
      >
        {children}
      </As>
    );
  },
);
