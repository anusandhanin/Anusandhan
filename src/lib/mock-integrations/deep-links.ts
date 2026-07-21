// Phase 7 — Deep-link builder for MockInsight recommendations.
// Pure functions that map insight/action objects onto existing app routes.
// No new routes, no new state — every target already exists in the app.

import type { RecommendedAction } from "@/components/mock-tests/studio/review/insight-engine";

export type MockDeepLink = {
  to: string;
  search?: Record<string, string>;
  label: string;
};

export function deepLinkForAction(action: RecommendedAction): MockDeepLink {
  switch (action.destination) {
    case "create":
      return { to: "/ai/mock-tests", search: { section: "create" }, label: action.title };
    case "library":
      return { to: "/ai/mock-tests", search: { section: "library" }, label: action.title };
    case "pyq":
      return { to: "/pyqs", label: action.title };
    case "notes":
      return { to: "/notes/workspace", label: action.title };
    case "flashcards":
      return { to: "/ai/smart-flashcards", label: action.title };
    case "mindmap":
      return { to: "/mind-maps", label: action.title };
    case "runner":
      return { to: "/ai/mock-tests", search: { section: "mocks" }, label: action.title };
  }
}

export function deepLinkForWeakTopic(topic: string): MockDeepLink {
  return {
    to: "/classroom",
    search: { focus: topic },
    label: `Study ${topic} in Classroom`,
  };
}

export function deepLinkForRevision(topic: string): MockDeepLink {
  return { to: "/notes/workspace", search: { topic }, label: `Revise ${topic}` };
}

export function deepLinkForFlashcards(topic: string): MockDeepLink {
  return { to: "/ai/smart-flashcards", search: { topic }, label: `Flashcards: ${topic}` };
}

export function deepLinkForAdaptive(): MockDeepLink {
  return {
    to: "/ai/mock-tests",
    search: { section: "create", intent: "adaptive" },
    label: "Adaptive practice",
  };
}
