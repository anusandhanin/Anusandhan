/**
 * Typed errors for the Knowledge Graph provider layer.
 * Providers throw these so business logic can react uniformly.
 */

export class KnowledgeGraphError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "KnowledgeGraphError";
    this.code = code;
  }
}

export class ProviderUnavailableError extends KnowledgeGraphError {
  constructor(provider: string, message = "Provider unavailable") {
    super("PROVIDER_UNAVAILABLE", `${provider}: ${message}`);
    this.name = "ProviderUnavailableError";
  }
}

export class GraphValidationError extends KnowledgeGraphError {
  readonly issues: unknown;
  constructor(message: string, issues?: unknown) {
    super("GRAPH_VALIDATION", message);
    this.name = "GraphValidationError";
    this.issues = issues;
  }
}

export class NodeNotFoundError extends KnowledgeGraphError {
  constructor(id: string) {
    super("NODE_NOT_FOUND", `Node not found: ${id}`);
    this.name = "NodeNotFoundError";
  }
}

export class EdgeNotFoundError extends KnowledgeGraphError {
  constructor(id: string) {
    super("EDGE_NOT_FOUND", `Edge not found: ${id}`);
    this.name = "EdgeNotFoundError";
  }
}

export class VersionConflictError extends KnowledgeGraphError {
  constructor(nodeId: string, expected: number, actual: number) {
    super("VERSION_CONFLICT", `Version conflict on ${nodeId}: expected ${expected} got ${actual}`);
    this.name = "VersionConflictError";
  }
}

export class TraversalError extends KnowledgeGraphError {
  constructor(message: string) {
    super("TRAVERSAL_ERROR", message);
    this.name = "TraversalError";
  }
}

export class SearchError extends KnowledgeGraphError {
  constructor(message: string) {
    super("SEARCH_ERROR", message);
    this.name = "SearchError";
  }
}

export class MutationError extends KnowledgeGraphError {
  constructor(message: string) {
    super("MUTATION_ERROR", message);
    this.name = "MutationError";
  }
}
