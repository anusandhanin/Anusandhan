import type { EmbeddingVector } from "../types";
import { nowIso, stableId } from "../util";

export interface EmbeddingProvider {
  model: string;
  embed: (inputs: string[]) => Promise<number[][]>;
}

export class EmbeddingStore {
  private byId = new Map<string, EmbeddingVector>();
  private byOwner = new Map<string, string>();

  constructor(private provider: EmbeddingProvider) {}

  async embed(items: { ownerId: string; ownerType: EmbeddingVector["ownerType"]; text: string }[]): Promise<EmbeddingVector[]> {
    if (!items.length) return [];
    const vectors = await this.provider.embed(items.map((i) => i.text));
    const out: EmbeddingVector[] = [];
    items.forEach((it, idx) => {
      const prev = this.byOwner.get(it.ownerId);
      const version = prev ? (this.byId.get(prev)!.version + 1) : 1;
      const id = stableId("emb", it.ownerId, this.provider.model, version);
      const ev: EmbeddingVector = {
        id, ownerId: it.ownerId, ownerType: it.ownerType,
        model: this.provider.model, vector: vectors[idx],
        createdAt: nowIso(), version,
      };
      this.byId.set(id, ev);
      this.byOwner.set(it.ownerId, id);
      out.push(ev);
    });
    return out;
  }

  invalidate(ownerId: string) {
    const id = this.byOwner.get(ownerId);
    if (id) { this.byId.delete(id); this.byOwner.delete(ownerId); }
  }
  get(ownerId: string): EmbeddingVector | undefined {
    const id = this.byOwner.get(ownerId);
    return id ? this.byId.get(id) : undefined;
  }
  all(): EmbeddingVector[] { return [...this.byId.values()]; }
}

export function cosine(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < n; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  const d = Math.sqrt(na) * Math.sqrt(nb);
  return d === 0 ? 0 : dot / d;
}
