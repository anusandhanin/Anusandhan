import type { LucideIcon } from "lucide-react";
import {
  ListChecks, Sparkles, Highlighter, Map, Layers, RotateCcw, Brain,
  ClipboardList, BookOpen, Timer, Lightbulb, Network,
} from "lucide-react";
import type { WorkspaceMode } from "./use-workspace-mode";

export type AdaptiveAction = {
  id: string;
  label: string;
  icon: LucideIcon;
  run: () => void;
};

export type AdaptiveActionMap = {
  quiz: () => void;
  explain: () => void;
  highlight: () => void;
  askRaman: () => void;
  mindMap: () => void;
  flashcards: () => void;
  revise: () => void;
  summarize: () => void;
};

const MAX_VISIBLE = 5;

/**
 * Phase E — AdaptiveToolbarResolver.
 * Returns a mode-appropriate ordered list of actions capped at MAX_VISIBLE
 * visible; the rest live in overflow.
 */
export function resolveAdaptiveToolbar(mode: WorkspaceMode, a: AdaptiveActionMap): {
  visible: AdaptiveAction[]; overflow: AdaptiveAction[];
} {
  const readingSet: AdaptiveAction[] = [
    { id: "quiz",      label: "Quiz me",   icon: ListChecks,  run: a.quiz },
    { id: "explain",   label: "Explain",   icon: Lightbulb,   run: a.explain },
    { id: "highlight", label: "Highlight", icon: Highlighter, run: a.highlight },
    { id: "ask",       label: "Ask Raman", icon: Sparkles,    run: a.askRaman },
    { id: "map",       label: "Mind Map",  icon: Map,         run: a.mindMap },
    { id: "cards",     label: "Flashcards",icon: Layers,      run: a.flashcards },
  ];
  const revisionSet: AdaptiveAction[] = [
    { id: "revise", label: "Revise",       icon: RotateCcw,      run: a.revise },
    { id: "recall", label: "Recall",       icon: Brain,          run: a.quiz },
    { id: "mem",    label: "Memory test",  icon: ClipboardList,  run: a.quiz },
    { id: "cards",  label: "Flashcards",   icon: Layers,         run: a.flashcards },
    { id: "weak",   label: "Weak topics",  icon: Highlighter,    run: a.revise },
  ];
  const practiceSet: AdaptiveAction[] = [
    { id: "pyq",     label: "PYQs",         icon: BookOpen,     run: a.quiz },
    { id: "mock",   label: "Mock qns",      icon: ClipboardList, run: a.quiz },
    { id: "timed",  label: "Timed drill",   icon: Timer,        run: a.quiz },
    { id: "sol",    label: "Solutions",     icon: Lightbulb,    run: a.explain },
    { id: "cards",  label: "Flashcards",    icon: Layers,       run: a.flashcards },
  ];
  const deepSet: AdaptiveAction[] = [
    { id: "analogy", label: "Analogies",     icon: Lightbulb, run: a.explain },
    { id: "visual",  label: "Visual",        icon: Map,       run: a.mindMap },
    { id: "graph",   label: "Concept graph", icon: Network,   run: a.mindMap },
    { id: "ask",     label: "Ask Raman",     icon: Sparkles,  run: a.askRaman },
    { id: "miscon",  label: "Misconceptions",icon: Brain,     run: a.explain },
  ];

  const all =
    mode === "revision" ? revisionSet :
    mode === "practice" ? practiceSet :
    mode === "deep"     ? deepSet     :
    readingSet;

  return {
    visible: all.slice(0, MAX_VISIBLE),
    overflow: all.slice(MAX_VISIBLE),
  };
}
