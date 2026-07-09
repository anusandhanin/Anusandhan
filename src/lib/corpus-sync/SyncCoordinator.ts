import { ApprovalWorkflow } from "./ApprovalWorkflow";
import { AuditLogger } from "./AuditLogger";
import { ChangeDetector } from "./ChangeDetector";
import { ConflictResolver } from "./ConflictResolver";
import { CorpusUpdater, InMemoryCorpusStore } from "./CorpusUpdater";
import { DependencyAnalyzer } from "./DependencyAnalyzer";
import { EmbeddingUpdater, InMemoryEmbeddingSink, type EmbeddingProvider } from "./EmbeddingUpdater";
import { SyncEventBus } from "./events";
import { IndexUpdater, InMemorySearchIndex } from "./IndexUpdater";
import { KnowledgeGraphUpdater, InMemoryKGWriter } from "./KnowledgeGraphUpdater";
import { MetricsCollector } from "./MetricsCollector";
import { PublicationManager } from "./PublicationManager";
import { RollbackManager } from "./RollbackManager";
import { SourceWatcher } from "./SourceWatcher";
import { SyncScheduler } from "./SyncScheduler";
import { VersionManager } from "./VersionManager";
import type { ChangeEvent, EntityType } from "./types";

export interface SyncCoordinatorOptions {
  watcher?: SourceWatcher;
  scheduler?: SyncScheduler;
  detector?: ChangeDetector;
  corpus?: CorpusUpdater;
  kg?: KnowledgeGraphUpdater;
  embeddings?: EmbeddingUpdater;
  index?: IndexUpdater;
  publication?: PublicationManager;
  approval?: ApprovalWorkflow;
  conflicts?: ConflictResolver;
  versions?: VersionManager;
  rollback?: RollbackManager;
  audit?: AuditLogger;
  metrics?: MetricsCollector;
  events?: SyncEventBus;
  embeddingProvider?: EmbeddingProvider;
}

const NULL_EMBEDDING_PROVIDER: EmbeddingProvider = {
  id: "noop",
  async embed() { return []; },
};

export class SyncCoordinator {
  readonly watcher: SourceWatcher;
  readonly scheduler: SyncScheduler;
  readonly detector: ChangeDetector;
  readonly corpus: CorpusUpdater;
  readonly kg: KnowledgeGraphUpdater;
  readonly embeddings: EmbeddingUpdater;
  readonly index: IndexUpdater;
  readonly publication: PublicationManager;
  readonly approval: ApprovalWorkflow;
  readonly conflicts: ConflictResolver;
  readonly versions: VersionManager;
  readonly rollback: RollbackManager;
  readonly audit: AuditLogger;
  readonly metrics: MetricsCollector;
  readonly events: SyncEventBus;
  readonly dependencies = new DependencyAnalyzer();
  private history: ChangeEvent[] = [];

  constructor(options: SyncCoordinatorOptions = {}) {
    this.watcher = options.watcher ?? new SourceWatcher();
    this.scheduler = options.scheduler ?? new SyncScheduler();
    this.detector = options.detector ?? new ChangeDetector();
    const store = new InMemoryCorpusStore();
    this.corpus = options.corpus ?? new CorpusUpdater(store);
    this.kg = options.kg ?? new KnowledgeGraphUpdater(new InMemoryKGWriter());
    this.embeddings =
      options.embeddings ??
      new EmbeddingUpdater(
        options.embeddingProvider ?? NULL_EMBEDDING_PROVIDER,
        new InMemoryEmbeddingSink(),
      );
    this.index = options.index ?? new IndexUpdater(new InMemorySearchIndex());
    this.publication = options.publication ?? new PublicationManager();
    this.approval = options.approval ?? new ApprovalWorkflow();
    this.conflicts = options.conflicts ?? new ConflictResolver();
    this.versions = options.versions ?? new VersionManager();
    this.rollback = options.rollback ?? new RollbackManager(store, this.versions);
    this.audit = options.audit ?? new AuditLogger();
    this.metrics = options.metrics ?? new MetricsCollector();
    this.events = options.events ?? new SyncEventBus();
  }

  async syncSource(sourceId: string, actor = "system"): Promise<{
    detected: ChangeEvent[];
    published: ChangeEvent[];
    pendingReview: ChangeEvent[];
  }> {
    const started = Date.now();
    this.metrics.inc("syncsStarted");
    await this.events.emit("CorpusSyncStarted", { sourceId });
    try {
      const source = this.watcher.get(sourceId);
      if (!source) throw new Error(`unknown source ${sourceId}`);
      const previous = this.watcher.lastSnapshot(sourceId);
      const result = await this.watcher.poll(sourceId);
      await this.events.emit("SourceChecked", { sourceId, changed: result?.changed });
      if (!result || !result.changed) {
        this.metrics.inc("syncsCompleted");
        await this.events.emit("SyncCompleted", { sourceId, changes: 0 });
        return { detected: [], published: [], pendingReview: [] };
      }

      const detected = this.detector.detect({
        source: sourceId,
        entityType: (source as { entityType?: EntityType }).entityType ?? "document",
        before: previous?.payload as Record<string, unknown> | undefined,
        after: result.snapshot.payload as Record<string, unknown> | undefined,
      });
      this.metrics.inc("changesDetected", detected.length);
      await this.events.emit("ChangesDetected", { sourceId, count: detected.length });

      const published: ChangeEvent[] = [];
      const pendingReview: ChangeEvent[] = [];
      const sourceTrust = Object.fromEntries(
        this.watcher.list().map((s) => [s.id, s.trustScore]),
      );

      for (const event of detected) {
        this.publication.begin(event);
        const conflict = this.conflicts.resolve({
          incoming: event,
          existing: this.history,
          sourceTrust,
        });
        if (conflict.action === "reject") {
          this.publication.advance(event.id, "rejected", actor, conflict.reason);
          this.metrics.inc("changesRejected");
          continue;
        }
        if (conflict.action === "merge") event.after = conflict.mergedAfter;
        this.publication.advance(event.id, "validated", actor);
        await this.events.emit("ValidationCompleted", { eventId: event.id });

        const decision = this.approval.decide(event);
        if (decision.decision === "auto_approve") {
          const approvedAt = Date.now();
          this.publication.advance(event.id, "approved", "auto", decision.reason);
          await this.applyApproved(event, actor);
          published.push(event);
          this.metrics.inc("changesApproved");
          this.metrics.recordApproval(Date.now() - approvedAt);
        } else {
          this.publication.advance(event.id, "human_review", actor, decision.reason);
          pendingReview.push(event);
        }
        this.history.push(event);
      }

      this.metrics.inc("syncsCompleted");
      await this.events.emit("SyncCompleted", {
        sourceId,
        changes: detected.length,
        durationMs: Date.now() - started,
      });
      return { detected, published, pendingReview };
    } catch (err) {
      this.metrics.inc("syncsFailed");
      await this.events.emit("SyncFailed", { sourceId, error: String(err) });
      throw err;
    }
  }

  async approveReview(eventId: string, actor: string, note?: string): Promise<ChangeEvent | null> {
    const event = this.history.find((e) => e.id === eventId);
    const record = this.publication.get(eventId);
    if (!event || !record || record.stage !== "human_review") return null;
    const started = Date.now();
    this.publication.advance(eventId, "approved", actor, note);
    await this.applyApproved(event, actor);
    this.metrics.inc("changesApproved");
    this.metrics.recordApproval(Date.now() - started);
    return event;
  }

  async rejectReview(eventId: string, actor: string, note?: string) {
    this.publication.advance(eventId, "rejected", actor, note);
    this.metrics.inc("changesRejected");
    this.audit.log({
      actor,
      action: "reject",
      entityType: "metadata",
      entityId: eventId,
      reason: note,
    });
  }

  private async applyApproved(event: ChangeEvent, actor: string): Promise<void> {
    const started = Date.now();
    await this.corpus.apply(event);
    const kgTouched = await this.kg.apply(event);
    if (kgTouched) {
      this.metrics.inc("kgUpdates");
      await this.events.emit("KnowledgeGraphUpdated", { eventId: event.id });
    }
    const embedded = await this.embeddings.apply(event);
    if (embedded) {
      this.metrics.inc("embeddingUpdates");
      await this.events.emit("EmbeddingsUpdated", { eventId: event.id });
    }
    await this.index.apply(event);
    this.metrics.inc("indexUpdates");
    await this.events.emit("IndexUpdated", { eventId: event.id });

    await this.versions.create({
      entityId: event.entityId,
      entityType: event.entityType,
      createdBy: actor,
      changeSummary: `${event.changeType} via ${event.source}`,
      payload: event.after,
      bump: pickBump(event),
    });

    this.publication.advance(event.id, "published", actor);
    await this.events.emit("PublicationApproved", { eventId: event.id });
    await this.events.emit("CorpusPublished", { eventId: event.id });
    this.publication.advance(event.id, "indexed", actor);

    this.audit.log({
      actor,
      action: `apply:${event.changeType}`,
      entityType: event.entityType,
      entityId: event.entityId,
      source: event.source,
      before: event.before,
      after: event.after,
      durationMs: Date.now() - started,
    });
  }

  async rollbackEntity(entityId: string, actor: string, toVersionId?: string) {
    await this.events.emit("RollbackStarted", { entityId, toVersionId });
    const ok = await this.rollback.rollback({ entityId, toVersionId });
    if (ok) {
      this.metrics.inc("rollbacks");
      this.audit.log({
        actor,
        action: "rollback",
        entityType: "metadata",
        entityId,
        reason: toVersionId ? `to ${toVersionId}` : "previous version",
      });
    }
    await this.events.emit("RollbackCompleted", { entityId, ok });
    return ok;
  }
}

function pickBump(event: ChangeEvent) {
  if (event.changeType === "delete") return "major" as const;
  if (event.entityType === "syllabus" || event.entityType === "formula") return "minor" as const;
  return "patch" as const;
}
