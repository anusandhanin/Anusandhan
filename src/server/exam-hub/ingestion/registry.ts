import type { SourceAdapter } from "./types";
import { upscAdapter } from "./sources/upsc";
import { sscRssAdapter } from "./sources/ssc-rss";
import { employmentNewsAdapter } from "./sources/employment-news";

// Register new source adapters here. The runner picks by `adapter` slug
// stored on notification_ingestion_sources — adding a source is a
// migration/insert plus one entry in this map.
const registry: Record<string, SourceAdapter> = {
  [upscAdapter.id]: upscAdapter,
  [sscRssAdapter.id]: sscRssAdapter,
  [employmentNewsAdapter.id]: employmentNewsAdapter,
};

export function getAdapter(id: string): SourceAdapter | undefined {
  return registry[id];
}

export function listAdapters(): string[] {
  return Object.keys(registry);
}
