/**
 * Cross-feature integration adapters. A note becomes a first-class
 * learning object by advertising which surfaces it can flow into.
 * Each adapter is intentionally thin — the real wiring belongs in the
 * consuming feature (Flashcards, Quiz, etc.).
 */

import type { NoteId } from "../types";

export type IntegrationTarget =
  | "reader" | "infographics" | "flashcards" | "mind-maps"
  | "quiz" | "planner" | "exam-hub" | "mock-tests" | "learning-graph";

export interface IntegrationLink {
  target: IntegrationTarget;
  label: string;
  route: string;
  buildParams: (noteId: NoteId) => Record<string, string>;
}

export const INTEGRATIONS: readonly IntegrationLink[] = [
  { target: "reader",         label: "Open in Reader",          route: "/reader",       buildParams: (id) => ({ noteId: id }) },
  { target: "infographics",   label: "Generate Infographic",    route: "/infographics", buildParams: (id) => ({ from: "note", noteId: id }) },
  { target: "flashcards",     label: "Create Flashcards",       route: "/classroom/flashcards", buildParams: (id) => ({ noteId: id }) },
  { target: "mind-maps",      label: "Build Mind Map",          route: "/mind-maps",    buildParams: (id) => ({ noteId: id }) },
  { target: "quiz",           label: "Start Quiz",              route: "/classroom/quiz", buildParams: (id) => ({ noteId: id }) },
  { target: "planner",        label: "Add to Planner",          route: "/planner",      buildParams: (id) => ({ noteId: id }) },
  { target: "exam-hub",       label: "Add to Exam Hub",         route: "/exam-hub",     buildParams: (id) => ({ noteId: id }) },
  { target: "mock-tests",     label: "Practice in Mock Test",   route: "/exam-hub/mock-tests", buildParams: (id) => ({ noteId: id }) },
  { target: "learning-graph", label: "View in Learning Graph",  route: "/learning",     buildParams: (id) => ({ noteId: id }) },
] as const;
