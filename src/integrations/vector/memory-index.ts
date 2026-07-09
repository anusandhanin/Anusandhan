/**
 * In-memory vector index (Prompt 21.3).
 *
 * Cloudflare Workers–safe reference implementation. Interface matches
 * `VectorIndexAdapter` so future adapters (Postgres/pgvector, etc.)
 * plug in without touching callers.
 */
import { cosineSimilarity, keywordScore, metadataScore } from "./ranking";
import type {
  HybridSearchOptions,
  MetadataFilter,
  SearchOptions,
  VectorIndexAdapter,
  VectorRecord,
  VectorSearchResult,
} from "./types";

function matchesFilter(record: VectorRecord, filter?: MetadataFilter): boolean {
  if (!filter) return true;
  const m = record.metadata as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(filter)) {
    if (v === undefined) continue;
    if (m[k] !== v) return false;
  }
  return true;
}

export class MemoryVectorIndex implements VectorIndexAdapter {
  readonly id = "memory";
  private records = new Map<string, VectorRecord>();

  async insert(record: VectorRecord) {
    this.records.set(record.id, record);
  }

  async batchInsert(records: VectorRecord[]) {
    for (const r of records) this.records.set(r.id, r);
  }

  async update(record: VectorRecord) {
    this.records.set(record.id, record);
  }

  async delete(ids: string[]) {
    for (const id of ids) this.records.delete(id);
  }

  async clear() {
    this.records.clear();
  }

  size() {
    return this.records.size;
  }

  async search(vector: number[], opts: SearchOptions = {}): Promise<VectorSearchResult[]> {
    const { topK = 10, scoreThreshold = 0, filter } = opts;
    const scored: VectorSearchResult[] = [];
    for (const record of this.records.values()) {
      if (!matchesFilter(record, filter)) continue;
      const score = cosineSimilarity(vector, record.vector);
      if (score < scoreThreshold) continue;
      scored.push({
        id: record.id,
        score,
        semanticScore: score,
        text: record.text,
        metadata: record.metadata,
      });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }

  async searchHybrid(
    vector: number[],
    opts: HybridSearchOptions = {},
  ): Promise<VectorSearchResult[]> {
    const {
      topK = 10,
      scoreThreshold = 0,
      filter,
      keywords = "",
      weights = {},
      boostMetadata,
    } = opts;
    const wSem = weights.semantic ?? 0.7;
    const wKw = weights.keyword ?? 0.2;
    const wMeta = weights.metadata ?? 0.1;

    const scored: VectorSearchResult[] = [];
    for (const record of this.records.values()) {
      if (!matchesFilter(record, filter)) continue;
      const sem = cosineSimilarity(vector, record.vector);
      const kw = keywords ? keywordScore(keywords, record.text) : 0;
      const meta = metadataScore(
        boostMetadata as Record<string, unknown> | undefined,
        record.metadata as unknown as Record<string, unknown>,
      );
      const final = wSem * sem + wKw * kw + wMeta * meta;
      if (final < scoreThreshold) continue;
      scored.push({
        id: record.id,
        score: final,
        semanticScore: sem,
        keywordScore: kw,
        metadataScore: meta,
        text: record.text,
        metadata: record.metadata,
      });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }
}

// Default shared instance for the process.
let _default: MemoryVectorIndex | null = null;
export function getDefaultVectorIndex(): MemoryVectorIndex {
  if (!_default) _default = new MemoryVectorIndex();
  return _default;
}

export function __resetDefaultVectorIndexForTesting() {
  _default = null;
}
