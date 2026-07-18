/**
 * Interaction System — RouteFade
 *
 * Wraps the current route match's rendered subtree in a low-amplitude
 * fade so navigations feel continuous instead of white-flashing. The
 * key is `location.pathname` so every route change re-triggers the
 * animation on mount. Honors `prefers-reduced-motion` via the shared
 * `.motion-fx-fade` utility (see src/styles.css).
 *
 * Zero layout impact: renders a `<div>` that lives inside the shell
 * content column. Height comes from children, not from us.
 */
import { useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function RouteFade({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="motion-fx-fade">
      {children}
    </div>
  );
}
