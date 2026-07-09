/**
 * Flashcards (Slice 5.1).
 *
 * Additive Flashcard Workspace layer. Persistence flows through
 * `FlashcardStore` (offline-first localStorage today, DB adapter later);
 * AI proposals arrive via the AI Orchestrator; KG updates happen through
 * the shared Event Bus. This module never writes to the KG directly.
 */

export {
  FLASHCARD_EVENTS,
  publishFlashcardEvent,
  type FlashcardEventName,
} from "./flashcard-events";

export {
  CARD_TYPES,
  FlashcardStore,
  defaultReviewState,
  type CardType,
  type CardOrigin,
  type CardSourceRef,
  type CardContent,
  type MCQOption,
  type Flashcard,
  type ReviewState,
  type CreateCardInput,
} from "./flashcard-store";

export {
  scheduleNext,
  isDue,
  type Confidence,
  type ScheduleResult,
} from "./flashcard-scheduler";

export {
  buildReviewQueue,
  reviewCard,
  bucketize,
  type QueueFilter,
  type CardBucket,
} from "./flashcard-review";

export {
  AI_GENERATION_ACTIONS,
  acceptGeneratedProposals,
  type AIGenerationAction,
  type FlashcardProposal,
  type GenerateInput,
  type GenerateResult,
} from "./flashcard-generator";

export {
  normalizeTag,
  normalizeTags,
  tagFacets,
  tagSuggestions,
  retagCard,
  type TagFacet,
} from "./flashcard-tags";

export {
  searchFlashcards,
  type FlashcardSearchQuery,
} from "./flashcard-search";
