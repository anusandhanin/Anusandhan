/**
 * Flashcards — AI generation façade.
 *
 * Turns AI-orchestrator output into `Flashcard` records via the store.
 * This module never calls the model itself — the caller (a server fn
 * wrapping the AI Orchestrator) hands us the parsed proposals so the
 * Evaluation Pipeline stays in the loop. Publishes `flashcard.generated`
 * once for the batch.
 */

import { publishFlashcardEvent, FLASHCARD_EVENTS } from "./flashcard-events";
import type { CardContent, CardSourceRef, Flashcard, FlashcardStore } from "./flashcard-store";

/** A concrete AI action requested by the workspace. */
export const AI_GENERATION_ACTIONS = [
  "from-reader-selection",
  "from-chapter",
  "from-note",
  "from-ai-note",
  "from-pdf",
  "from-ocr",
  "from-mind-map",
  "from-pyqs",
  "from-revision-sheet",
  "from-concept",
] as const;
export type AIGenerationAction = (typeof AI_GENERATION_ACTIONS)[number];

/** A single proposal returned by the AI orchestrator, before persistence. */
export type FlashcardProposal = {
  content: CardContent;
  concept_ids?: string[];
  tags?: string[];
  source: CardSourceRef;
  subject_id?: string;
  chapter_id?: string;
  topic?: string;
};

export type GenerateInput = {
  user_id: string;
  store: FlashcardStore;
  action: AIGenerationAction;
  proposals: FlashcardProposal[];
  deck_id?: string;
  correlation_id?: string;
};

export type GenerateResult = {
  created: Flashcard[];
  skipped: number;
};

export function acceptGeneratedProposals(input: GenerateInput): GenerateResult {
  const created: Flashcard[] = [];
  let skipped = 0;
  for (const p of input.proposals) {
    if (!p.content || !isSupportedContent(p.content)) { skipped++; continue; }
    const card = input.store.create({
      user_id: input.user_id,
      content: p.content,
      origin: "ai",
      sources: [p.source],
      tags: p.tags ?? [],
      concept_ids: p.concept_ids ?? [],
      deck_id: input.deck_id,
      subject_id: p.subject_id,
      chapter_id: p.chapter_id,
      topic: p.topic,
      correlation_id: input.correlation_id,
    });
    created.push(card);
  }
  publishFlashcardEvent({
    user_id: input.user_id,
    name: FLASHCARD_EVENTS.Generated,
    correlation_id: input.correlation_id,
    payload: {
      action: input.action,
      requested: input.proposals.length,
      created: created.length,
      skipped,
      deck_id: input.deck_id,
      concept_ids: Array.from(new Set(created.flatMap(c => c.concept_ids))),
    },
  });
  return { created, skipped };
}

function isSupportedContent(c: CardContent): boolean {
  switch (c.type) {
    case "basic":       return !!c.question && !!c.answer;
    case "definition":  return !!c.term && !!c.definition;
    case "formula":     return !!c.name && !!c.latex;
    case "image":       return !!c.image_url && !!c.answer;
    case "diagram":     return !!c.diagram_url && Array.isArray(c.labels);
    case "code":        return !!c.code && !!c.language;
    case "mcq":         return !!c.question && Array.isArray(c.options) && c.options.some(o => o.correct);
    case "true-false":  return typeof c.correct === "boolean" && !!c.statement;
    case "cloze":       return !!c.text && Array.isArray(c.blanks) && c.blanks.length > 0;
    case "fill-blanks": return !!c.prompt && Array.isArray(c.answers) && c.answers.length > 0;
    case "timeline":    return Array.isArray(c.events) && c.events.length > 0;
    case "comparison":  return !!c.left && !!c.right;
  }
}
