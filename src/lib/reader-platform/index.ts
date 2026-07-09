/**
 * Reader Platform — public entrypoint.
 *
 * The Reader imports ONLY from this module. It never imports the
 * Knowledge Graph, Analytics, Daily Mission, or Recommendations directly.
 */

export * from "./reader-event-types";
export {
  publishReaderPlatformEvent,
  emitReader,
  type PublishReaderEventInput,
} from "./reader-events";
export {
  registerReaderWorkflows,
  listReaderWorkflows,
} from "./reader-workflows";
export {
  startReaderConsumers,
  stopReaderConsumersForTests,
  getReaderConceptsForTests,
  getMissionCountersForTests,
} from "./reader-consumers";
export {
  getReaderProgress,
  getReaderAnalytics,
  resetReaderRollupsForTests,
  type ReaderProgress,
  type ReaderAnalytics,
} from "./reader-progress";
export {
  getReaderRecommendations,
  resetReaderRecommendationsForTests,
  type ReaderRecommendation,
} from "./reader-recommendations";
export {
  getReaderObservability,
  resetReaderObservabilityForTests,
  type ReaderObservabilitySnapshot,
} from "./reader-observability";
export {
  bootstrapReaderPlatform,
  isReaderPlatformBooted,
} from "./reader-pipeline";
