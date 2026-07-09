import type { HistoryStore } from "./contracts";
import type { HistoryRecord } from "./types";

class InMemoryHistoryStore implements HistoryStore {
  private records: HistoryRecord[] = [];
  async record(r: HistoryRecord) {
    this.records.push({ ...r });
  }
  async list(filter?: { workflow_id?: string; correlation_id?: string }) {
    return this.records.filter((r) => {
      if (filter?.workflow_id && r.workflow_id !== filter.workflow_id) return false;
      if (filter?.correlation_id && r.correlation_id !== filter.correlation_id) return false;
      return true;
    });
  }
}

export const historyStore: HistoryStore = new InMemoryHistoryStore();
export { InMemoryHistoryStore };
