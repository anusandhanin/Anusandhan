/**
 * Note Search (Slice 4.4).
 *
 * Additive Universal Search + Version History / Time Machine layer.
 * Reuses the existing Hybrid Retrieval Engine via an injected retriever
 * — this module never owns a second embedding store or KG index.
 */

export {
  VERSION_EVENTS,
  publishVersionEvent,
  type VersionEventName,
} from "./version-events";

export {
  SEARCH_SOURCES,
  SearchIndex,
  searchIndex,
  type SearchSource,
  type IndexedDoc,
} from "./search-index";

export {
  applyFilters,
  type SearchFilters,
} from "./search-filters";

export {
  SEARCH_MODES,
  runSearch,
  reportResultOpened,
  type SearchMode,
  type SearchQuery,
  type SearchHit,
  type SemanticHit,
  type SemanticRetriever,
} from "./search-ranking";

export {
  VersionStore,
  versionStore,
  type NoteVersion,
  type VersionKind,
  type VersionEditor,
  type SnapshotReason,
} from "./version-storage";

export {
  diffVersions,
  summarizeDiff,
  type DiffChunk,
  type DiffOp,
  type DiffSummary,
} from "./version-compare";

export {
  recordSave,
  recordSnapshot,
  listVersions,
  openVersion,
  compareVersions,
  restoreVersion,
  duplicateVersion,
  branchVersion,
  type SaveVersionInput,
  type SnapshotInput,
  type CompareResult,
  type RestoreResult,
} from "./version-history";
