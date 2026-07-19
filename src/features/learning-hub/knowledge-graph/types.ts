/**
 * Knowledge Graph — shared types.
 * Modular by design: a `GraphProvider` produces nodes + edges; the canvas
 * and hooks never care where the data came from. This lets us swap the
 * derived-from-events provider for a real persisted graph later.
 */

export type NodeKind =
  | "subject"
  | "chapter"
  | "topic"
  | "concept"
  | "subconcept"
  | "learning_object";

export type NodeState = "mastered" | "learning" | "weak" | "not_started";

export type LearningObjectKind =
  | "notes"
  | "flashcards"
  | "mindmap"
  | "infographic"
  | "quiz"
  | "pyq"
  | "mock"
  | "bookmark";

export interface NodeCounters {
  notes: number;
  flashcards: number;
  quizzes: number;
  bookmarks: number;
  questions: number;
  revisionDue: number;
}

export interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  parentId: string | null;
  /** 0–100 mastery. */
  mastery: number;
  state: NodeState;
  counters: NodeCounters;
  /** ISO timestamp of last interaction (for "longest untouched"). */
  lastTouchedAt: string | null;
  /** Optional learning object subtype. */
  objectKind?: LearningObjectKind;
  /** Convenience: subject slug this node belongs to. */
  subject: string | null;
}

export interface GraphEdge {
  from: string;
  to: string;
}

export interface KnowledgeGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** id -> node for fast lookup. */
  byId: Map<string, GraphNode>;
  /** parent id -> child ids. */
  children: Map<string, string[]>;
}

export interface GraphInsight {
  id: string;
  kind:
    | "weakest_branch"
    | "longest_untouched"
    | "most_connected"
    | "most_revised"
    | "largest_improvement";
  title: string;
  detail: string;
  nodeId: string;
}
