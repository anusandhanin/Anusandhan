/**
 * Public vector search helpers (Prompt 21.3).
 */
import { getDefaultVectorIndex } from "./memory-index";
import type {
  HybridSearchOptions,
  SearchOptions,
  VectorRecord,
  VectorSearchResult,
} from "./types";

export async function insertVectors(records: VectorRecord[]): Promise<void> {
  await getDefaultVectorIndex().batchInsert(records);
}

export async function deleteVectors(ids: string[]): Promise<void> {
  await getDefaultVectorIndex().delete(ids);
}

export async function semanticSearch(
  vector: number[],
  opts?: SearchOptions,
): Promise<VectorSearchResult[]> {
  return getDefaultVectorIndex().search(vector, opts);
}

export async function hybridSearch(
  vector: number[],
  opts?: HybridSearchOptions,
): Promise<VectorSearchResult[]> {
  return getDefaultVectorIndex().searchHybrid(vector, opts);
}

export function vectorIndexSize(): number {
  return getDefaultVectorIndex().size();
}
