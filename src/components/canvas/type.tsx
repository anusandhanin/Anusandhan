/**
 * Canvas typography — the ONLY four text levels in authenticated pages.
 * Display · Heading · Body · Caption. No new heading utilities elsewhere.
 */
import { type ElementType, type HTMLAttributes } from "react";

type P<T extends ElementType = "p"> = HTMLAttributes<HTMLElement> & { as?: T };

export function Display({ as: Tag = "h1", className = "", ...p }: P) {
  const T = Tag as ElementType;
  return (
    <T
      className={`font-heading font-extrabold tracking-[-0.03em] leading-[1.02] text-canvas-ink text-[clamp(2rem,5vw,3.2rem)] text-balance ${className}`}
      {...p}
    />
  );
}

export function Heading({ as: Tag = "h2", className = "", ...p }: P) {
  const T = Tag as ElementType;
  return (
    <T
      className={`font-heading font-bold tracking-[-0.02em] leading-[1.15] text-canvas-ink text-[clamp(1.15rem,2.2vw,1.5rem)] text-balance ${className}`}
      {...p}
    />
  );
}

export function Body({ as: Tag = "p", className = "", ...p }: P) {
  const T = Tag as ElementType;
  return (
    <T
      className={`font-body text-[15px] leading-[1.55] text-canvas-ink/85 ${className}`}
      {...p}
    />
  );
}

export function Caption({ as: Tag = "span", className = "", ...p }: P) {
  const T = Tag as ElementType;
  return (
    <T
      className={`font-body text-[12px] leading-[1.5] text-canvas-ink/60 ${className}`}
      {...p}
    />
  );
}
