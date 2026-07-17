/**
 * Eyebrow — the small uppercase label that opens every Section.
 * Sits above headings, sets rhythm without borders.
 */
import type { HTMLAttributes } from "react";

export function Eyebrow({ className = "", ...p }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={`text-[11px] font-semibold uppercase tracking-[0.14em] text-canvas-ink/55 ${className}`}
      {...p}
    />
  );
}
