import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * SectionHeader — the canonical eyebrow + headline + lede block that opens
 * every marketing section. Consolidates the repeated pattern from Comparison,
 * FAQ, Feature Showcase, How It Works, Student Stories, and Pricing.
 */
export type SectionHeaderProps = {
  eyebrow?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  align?: "left" | "center";
  className?: string;
  actions?: ReactNode;
};

export function SectionHeader({
  eyebrow, title, lede, align = "center", className, actions,
}: SectionHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4",
        align === "center" ? "items-center text-center mx-auto max-w-3xl" : "items-start text-left",
        className,
      )}
    >
      {eyebrow ? <span className="mk-eyebrow">{eyebrow}</span> : null}
      <h2 className="mk-h2">{title}</h2>
      {lede ? (
        <p
          className="text-[15px] md:text-base leading-relaxed"
          style={{ color: "color-mix(in oklab, var(--warm-ink) 70%, transparent)" }}
        >
          {lede}
        </p>
      ) : null}
      {actions ? <div className="flex flex-wrap items-center gap-3 pt-2">{actions}</div> : null}
    </header>
  );
}
