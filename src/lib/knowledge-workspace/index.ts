/**
 * Knowledge Workspace (Slice 4.3).
 *
 * Additive layer that turns Smart Notes into a connected knowledge
 * network. All persistence flows through the existing Knowledge Graph
 * consumer via the shared Event Bus — this module never writes to KG
 * storage directly.
 */

export {
  KNOWLEDGE_EVENTS,
  publishKnowledgeEvent,
  type KnowledgeEventName,
} from "./knowledge-events";

export {
  NOTE_RELATION_TYPES,
  isNoteRelationType,
  relationKey,
  type NoteRelation,
  type NoteRelationType,
  type NoteTargetKind,
} from "./note-relations";

export {
  extractNoteLinks,
  linksToRelations,
  diffRelations,
  publishRelationDiff,
  type NoteLinkRef,
} from "./note-links";

export {
  BacklinkIndex,
  backlinkIndex,
  type BacklinkEntry,
} from "./backlinks";

export {
  conceptCardCache,
  resolveConceptCard,
  emptyConceptCard,
  type ConceptCard,
  type ConceptCardLoader,
} from "./concept-links";

export {
  BUILTIN_COLLECTIONS,
  BUILTIN_COLLECTION_MAP,
  listCollections,
  computeCollectionMembership,
  saveCustomCollection,
  deleteCustomCollection,
  specToCollection,
  type Collection,
  type CollectionId,
  type BuiltinCollectionId,
  type CollectionNote,
  type CollectionContext,
  type CollectionPredicate,
  type CustomCollectionSpec,
} from "./smart-collections";

export {
  NavigationHistory,
  navigationHistory,
  type NavEntry,
  type NavTarget,
} from "./graph-navigation";

export {
  KNOWLEDGE_SIDEBAR,
  KNOWLEDGE_SIDEBAR_SECTIONS,
  listSidebarSections,
  type KnowledgeSidebarSectionId,
  type SidebarSection,
} from "./knowledge-sidebar";
