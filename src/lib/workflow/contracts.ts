/**
 * Contracts — public interfaces for pluggable subsystems.
 * Business logic depends only on these interfaces.
 */
import type {
  EventRecord,
  WorkflowDefinition,
  WorkflowExecution,
  Middleware,
  Scheduled,
  DeadLetterEntry,
  Lock,
  HistoryRecord,
  MetricsSnapshot,
} from "./types";

export interface EventStore {
  append(event: EventRecord): Promise<void>;
  get(id: string): Promise<EventRecord | undefined>;
  list(filter?: {
    correlation_id?: string;
    workflow_id?: string;
    execution_id?: string;
    category?: string;
    from?: string;
    to?: string;
    status?: EventRecord["status"];
  }): Promise<EventRecord[]>;
}

export interface WorkflowStore {
  save(exec: WorkflowExecution): Promise<void>;
  get(execution_id: string): Promise<WorkflowExecution | undefined>;
  findByIdempotency(key: string): Promise<WorkflowExecution | undefined>;
  list(filter?: {
    workflow_id?: string;
    status?: WorkflowExecution["status"];
  }): Promise<WorkflowExecution[]>;
}

export interface HistoryStore {
  record(record: HistoryRecord): Promise<void>;
  list(filter?: { workflow_id?: string; correlation_id?: string }): Promise<HistoryRecord[]>;
}

export interface DeadLetterQueue {
  add(entry: DeadLetterEntry): Promise<void>;
  list(): Promise<DeadLetterEntry[]>;
  remove(id: string): Promise<void>;
  replay(id: string): Promise<void>;
  drain(): Promise<DeadLetterEntry[]>;
}

export interface LockManager {
  acquire(key: string, owner: string, ttl_ms?: number): Promise<Lock | null>;
  release(key: string, owner: string): Promise<void>;
  isLocked(key: string): Promise<boolean>;
}

export interface Scheduler {
  schedule(entry: Scheduled): Promise<void>;
  due(now?: Date): Promise<Scheduled[]>;
  cancel(execution_id: string): Promise<void>;
  list(): Promise<Scheduled[]>;
}

export interface WorkflowRegistry {
  register(def: WorkflowDefinition): void;
  get(id: string, version?: string): WorkflowDefinition | undefined;
  list(): WorkflowDefinition[];
  registerMiddleware(mw: Middleware): void;
  middleware(): Middleware[];
}

export type EventFilter = (e: EventRecord) => boolean;

export interface EventBus {
  publish(event: EventRecord): Promise<void>;
  subscribe(
    name: string,
    handler: (e: EventRecord) => Promise<void> | void,
    filter?: EventFilter,
  ): () => void;
  broadcast(event: EventRecord): Promise<void>;
  replay(filter?: EventFilter): Promise<number>;
}

export interface MetricsCollector {
  snapshot(): Promise<MetricsSnapshot>;
  incr(name: string, value?: number, tags?: Record<string, string>): void;
  timing(name: string, ms: number, tags?: Record<string, string>): void;
}
