/**
 * ActionCard — the RARE bordered card. Use only for a primary action
 * surface (hero CTA panels, interactive learning launchers). Never
 * wrap ordinary content in this. Never nest one inside another.
 */
import type { HTMLAttributes, ReactNode } from "react";

export function ActionCard({
  className = "",
  children,
  ...p
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div
      className={`rounded-[28px] bg-white/80 backdrop-blur-sm ring-1 ring-canvas-hairline shadow-[0_1px_2px_oklch(0_0_0/0.04)] p-6 sm:p-8 ${className}`}
      {...p}
    >
      {children}
    </div>
  );
}
