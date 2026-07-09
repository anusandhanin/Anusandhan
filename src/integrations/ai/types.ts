/**
 * Unified AI integration types (Prompt 21 · slice 1).
 *
 * Interface-first: every consumer imports from `@/integrations/ai` and
 * never touches a provider SDK directly. Adapters below implement this
 * contract so providers stay swappable.
 */

export type AICapability =
  | "text"
  | "structured"
  | "stream"
  | "vision"
  | "reasoning"
  | "tool-calling"
  | "long-context"
  | "cheap"
  | "fast";

export type AIProviderId =
  | "lovable-gemini"
  | "lovable-openai"
  | "lovable-anthropic"
  | "lovable-mistral";

export interface AIModelSpec {
  id: string; // vendor/model string sent to Lovable AI Gateway
  provider: AIProviderId;
  capabilities: AICapability[];
  contextTokens: number;
  costPer1kInput: number; // relative units for routing
  costPer1kOutput: number;
  supportsFastMode: boolean;
}

export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AIGenerateRequest {
  messages: AIMessage[];
  capabilities?: AICapability[];
  maxTokens?: number;
  temperature?: number;
  fast?: boolean;
  /** optional cache key; when set, response is memoized (TTL below). */
  cacheKey?: string;
  cacheTtlMs?: number;
  /** per-user identifier used by rate limiter. */
  userId?: string;
  /** Force a specific model id (skips routing). */
  modelOverride?: string;
}

export interface AIGenerateResponse {
  text: string;
  model: string;
  provider: AIProviderId;
  usage?: { promptTokens?: number; completionTokens?: number };
  cached: boolean;
  attempts: number;
  latencyMs: number;
}

export interface AIStructuredRequest<T = unknown> extends AIGenerateRequest {
  schemaName: string;
  /** JSON schema describing the expected object shape. */
  jsonSchema: Record<string, unknown>;
  /** Optional validator applied to parsed output. */
  validate?: (value: unknown) => T;
}

export interface AIStructuredResponse<T = unknown> extends AIGenerateResponse {
  data: T;
}

export interface AIEmbeddingRequest {
  input: string | string[];
  model?: string;
  userId?: string;
}

export interface AIEmbeddingResponse {
  vectors: number[][];
  model: string;
  usage?: { promptTokens?: number };
}

export interface AIProviderAdapter {
  id: AIProviderId;
  models: AIModelSpec[];
  generateText(req: AIGenerateRequest, model: AIModelSpec): Promise<Omit<AIGenerateResponse, "cached" | "attempts" | "latencyMs">>;
  generateStructured?<T>(
    req: AIStructuredRequest<T>,
    model: AIModelSpec,
  ): Promise<Omit<AIStructuredResponse<T>, "cached" | "attempts" | "latencyMs">>;
  embeddings?(req: AIEmbeddingRequest): Promise<AIEmbeddingResponse>;
}

export class AIError extends Error {
  constructor(
    message: string,
    public readonly code: "rate_limit" | "credits" | "provider" | "validation" | "config" | "unknown",
    public readonly status?: number,
    public readonly provider?: AIProviderId,
  ) {
    super(message);
    this.name = "AIError";
  }
}
