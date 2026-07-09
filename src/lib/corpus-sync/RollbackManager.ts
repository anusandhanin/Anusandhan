import type { CorpusStore } from "./CorpusUpdater";
import type { VersionManager } from "./VersionManager";

export interface RollbackTarget {
  entityId: string;
  toVersionId?: string;
}

export class RollbackManager {
  constructor(
    private store: CorpusStore,
    private versions: VersionManager,
  ) {}

  async rollback(target: RollbackTarget): Promise<boolean> {
    const history = this.versions.history(target.entityId);
    if (!history.length) return false;
    const version = target.toVersionId
      ? this.versions.getById(target.toVersionId)
      : history[history.length - 2];
    if (!version) return false;
    await this.store.put(target.entityId, version.payload);
    return true;
  }

  async rollbackMany(targets: RollbackTarget[]): Promise<number> {
    const results = await Promise.all(targets.map((t) => this.rollback(t)));
    return results.filter(Boolean).length;
  }
}
