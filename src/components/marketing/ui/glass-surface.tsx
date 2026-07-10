import { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * GlassSurface — the canonical translucent surface for navs / floating panels.
 *
 * Replaces hand-rolled `bg-white/NN backdrop-blur-xl border-black/5 shadow-[...]`
 * spans across the marketing floating nav and a few interior panels. Tone maps
 * to opacity + blur intensity; all values reference existing tokens.
 */
export type GlassSurfaceProps = HTMLAttributes<HTMLDivElement> & {
  tone?: "light" | "heavy";
  as?: "div" | "nav" | "header" | "aside" | "section";
};

const TONE = {
  light: { bg: "oklch(1 0 0 / 0.65)", blur: "16px" },
  heavy: { bg: "oklch(1 0 0 / 0.85)", blur: "24px" },
} as const;

export const GlassSurface = forwardRef<HTMLDivElement, GlassSurfaceProps>(
  function GlassSurface(
    { className, tone = "heavy", as: As = "div", style, children, ...rest },
    ref,
  ) {
    const t = TONE[tone];
    return (
      <As
        ref={ref as never}
        className={cn(
          "rounded-full border border-black/5",
          className,
        )}
        style={{
          background: t.bg,
          backdropFilter: `blur(${t.blur}) saturate(140%)`,
          boxShadow: "var(--mk-shadow-2)",
          ...style,
        }}
        {...rest}
      >
        {children}
      </As>
    );
  },
);
