/**
 * Mind Maps V3 — Quick Study Actions grid.
 *
 * Uses the existing hub-links helper so a node context can jump into
 * every learning surface (Notes, Flashcards, Quiz, Infographic, Raman,
 * Practice). Each action carries the node's title as `seed` so the
 * target screen preserves context.
 */
import * as React from "react";
import { Link } from "@tanstack/react-router";
import { hubLinksFor, type HubContext, type HubTarget } from "@/lib/mind-maps/v3/hub-links";

const PRIORITY: HubTarget[] = [
  "notes",
  "flashcards",
  "quiz",
  "infographics",
  "raman",
  "revision-queue",
];

export function QuickActionsGrid({ context }: { context: HubContext }) {
  const links = React.useMemo(
    () => hubLinksFor(context).filter((l) => PRIORITY.includes(l.target))
      .sort((a, b) => PRIORITY.indexOf(a.target) - PRIORITY.indexOf(b.target)),
    [context],
  );

  return (
    <ul className="grid grid-cols-2 gap-2" aria-label="Study actions">
      {links.map((l) => (
        <li key={l.target}>
          <Link
            to={l.href}
            className="flex flex-col items-start gap-1 rounded-xl border border-border/60 bg-card px-3 py-3 hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
          >
            <span className="text-lg leading-none" aria-hidden>{l.icon}</span>
            <span className="text-xs font-medium text-foreground text-left leading-tight">
              {l.label}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
