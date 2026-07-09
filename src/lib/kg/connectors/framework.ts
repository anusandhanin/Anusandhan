import type { ContentSource, EntityMetadata, RawDocument } from "../types";
import type { SourceAdapter } from "../sources/registry";
import type { PopulationCoordinator } from "../population/coordinator";
import { ConnectorRegistry } from "./registry";
import { ResourceCache } from "./cache";
import { ConnectorEventBus } from "./events";
import { HttpFileConnector } from "./http-file";
import type { FetchedResource } from "./types";

export interface ImportOptions {
  metadata?: EntityMetadata;
  force?: boolean;
}

export interface ImportOutcome {
  imported: number;
  skipped: number;
  failed: { sourceId: string; error: string }[];
  fetched: FetchedResource[];
}

/**
 * Orchestrates the connector layer: resolves a connector for each source,
 * downloads via the DownloadManager, caches ETag/Last-Modified for
 * incremental sync, then hands normalized `RawDocument`s to the existing
 * PopulationCoordinator (which owns extraction → graph → publishing).
 */
export class ConnectorFramework {
  readonly registry = new ConnectorRegistry();
  readonly cache = new ResourceCache();
  readonly events = new ConnectorEventBus();

  constructor(private population: PopulationCoordinator, autoRegisterDefaults = true) {
    if (autoRegisterDefaults) {
      const http = new HttpFileConnector();
      this.registry.register(http);
      this.events.emit({ type: "connector.registered", connectorId: http.id });
    }
  }

  async import(sources: ContentSource[], opts: ImportOptions = {}): Promise<ImportOutcome> {
    const outcome: ImportOutcome = { imported: 0, skipped: 0, failed: [], fetched: [] };
    const stagedForPopulation: ContentSource[] = [];

    for (const source of sources) {
      let connector;
      try { connector = this.registry.resolve(source); }
      catch (e) { outcome.failed.push({ sourceId: source.id, error: String(e) }); continue; }

      this.events.emit({ type: "import.started", connectorId: connector.id, sourceId: source.id });
      try {
        const fetched = await connector.fetch(source);
        const cached = this.cache.get(source.uri);
        const unchanged =
          !opts.force && cached &&
          ((fetched.etag && cached.etag === fetched.etag) ||
           (fetched.lastModified && cached.lastModified === fetched.lastModified));
        if (unchanged) {
          outcome.skipped++;
          this.events.emit({ type: "import.completed", connectorId: connector.id, sourceId: source.id, bytes: fetched.bytes });
          continue;
        }
        this.cache.set(source.uri, {
          etag: fetched.etag, lastModified: fetched.lastModified,
          bytes: fetched.bytes, fetchedAt: new Date().toISOString(),
        });
        outcome.fetched.push(fetched);
        this.installAdapter(fetched);
        stagedForPopulation.push(source);
        outcome.imported++;
        this.events.emit({ type: "import.completed", connectorId: connector.id, sourceId: source.id, bytes: fetched.bytes });
      } catch (e) {
        outcome.failed.push({ sourceId: source.id, error: String(e) });
        this.events.emit({ type: "import.failed", connectorId: connector.id, sourceId: source.id, error: String(e) });
      }
    }

    if (stagedForPopulation.length) {
      await this.population.populate(stagedForPopulation, opts.metadata ?? {});
    }
    return outcome;
  }

  /** Route population back to the RawDocument this connector already produced,
   *  so we don't re-download inside the built-in source adapters. */
  private installAdapter(fetched: FetchedResource) {
    const adapter: SourceAdapter = {
      kind: fetched.source.kind,
      load: async (): Promise<RawDocument> => fetched.raw,
    };
    // Overwrite any prior adapter for this kind — the connector layer is authoritative.
    (this.population as unknown as { engine: { sources: { register: (a: SourceAdapter) => void } } })
      .engine.sources.register(adapter);
  }

  async *sync(connectorId: string, cursor?: string) {
    const connector = this.registry.get(connectorId);
    if (!connector?.sync) return;
    this.events.emit({ type: "sync.started", connectorId });
    let count = 0;
    for await (const s of connector.sync(cursor)) { count++; yield s; }
    this.events.emit({ type: "sync.completed", connectorId, imported: count });
  }

  adminSnapshot() {
    return {
      connectors: this.registry.list().map((c) => ({ id: c.id, capabilities: c.capabilities })),
      cacheEntries: this.cache.size(),
    };
  }
}

export const createConnectorFramework = (population: PopulationCoordinator) =>
  new ConnectorFramework(population);
