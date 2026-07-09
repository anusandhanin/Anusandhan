import type { Span, Trace, UUID } from "../types";
import type { MemoryStore } from "../storage/memory-store";

function uuid(): UUID {
  // deterministic-enough for observability IDs; not cryptographic
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface StartSpanOptions {
  name: string;
  kind: Span["kind"];
  traceId?: UUID;
  parentSpanId?: UUID;
  attributes?: Record<string, unknown>;
  environment?: string;
  version?: string;
}

export class Tracer {
  constructor(private store: MemoryStore) {}

  startSpan(opts: StartSpanOptions): Span {
    const span: Span = {
      spanId: uuid(),
      traceId: opts.traceId ?? uuid(),
      parentSpanId: opts.parentSpanId,
      name: opts.name,
      kind: opts.kind,
      startTime: new Date().toISOString(),
      status: "pending",
      attributes: opts.attributes,
      environment: opts.environment,
      version: opts.version,
      logs: [],
    };
    this.store.upsertSpan(span);
    return span;
  }

  finishSpan(span: Span, patch: Partial<Span> = {}) {
    const endTime = new Date().toISOString();
    const finished: Span = {
      ...span,
      ...patch,
      endTime,
      durationMs:
        new Date(endTime).getTime() - new Date(span.startTime).getTime(),
      status: patch.status ?? "ok",
    };
    this.store.upsertSpan(finished);
    return finished;
  }

  async withSpan<T>(
    opts: StartSpanOptions,
    fn: (span: Span) => Promise<T>,
  ): Promise<T> {
    const span = this.startSpan(opts);
    try {
      const result = await fn(span);
      this.finishSpan(span, { status: "ok" });
      return result;
    } catch (err) {
      this.finishSpan(span, {
        status: "error",
        errors: [
          {
            message: err instanceof Error ? err.message : String(err),
            type: err instanceof Error ? err.name : "Error",
            stack: err instanceof Error ? err.stack : undefined,
          },
        ],
      });
      throw err;
    }
  }

  getTrace(traceId: UUID): Trace | undefined {
    return this.store.getTrace(traceId);
  }
}
