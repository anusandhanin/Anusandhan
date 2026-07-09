// Types for the AI Benchmark Suite.
// Additive, provider-agnostic, in-process. No external dependencies.

export type BenchmarkCategory =
  | "general-qa"
  | "educational"
  | "notes"
  | "mock-generation"
  | "flashcards"
  | "ocr"
  | "coding"
  | "knowledge-graph"
  | "planner"
  | "analytics"
  | "reasoning"
  | "conversation"
  | "multilingual"
  | "vision"
  | "pdf"
  | "exams";

export type ProviderId =
  | "openai"
  | "google"
  | "anthropic"
  | "deepseek"
  | "xai"
  | "mistral"
  | "openrouter"
  | "ollama"
  | "vllm"
  | "lmstudio"
  | (string & {});

export interface ModelRef {
  provider: ProviderId;
  model: string;
  label?: string;
}

export interface BenchmarkPrompt {
  id: string;
  category: BenchmarkCategory;
  subject?: string;
  grade?: string;
  language?: string;
  difficulty?: "easy" | "medium" | "hard";
  prompt: string;
  expected?: string;
  rubric?: string[];
  reference?: string;
  metadata?: Record<string, unknown>;
}

export interface BenchmarkDataset {
  id: string;
  category: BenchmarkCategory;
  description?: string;
  prompts: BenchmarkPrompt[];
}

export interface ProviderResponse {
  output: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
  timeToFirstTokenMs?: number;
  cost?: number;
  error?: string;
  retries?: number;
  timedOut?: boolean;
  malformedJson?: boolean;
  schemaViolation?: boolean;
}

export type ProviderInvoker = (
  model: ModelRef,
  prompt: BenchmarkPrompt,
) => Promise<ProviderResponse>;

export type Judge = (
  prompt: BenchmarkPrompt,
  response: ProviderResponse,
) => Promise<JudgeScore> | JudgeScore;

export interface JudgeScore {
  accuracy: number;             // 0..1
  reasoning?: number;           // 0..1
  formatting?: number;          // 0..1
  completeness?: number;        // 0..1
  creativity?: number;          // 0..1
  determinism?: number;         // 0..1
  hallucination?: number;       // 0..1 (0 = none)
  rubricScore?: number;         // 0..1
  educational?: EducationalScore;
  ocr?: OcrScore;
  notes?: string;
}

export interface EducationalScore {
  studentUnderstanding?: number;
  tutorQuality?: number;
  learningEffectiveness?: number;
  readability?: number;
  ageAdaptation?: number;
  examReadiness?: number;
  curriculumAlignment?: number;
}

export interface OcrScore {
  characterAccuracy?: number;
  tableAccuracy?: number;
  formulaAccuracy?: number;
  imageUnderstanding?: number;
  layoutPreservation?: number;
}

export interface BenchmarkResult {
  id: string;
  runId: string;
  timestamp: number;
  model: ModelRef;
  prompt: BenchmarkPrompt;
  response: ProviderResponse;
  score: JudgeScore;
}

export interface BenchmarkRunSummary {
  runId: string;
  startedAt: number;
  finishedAt: number;
  datasetIds: string[];
  models: ModelRef[];
  totals: {
    prompts: number;
    results: number;
    errors: number;
  };
}

export interface ProviderAggregate {
  model: ModelRef;
  category?: BenchmarkCategory;
  samples: number;
  accuracy: number;
  reasoning: number;
  hallucination: number;
  formatting: number;
  completeness: number;
  latencyP50: number;
  latencyP95: number;
  latencyP99: number;
  tokensIn: number;
  tokensOut: number;
  cost: number;
  errorRate: number;
  retryRate: number;
  timeoutRate: number;
  malformedJsonRate: number;
}

export interface LeaderboardEntry extends ProviderAggregate {
  rank: number;
  composite: number;
}

export interface Recommendation {
  category: BenchmarkCategory;
  best: ModelRef;
  reason: string;
  composite: number;
  runnersUp: Array<{ model: ModelRef; composite: number }>;
}

export interface Regression {
  model: ModelRef;
  category: BenchmarkCategory;
  metric: keyof ProviderAggregate;
  previous: number;
  current: number;
  deltaPct: number;
  severity: "info" | "warn" | "critical";
}

export type ExportFormat = "json" | "csv" | "markdown" | "html";
