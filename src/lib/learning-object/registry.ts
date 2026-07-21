/**
 * Representation registry — labels, icons, and routes for each kind.
 * Keep in sync with the Study Workspace tabs so switching feels seamless.
 */
import {
  BookOpen, Layers, HelpCircle, Network, Image as ImageIcon,
  Target, Sigma, RotateCcw, ScrollText, Sparkles,
  type LucideIcon,
} from "lucide-react";

import type { RepresentationKind } from "./types";

export interface RepresentationSpec {
  kind: RepresentationKind;
  label: string;
  short: string;
  icon: LucideIcon;
  /** Tab id inside the Study Workspace, if applicable. */
  tab?:
    | "overview" | "reading" | "revision" | "flashcards" | "quiz"
    | "mindmap" | "infographic" | "practice" | "raman" | "history";
  /** Standalone route for surfaces outside a note context. */
  route?: string;
}

export const REPRESENTATIONS: Record<RepresentationKind, RepresentationSpec> = {
  note:        { kind: "note",        label: "Study Notes",   short: "Notes",       icon: BookOpen,   tab: "reading" },
  flashcards:  { kind: "flashcards",  label: "Flashcards",    short: "Cards",       icon: Layers,     tab: "flashcards", route: "/flashcards" },
  quiz:        { kind: "quiz",        label: "Quiz",          short: "Quiz",        icon: HelpCircle, tab: "quiz" },
  mindmap:     { kind: "mindmap",     label: "Mind Map",      short: "Map",         icon: Network,    tab: "mindmap",   route: "/ai/mind-maps" },
  infographic: { kind: "infographic", label: "Infographic",   short: "Visual",      icon: ImageIcon,  tab: "infographic", route: "/ai/infographics" },
  practice:    { kind: "practice",    label: "Practice",      short: "Practice",    icon: Target,     tab: "practice" },
  formula:     { kind: "formula",     label: "Formula Sheet", short: "Formulas",    icon: Sigma,      tab: "reading" },
  revision:    { kind: "revision",    label: "Revision",      short: "Revise",      icon: RotateCcw,  tab: "revision" },
  pyq:         { kind: "pyq",         label: "PYQs",          short: "PYQ",         icon: ScrollText, tab: "practice" },
  raman:       { kind: "raman",       label: "Ask Raman",     short: "Raman",       icon: Sparkles,   tab: "raman",    route: "/ask-raman" },
};

export const REPRESENTATION_ORDER: RepresentationKind[] = [
  "note", "flashcards", "quiz", "mindmap", "infographic",
  "practice", "formula", "revision", "pyq", "raman",
];
