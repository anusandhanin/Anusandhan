export type ConnectorEvent =
  | { type: "connector.registered"; connectorId: string }
  | { type: "import.started"; connectorId: string; sourceId: string }
  | { type: "import.completed"; connectorId: string; sourceId: string; bytes?: number }
  | { type: "import.failed"; connectorId: string; sourceId: string; error: string }
  | { type: "document.updated"; sourceId: string; checksum?: string }
  | { type: "document.deleted"; sourceId: string }
  | { type: "metadata.updated"; sourceId: string }
  | { type: "sync.started"; connectorId: string }
  | { type: "sync.completed"; connectorId: string; imported: number };

export type ConnectorListener = (event: ConnectorEvent) => void;

export class ConnectorEventBus {
  private listeners = new Set<ConnectorListener>();
  on(l: ConnectorListener) { this.listeners.add(l); return () => this.listeners.delete(l); }
  emit(event: ConnectorEvent) { for (const l of this.listeners) l(event); }
}
