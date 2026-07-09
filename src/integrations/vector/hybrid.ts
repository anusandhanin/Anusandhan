/**
 * Hybrid search convenience wrapper (Prompt 21.3).
 *
 * Kept as its own file so future adapters can override composition
 * without touching the memory index.
 */
export { hybridSearch as runHybridSearch } from "./search";
export type { HybridSearchOptions } from "./types";
