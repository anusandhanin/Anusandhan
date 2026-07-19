/**
 * Phase 5 — Interactive Infographics.
 *
 * Shared contracts for turning a static infographic into an interactive
 * learning experience. No React, no editor imports. Every subsystem
 * (canvas, walkthrough, quiz, timeline, animation, knowledge graph,
 * mastery overlay, story, compare, exam lens, memory hooks) speaks in
 * these types.
 */

import type { InfographicArtifact } from "../../learning/artifact";

// ────────────────────────────────────────────────────────────────────────────
// Nodes — every interactive element on the canvas is one of these.
// ────────────────────────────────────────────────────────────────────────────

export type InteractiveNodeKind =
  | "concept"
  | "process-step"
  | "formula"
  | "diagram-label"
  | "comparison-row"
  | "timeline-event"
  | "organ"
  | "algorithm-step"
  | "definition"
  | "example"
  | "callout";

export interface InteractiveNode {
  id: string;
  /** Block/section id inside the underlying infographic document. */
  blockId: string;
  kind: InteractiveNodeKind;
  label: string;
  /** Free-form details revealed on click. Rendered as markdown-lite. */
  detail?: string;
  /** Concepts this node covers (learning graph refs). */
  conceptIds?: string[];
  /** Ordering hint for walkthrough / timeline. */
  order?: number;
  /** Optional child nodes for progressive reveal. */
  children?: InteractiveNode[];
  /** Static metadata surfaced in side panels. */
  meta?: {
    prerequisites?: string[];
    formula?: FormulaMetadata;
    exam?: string[];
    tags?: string[];
  };
}

export interface FormulaMetadata {
  expression: string;
  variables?: Array<{ symbol: string; meaning: string; unit?: string }>;
  siUnits?: string;
  dimensional?: string;
  derivation?: string;
  tricks?: string[];
  commonMistakes?: string[];
  pyqRefs?: string[];
}

// ────────────────────────────────────────────────────────────────────────────
// Study modes
// ────────────────────────────────────────────────────────────────────────────

export type StudyMode =
  | "explore"
  | "learn"
  | "revise"
  | "test"
  | "teach"
  | "presentation";

export type RevealMode =
  | "all-visible"
  | "hide-labels"
  | "one-at-a-time"
  | "walkthrough"
  | "exam-hidden"
  | "self-test";

export type DetailLevel =
  | "beginner"
  | "school"
  | "undergraduate"
  | "competitive"
  | "expert";

// ────────────────────────────────────────────────────────────────────────────
// Session state — a lightweight, serializable snapshot the UI can persist.
// ────────────────────────────────────────────────────────────────────────────

export interface InteractiveSession {
  artifactId: string;
  mode: StudyMode;
  reveal: RevealMode;
  detail: DetailLevel;
  exposedNodeIds: Set<string> | string[];
  currentNodeId?: string;
  quizScores: Record<string, number>;
  startedAt: string;
  updatedAt: string;
  durationSec: number;
}

export function createSession(artifact: InfographicArtifact): InteractiveSession {
  const now = new Date().toISOString();
  return {
    artifactId: artifact.id,
    mode: "explore",
    reveal: "all-visible",
    detail: "competitive",
    exposedNodeIds: [],
    quizScores: {},
    startedAt: now,
    updatedAt: now,
    durationSec: 0,
  };
}
