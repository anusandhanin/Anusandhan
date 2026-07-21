/**
 * Universal Learning Object — public surface.
 *
 * Everything here is additive. No existing feature loses functionality;
 * they gain a shared identity so switching representations, saving to
 * the Notebook, and cross-surface navigation all agree.
 */
export type {
  LearningObject,
  LearningObjectActivity,
  LearningObjectAnalytics,
  LearningObjectOrigin,
  Representation,
  RepresentationKind,
  RepresentationStatus,
} from "./types";

export {
  REPRESENTATIONS,
  REPRESENTATION_ORDER,
  type RepresentationSpec,
} from "./registry";

export {
  fromNote,
  withSignals,
  extractConcepts,
  difficultyFor,
  type NoteRowLike,
  type RepresentationCounts,
} from "./adapter";

export {
  useLearningObject,
  useLearningObjectFromRow,
} from "./hooks";

export {
  LearningObjectProvider,
  useLearningObjectOrigin,
} from "./context";
