import type { ContentSource, RawDocument } from "../types";

export interface SourceAdapter {
  kind: ContentSource["kind"];
  load: (source: ContentSource) => Promise<RawDocument>;
}

export class SourceRegistry {
  private adapters = new Map<ContentSource["kind"], SourceAdapter>();
  register(a: SourceAdapter) { this.adapters.set(a.kind, a); }
  get(kind: ContentSource["kind"]) {
    const a = this.adapters.get(kind);
    if (!a) throw new Error(`no adapter for source kind: ${kind}`);
    return a;
  }
  has(kind: ContentSource["kind"]) { return this.adapters.has(kind); }
}
