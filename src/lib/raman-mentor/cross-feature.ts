// Raman Mentor — Cross-feature awareness.
//
// Reads the current surface context (Reader / Notes / Flashcards /
// Quiz / Mind Maps / Planner / Mocks) via the existing context bus and
// exposes a single normalized snapshot for the reasoning engine.

import { getContext, type UniversalContext } from "@/lib/raman-everywhere/context-bus";

export type SurfaceKind =
  | "reader" | "notes" | "flashcards" | "quiz"
  | "mindmap" | "planner" | "mock" | "dashboard" | "raman" | "other";

export type SurfaceSnapshot = {
  surface: SurfaceKind;
  subject?: string;
  chapter?: string;
  concept?: string;
  title?: string;
  href?: string;
  selection?: string;
  extras: Record<string, unknown>;
};

const ROUTE_HINTS: Array<[RegExp, SurfaceKind]> = [
  [/\/reader|\/classroom\/[^/]+$/i, "reader"],
  [/\/notes/i, "notes"],
  [/\/flashcards/i, "flashcards"],
  [/\/quiz/i, "quiz"],
  [/\/mind-?maps?/i, "mindmap"],
  [/\/planner|study-plan/i, "planner"],
  [/\/mock/i, "mock"],
  [/\/dashboard|\/classroom$/i, "dashboard"],
  [/\/ask-raman|\/raman/i, "raman"],
];

function detectSurface(href?: string): SurfaceKind {
  if (!href) return "other";
  for (const [re, kind] of ROUTE_HINTS) if (re.test(href)) return kind;
  return "other";
}

export function currentSurface(ctx?: UniversalContext | null): SurfaceSnapshot {
  const c = ctx ?? (typeof window !== "undefined" ? getContext() : null);
  const href = c?.pathname ?? (typeof window !== "undefined" ? window.location.pathname : undefined);
  const surface = (c?.surface as SurfaceKind | undefined) ?? detectSurface(href);
  return {
    surface,
    subject: c?.subject,
    chapter: c?.chapter?.title,
    concept: c?.concept?.title,
    title: c?.document?.title ?? c?.mock?.title,
    href,
    selection: c?.selection,
    extras: {
      exam: c?.exam,
      documentId: c?.document?.id,
      mockId: c?.mock?.id,
      pyq: c?.pyq,
      revisionSessionId: c?.revisionSessionId,
      goal: c?.goal,
    },
  };
}

/** Short human-readable phrase like "reading Thermodynamics · Chapter 3". */
export function surfaceNarrative(s: SurfaceSnapshot): string {
  const verbs: Record<SurfaceKind, string> = {
    reader: "reading", notes: "working in notes on", flashcards: "reviewing flashcards for",
    quiz: "taking a quiz on", mindmap: "mapping", planner: "planning",
    mock: "attempting a mock on", dashboard: "on the dashboard",
    raman: "chatting about", other: "studying",
  };
  const bits = [s.chapter ?? s.title ?? s.concept, s.subject].filter(Boolean).join(" · ");
  return bits ? `${verbs[s.surface]} ${bits}` : verbs[s.surface];
}
