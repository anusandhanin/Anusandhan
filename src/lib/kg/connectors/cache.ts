export interface CacheEntry {
  etag?: string;
  lastModified?: string;
  checksum?: string;
  bytes?: number;
  fetchedAt: string;
}

export class ResourceCache {
  private store = new Map<string, CacheEntry>();
  get(uri: string) { return this.store.get(uri); }
  set(uri: string, entry: CacheEntry) { this.store.set(uri, entry); }
  invalidate(uri: string) { this.store.delete(uri); }
  clear() { this.store.clear(); }
  size() { return this.store.size; }
}
