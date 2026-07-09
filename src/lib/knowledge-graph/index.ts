/**
 * Knowledge Graph Provider architecture — public entrypoint.
 *
 * Consumers depend ONLY on this module. Concrete storage providers
 * (Memory, Postgres, Neo4j, Graphiti, Hybrid, ...) self-register with
 * the registry and can be swapped without touching business logic.
 *
 * The existing Knowledge Graph API (`src/lib/knowledge-graph.functions.ts`
 * and `src/lib/knowledge-graph.server.ts`) remains fully unchanged and
 * continues to serve as the default provider.
 */
export * from "./types";
export * from "./errors";
export { DEFAULT_CAPABILITIES } from "./provider";
export type { KnowledgeGraphProvider } from "./provider";
export { knowledgeGraphRegistry } from "./registry";

import { knowledgeGraphRegistry } from "./registry";
import { MemoryKnowledgeGraphProvider } from "./providers/memory";
import { PostgresKnowledgeGraphProvider } from "./providers/postgres";
import { Neo4jKnowledgeGraphProvider } from "./providers/neo4j";
import { GraphitiKnowledgeGraphProvider } from "./providers/graphiti";
import { HybridKnowledgeGraphProvider } from "./providers/hybrid";

export {
  MemoryKnowledgeGraphProvider,
  PostgresKnowledgeGraphProvider,
  Neo4jKnowledgeGraphProvider,
  GraphitiKnowledgeGraphProvider,
  HybridKnowledgeGraphProvider,
};

// Register the memory-backed default provider that wraps the existing engine.
// Additional providers can be registered by importing them and calling
// `knowledgeGraphRegistry.registerProvider(new PostgresKnowledgeGraphProvider())`.
const memoryProvider = new MemoryKnowledgeGraphProvider();
knowledgeGraphRegistry.registerProvider(memoryProvider, { asDefault: true });

/**
 * Convenience accessor. Returns the currently active provider so
 * business logic never depends on a concrete implementation.
 */
export function getKnowledgeGraphProvider(name?: string) {
  return knowledgeGraphRegistry.getProvider(name);
}
