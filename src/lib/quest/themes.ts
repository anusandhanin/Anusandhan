/**
 * Raman Quest — themes.
 *
 * Subject → visual identity. Same engine, different atmosphere. Uses
 * existing accent tokens; no new colors are introduced.
 */
import {
  Atom, FlaskConical, Landmark, Globe2, Sigma, Terminal, Leaf, Sparkles,
  type LucideIcon,
} from "lucide-react";

export type QuestTheme = {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Tailwind class for accent glow (uses existing tokens). */
  accentClass: string;
  /** Backdrop wash for the map surface. */
  backdropClass: string;
  /** One-word world name that Raman uses in copy. */
  world: string;
};

const THEMES: Record<string, QuestTheme> = {
  biology: {
    id: "biology", label: "Research Lab", icon: Leaf, world: "Research Lab",
    accentClass: "text-emerald-500",
    backdropClass: "bg-gradient-to-b from-emerald-500/5 via-transparent to-transparent",
  },
  physics: {
    id: "physics", label: "Innovation Center", icon: Atom, world: "Innovation Center",
    accentClass: "text-sky-500",
    backdropClass: "bg-gradient-to-b from-sky-500/5 via-transparent to-transparent",
  },
  chemistry: {
    id: "chemistry", label: "Molecular Lab", icon: FlaskConical, world: "Molecular Lab",
    accentClass: "text-violet-500",
    backdropClass: "bg-gradient-to-b from-violet-500/5 via-transparent to-transparent",
  },
  history: {
    id: "history", label: "Civilization Archive", icon: Landmark, world: "Civilization Archive",
    accentClass: "text-amber-500",
    backdropClass: "bg-gradient-to-b from-amber-500/5 via-transparent to-transparent",
  },
  geography: {
    id: "geography", label: "Expedition", icon: Globe2, world: "Expedition",
    accentClass: "text-teal-500",
    backdropClass: "bg-gradient-to-b from-teal-500/5 via-transparent to-transparent",
  },
  mathematics: {
    id: "mathematics", label: "Logic Workshop", icon: Sigma, world: "Logic Workshop",
    accentClass: "text-indigo-500",
    backdropClass: "bg-gradient-to-b from-indigo-500/5 via-transparent to-transparent",
  },
  programming: {
    id: "programming", label: "Code Terminal", icon: Terminal, world: "Code Terminal",
    accentClass: "text-rose-500",
    backdropClass: "bg-gradient-to-b from-rose-500/5 via-transparent to-transparent",
  },
  default: {
    id: "default", label: "Quest", icon: Sparkles, world: "Quest",
    accentClass: "text-primary",
    backdropClass: "bg-gradient-to-b from-primary/5 via-transparent to-transparent",
  },
};

export function themeForSubject(subject?: string | null): QuestTheme {
  if (!subject) return THEMES.default;
  const s = subject.toLowerCase();
  if (s.includes("bio")) return THEMES.biology;
  if (s.includes("phys")) return THEMES.physics;
  if (s.includes("chem")) return THEMES.chemistry;
  if (s.includes("hist")) return THEMES.history;
  if (s.includes("geo")) return THEMES.geography;
  if (s.includes("math")) return THEMES.mathematics;
  if (s.includes("code") || s.includes("program") || s.includes("comp")) return THEMES.programming;
  return THEMES.default;
}
