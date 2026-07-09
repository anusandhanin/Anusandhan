import type { SyncSource } from "./types";

export interface SourceSnapshot {
  sourceId: string;
  fetchedAt: string;
  etag?: string;
  checksum: string;
  payload: unknown;
}

export interface SourceFetcher {
  fetch(source: SyncSource): Promise<SourceSnapshot>;
}

async function sha256(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export class SourceWatcher {
  private sources = new Map<string, SyncSource>();
  private fetchers = new Map<string, SourceFetcher>();
  private snapshots = new Map<string, SourceSnapshot>();

  register(source: SyncSource, fetcher: SourceFetcher) {
    this.sources.set(source.id, source);
    this.fetchers.set(source.id, fetcher);
  }

  list(): SyncSource[] {
    return [...this.sources.values()];
  }

  get(id: string): SyncSource | undefined {
    return this.sources.get(id);
  }

  lastSnapshot(id: string): SourceSnapshot | undefined {
    return this.snapshots.get(id);
  }

  async poll(id: string): Promise<{ changed: boolean; snapshot: SourceSnapshot } | null> {
    const source = this.sources.get(id);
    const fetcher = this.fetchers.get(id);
    if (!source || !fetcher || !source.enabled) return null;
    const snapshot = await fetcher.fetch(source);
    const previous = this.snapshots.get(id);
    const changed = !previous || previous.checksum !== snapshot.checksum;
    this.snapshots.set(id, snapshot);
    source.lastSync = snapshot.fetchedAt;
    source.checksum = snapshot.checksum;
    source.etag = snapshot.etag ?? source.etag;
    return { changed, snapshot };
  }

  static async checksumOf(payload: unknown): Promise<string> {
    return sha256(JSON.stringify(payload));
  }
}
