/**
 * Cross-surface integration adapters.
 *
 * Every other Anusandhan feature (Reader, Notes, Flashcards, Quiz,
 * Mind Maps, Study Planner, Mock Tests, Exam Hub) implements an adapter
 * and registers it here. Infographic UI never imports those features
 * directly — it only knows the adapter shapes.
 *
 * Adapters are optional; missing ones degrade gracefully.
 */

import type { InfographicArtifact, LearningResourceRef } from "../learning/artifact";

// ────────────────────────────────────────────────────────────────────────────
// Common
// ────────────────────────────────────────────────────────────────────────────

export interface AdapterContext {
  userId?: string;
  exam?: string;
  language?: string;
}

export interface AdapterResult<T = unknown> {
  ref: LearningResourceRef;
  payload?: T;
}

// ────────────────────────────────────────────────────────────────────────────
// Notes ↔ Infographic
// ────────────────────────────────────────────────────────────────────────────

export interface NotesAdapter {
  createFromInfographic(a: InfographicArtifact, ctx: AdapterContext): Promise<AdapterResult>;
  importIntoInfographic?(noteId: string, ctx: AdapterContext): Promise<Partial<InfographicArtifact>>;
}

// ────────────────────────────────────────────────────────────────────────────
// Flashcards
// ────────────────────────────────────────────────────────────────────────────

export interface FlashcardsAdapter {
  createDeckFromInfographic(a: InfographicArtifact, ctx: AdapterContext): Promise<AdapterResult>;
  createFromSelection?(a: InfographicArtifact, blockIds: string[], ctx: AdapterContext): Promise<AdapterResult>;
}

// ────────────────────────────────────────────────────────────────────────────
// Quiz
// ────────────────────────────────────────────────────────────────────────────

export type QuizFormat = "mcq" | "true-false" | "match" | "fill-blank" | "short" | "case" | "diagram";

export interface QuizAdapter {
  generate(a: InfographicArtifact, formats: QuizFormat[], ctx: AdapterContext): Promise<AdapterResult>;
}

// ────────────────────────────────────────────────────────────────────────────
// Mind Map (bidirectional)
// ────────────────────────────────────────────────────────────────────────────

export interface MindMapAdapter {
  fromInfographic(a: InfographicArtifact, ctx: AdapterContext): Promise<AdapterResult>;
  toInfographic?(mindMapId: string, ctx: AdapterContext): Promise<Partial<InfographicArtifact>>;
}

// ────────────────────────────────────────────────────────────────────────────
// Reader
// ────────────────────────────────────────────────────────────────────────────

export interface ReaderImportPayload {
  docId: string;
  chapterId?: string;
  headings: string[];
  images?: string[];
  highlights?: string[];
  notes?: string[];
}

export interface ReaderAdapter {
  buildInfographicSeedFromReader(payload: ReaderImportPayload, ctx: AdapterContext): Promise<Partial<InfographicArtifact>>;
}

// ────────────────────────────────────────────────────────────────────────────
// Study Planner
// ────────────────────────────────────────────────────────────────────────────

export interface PlannerSuggestion {
  when: string; // ISO
  kind: "review" | "quiz" | "flashcards" | "mock";
  title: string;
}

export interface PlannerAdapter {
  suggestSchedule(a: InfographicArtifact, ctx: AdapterContext): PlannerSuggestion[];
  enroll?(a: InfographicArtifact, suggestions: PlannerSuggestion[], ctx: AdapterContext): Promise<void>;
}

// ────────────────────────────────────────────────────────────────────────────
// Mock Tests / Exam Hub
// ────────────────────────────────────────────────────────────────────────────

export interface MockAdapter {
  recommendPYQs(a: InfographicArtifact, ctx: AdapterContext): Promise<LearningResourceRef[]>;
  recommendMocks(a: InfographicArtifact, ctx: AdapterContext): Promise<LearningResourceRef[]>;
  weakTopics?(a: InfographicArtifact, ctx: AdapterContext): Promise<string[]>;
}

// ────────────────────────────────────────────────────────────────────────────
// Registry
// ────────────────────────────────────────────────────────────────────────────

export interface IntegrationRegistry {
  notes?: NotesAdapter;
  flashcards?: FlashcardsAdapter;
  quiz?: QuizAdapter;
  mindMap?: MindMapAdapter;
  reader?: ReaderAdapter;
  planner?: PlannerAdapter;
  mock?: MockAdapter;
}

const registry: IntegrationRegistry = {};

export function registerIntegration<K extends keyof IntegrationRegistry>(
  key: K,
  adapter: IntegrationRegistry[K],
): void {
  registry[key] = adapter;
}

export function getIntegration<K extends keyof IntegrationRegistry>(
  key: K,
): IntegrationRegistry[K] | undefined {
  return registry[key];
}

export function integrationRegistry(): Readonly<IntegrationRegistry> {
  return registry;
}
