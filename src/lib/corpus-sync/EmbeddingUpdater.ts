import type { ChangeEvent } from "./types";

export interface EmbeddingProvider {
  embed(text: string): Promise<number[]>;
  id: string;
}

export interface EmbeddingSink {
  put(id: string, vector: number[], model: string, version: number): Promise<void>;
  delete(id: string): Promise<void>;
  getVersion(id: string): Promise<number | undefined>;
}

export class InMemoryEmbeddingSink implements EmbeddingSink {
  private data = new Map<string, { vector: number[]; model: string; version: number }>();
  async put(id: string, vector: number[], model: string, version: number) {
    this.data.set(id, { vector, model, version });
  }
  async delete(id: string) { this.data.delete(id); }
  async getVersion(id: string) { return this.data.get(id)?.version; }
  entries() { return [...this.data.entries()]; }
}

export class EmbeddingUpdater {
  private cache = new Map<string, string>(); // id → checksum

  constructor(
    private provider: EmbeddingProvider,
    private sink: EmbeddingSink,
  ) {}

  async apply(event: ChangeEvent): Promise<boolean> {
    if (["delete", "archive"].includes(event.changeType)) {
      await this.sink.delete(event.entityId);
      this.cache.delete(event.entityId);
      return true;
    }
    const text = extractText(event.after);
    if (!text) return false;
    const checksum = await hash(text);
    if (this.cache.get(event.entityId) === checksum) return false;
    const vector = await this.provider.embed(text);
    const version = ((await this.sink.getVersion(event.entityId)) ?? 0) + 1;
    await this.sink.put(event.entityId, vector, this.provider.id, version);
    this.cache.set(event.entityId, checksum);
    return true;
  }

  async applyBatch(events: ChangeEvent[]): Promise<number> {
    const results = await Promise.all(events.map((e) => this.apply(e)));
    return results.filter(Boolean).length;
  }
}

function extractText(payload: unknown): string | null {
  if (!payload) return null;
  if (typeof payload === "string") return payload;
  if (typeof payload === "object") {
    const rec = payload as Record<string, unknown>;
    for (const key of ["text", "content", "body", "description", "name", "title"]) {
      if (typeof rec[key] === "string") return rec[key] as string;
    }
    return JSON.stringify(payload);
  }
  return String(payload);
}

async function hash(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
