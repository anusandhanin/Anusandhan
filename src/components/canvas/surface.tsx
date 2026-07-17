/**
 * Surface — a borderless "one canvas" wrapper. No shadow, no border.
 * Use for grouping content that reads as a unit. If you catch yourself
 * wanting a border, reach for whitespace or a <SoftDivider /> instead.
 */
import type { HTMLAttributes, ReactNode } from "react";

type Tone = "plain" | "tinted";

export function Surface({
  tone = "plain",
  className = "",
  children,
  ...p
}: HTMLAttributes<HTMLDivElement> & { tone?: Tone; children: ReactNode }) {
  const base =
    tone === "tinted"
      ? "bg-canvas-bg-alt/60 rounded-[24px] p-5 sm:p-6"
      : "";
  return (
    <div className={`${base} ${className}`} {...p}>
      {children}
    </div>
  );
}
