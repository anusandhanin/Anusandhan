import type { MetricPoint, MetricKind } from "../types";
import type { MemoryStore } from "../storage/memory-store";

export class MetricsRegistry {
  constructor(private store: MemoryStore) {}

  record(
    name: string,
    value: number,
    kind: MetricKind = "gauge",
    tags?: MetricPoint["tags"],
  ) {
    this.store.writeMetric({
      name,
      value,
      kind,
      tags,
      timestamp: new Date().toISOString(),
    });
  }
  counter(name: string, delta = 1, tags?: MetricPoint["tags"]) {
    this.record(name, delta, "counter", tags);
  }
  gauge(name: string, value: number, tags?: MetricPoint["tags"]) {
    this.record(name, value, "gauge", tags);
  }
  histogram(name: string, value: number, tags?: MetricPoint["tags"]) {
    this.record(name, value, "histogram", tags);
  }

  /** Percentile over the last N samples of `name`. */
  percentile(name: string, p: number, sample = 1000): number | null {
    const points = this.store
      .listMetrics((m) => m.name === name)
      .slice(-sample)
      .map((m) => m.value)
      .sort((a, b) => a - b);
    if (!points.length) return null;
    const idx = Math.min(points.length - 1, Math.floor((p / 100) * points.length));
    return points[idx];
  }
}

/** Canonical metric names shipped with the platform. */
export const METRIC = {
  tokens: {
    prompt: "ai.tokens.prompt",
    completion: "ai.tokens.completion",
    cached: "ai.tokens.cached",
    reasoning: "ai.tokens.reasoning",
    embedding: "ai.tokens.embedding",
    image: "ai.tokens.image",
    audio: "ai.tokens.audio",
    video: "ai.tokens.video",
    total: "ai.tokens.total",
  },
  latency: {
    firstToken: "ai.latency.first_token_ms",
    completion: "ai.latency.completion_ms",
    provider: "ai.latency.provider_ms",
    workflow: "workflow.latency_ms",
    agent: "agent.latency_ms",
    db: "db.latency_ms",
    vector: "vector.latency_ms",
    cache: "cache.latency_ms",
  },
  cost: {
    request: "cost.request",
    perProvider: "cost.per_provider",
    perAgent: "cost.per_agent",
    perStudent: "cost.per_student",
    daily: "cost.daily",
    monthly: "cost.monthly",
  },
  cache: {
    hits: "cache.hits",
    misses: "cache.misses",
    ratio: "cache.hit_ratio",
    evictions: "cache.evictions",
  },
  provider: {
    success: "provider.success",
    failure: "provider.failure",
    timeout: "provider.timeout",
    quality: "provider.quality_score",
    availability: "provider.availability",
  },
  queue: {
    length: "queue.length",
    waitMs: "queue.wait_ms",
    processingMs: "queue.processing_ms",
    dropped: "queue.dropped",
    failed: "queue.failed",
    completed: "queue.completed",
  },
  workflow: {
    duration: "workflow.duration_ms",
    success: "workflow.success",
    failure: "workflow.failure",
    retries: "workflow.retries",
  },
  evaluation: {
    overall: "eval.overall",
    grounded: "eval.groundedness",
    hallucination: "eval.hallucination_rate",
    accuracy: "eval.accuracy",
    safety: "eval.safety",
    toxicity: "eval.toxicity",
  },
  student: {
    questions: "student.questions_asked",
    sessions: "student.sessions",
    studyTime: "student.study_time_ms",
    streak: "student.streak_days",
    quizAcc: "student.quiz_accuracy",
    mockScore: "student.mock_score",
    engagement: "student.engagement",
  },
  agent: {
    status: "agent.status",
    heartbeat: "agent.heartbeat",
    memory: "agent.memory_mb",
    cpu: "agent.cpu_pct",
    errors: "agent.error_rate",
    restarts: "agent.restarts",
    uptime: "agent.uptime_s",
  },
  error: {
    frequency: "error.frequency",
    validation: "error.validation",
    llm: "error.llm",
    timeout: "error.timeout",
    provider: "error.provider",
    network: "error.network",
  },
} as const;
