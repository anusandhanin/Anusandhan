import type { ResourceConnector } from "./types";
import type { ContentSource } from "../types";

export class ConnectorRegistry {
  private connectors = new Map<string, ResourceConnector>();
  register(c: ResourceConnector) { this.connectors.set(c.id, c); }
  unregister(id: string) { this.connectors.delete(id); }
  get(id: string) { return this.connectors.get(id); }
  list() { return [...this.connectors.values()]; }
  resolve(source: ContentSource): ResourceConnector {
    for (const c of this.connectors.values()) if (c.supports(source)) return c;
    throw new Error(`no connector supports source kind=${source.kind} uri=${source.uri}`);
  }
  async healthReport() {
    const rows = await Promise.all(this.list().map(async (c) => ({ id: c.id, health: await c.health() })));
    return rows;
  }
}
