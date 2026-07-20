/**
 * Mind Maps V4 — Accessibility helpers.
 *
 * Reduced-motion query, focus-ring styling constants, screen-reader
 * announcer, and keyboard-move helpers for the canvas.
 */

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

export function prefersHighContrast(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(prefers-contrast: more)").matches ?? false;
}

/** Announce a message to screen readers via a shared live region. */
export function announce(message: string, priority: "polite" | "assertive" = "polite") {
  if (typeof document === "undefined") return;
  const id = priority === "assertive" ? "mindmap-live-assertive" : "mindmap-live-polite";
  let region = document.getElementById(id);
  if (!region) {
    region = document.createElement("div");
    region.id = id;
    region.setAttribute("role", priority === "assertive" ? "alert" : "status");
    region.setAttribute("aria-live", priority);
    region.setAttribute("aria-atomic", "true");
    Object.assign(region.style, {
      position: "absolute",
      width: "1px",
      height: "1px",
      overflow: "hidden",
      clip: "rect(0 0 0 0)",
      whiteSpace: "nowrap",
    });
    document.body.appendChild(region);
  }
  // Force a re-announce even if the string didn't change
  region.textContent = "";
  requestAnimationFrame(() => {
    if (region) region.textContent = message;
  });
}

export type KeyMove = "up" | "down" | "left" | "right" | "in" | "out";

export function keyToMove(e: KeyboardEvent): KeyMove | null {
  switch (e.key) {
    case "ArrowUp":
      return "up";
    case "ArrowDown":
      return "down";
    case "ArrowLeft":
      return e.altKey ? "out" : "left";
    case "ArrowRight":
      return e.altKey ? "in" : "right";
    default:
      return null;
  }
}

/** Semantic label for a node used by screen readers. */
export function nodeAriaLabel(opts: {
  label: string;
  tag?: string | null;
  mastery?: string;
  childCount?: number;
  pyq?: boolean;
}): string {
  const bits = [opts.label];
  if (opts.tag) bits.push(opts.tag);
  if (opts.mastery) bits.push(`mastery ${opts.mastery}`);
  if (opts.pyq) bits.push("frequently tested");
  if (opts.childCount != null) bits.push(`${opts.childCount} child node${opts.childCount === 1 ? "" : "s"}`);
  return bits.join(", ");
}
