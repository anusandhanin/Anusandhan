/**
 * Chip — a small pill for status / tags. Uses the Home accent palette
 * (--a-*) so authenticated pages inherit the same personality colors.
 */
import type { HTMLAttributes } from "react";

export type ChipTone =
  | "neutral"
  | "lime" | "orange" | "cyan" | "blue"
  | "coral" | "yellow" | "emerald" | "indigo" | "lavender";

const TONES: Record<ChipTone, string> = {
  neutral:  "bg-canvas-bg-alt text-canvas-ink/75",
  lime:     "bg-a-lime/25 text-a-lime-ink",
  orange:   "bg-a-orange/25 text-a-orange-ink",
  cyan:     "bg-a-cyan/25 text-a-cyan-ink",
  blue:     "bg-a-blue/15 text-a-blue",
  coral:    "bg-a-coral/25 text-a-coral-ink",
  yellow:   "bg-a-yellow/35 text-a-yellow-ink",
  emerald:  "bg-a-emerald/25 text-a-emerald-ink",
  indigo:   "bg-a-indigo/15 text-a-indigo",
  lavender: "bg-a-lavender/35 text-canvas-ink/80",
};

export function Chip({
  tone = "neutral",
  className = "",
  children,
  ...p
}: HTMLAttributes<HTMLSpanElement> & { tone?: ChipTone }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${TONES[tone]} ${className}`}
      {...p}
    >
      {children}
    </span>
  );
}
