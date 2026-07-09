/**
 * Lovable AI Gateway adapter.
 *
 * Server-only. Talks to the Gateway's OpenAI-compatible endpoint via
 * `fetch` — no AI SDK dependency required. Handles chat completions and
 * embeddings for every Gateway-hosted model (Gemini, GPT, Claude,
 * Mistral) behind a single adapter identity per vendor.
 */
import {
  type AIProviderAdapter,
  type AIProviderId,
  type AIModelSpec,
  type AIGenerateRequest,
  type AIStructuredRequest,
  type AIEmbeddingRequest,
  type AIEmbeddingResponse,
  AIError,
} from "../types";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";

function apiKey(): string {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new AIError("LOVABLE_API_KEY missing", "config");
  return key;
}

async function chatCompletion(body: Record<string, unknown>, provider: AIProviderId) {
  const res = await fetch(`${GATEWAY_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey(),
      "X-Lovable-AIG-SDK": "lovable-integrations-ai/1",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    const code =
      res.status === 429 ? "rate_limit" : res.status === 402 ? "credits" : "provider";
    throw new AIError(`gateway ${res.status}: ${text.slice(0, 300)}`, code, res.status, provider);
  }
  return (await res.json()) as {
    choices: Array<{ message: { content: string } }>;
    model: string;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
}

function toBody(req: AIGenerateRequest, modelId: string) {
  const body: Record<string, unknown> = {
    model: modelId,
    messages: req.messages,
  };
  if (req.maxTokens !== undefined) body.max_tokens = req.maxTokens;
  if (req.temperature !== undefined) body.temperature = req.temperature;
  return body;
}

function buildAdapter(provider: AIProviderId, models: AIModelSpec[]): AIProviderAdapter {
  return {
    id: provider,
    models,
    async generateText(req, model) {
      const body = toBody(req, model.id);
      if (req.fast && model.supportsFastMode) body.service_tier = "priority";
      const out = await chatCompletion(body, provider);
      return {
        text: out.choices[0]?.message?.content ?? "",
        model: out.model ?? model.id,
        provider,
        usage: {
          promptTokens: out.usage?.prompt_tokens,
          completionTokens: out.usage?.completion_tokens,
        },
      };
    },
    async generateStructured<T>(req: AIStructuredRequest<T>, model: AIModelSpec) {
      const body = toBody(req, model.id);
      body.response_format = {
        type: "json_schema",
        json_schema: { name: req.schemaName, schema: req.jsonSchema, strict: true },
      };
      const out = await chatCompletion(body, provider);
      const raw = out.choices[0]?.message?.content ?? "{}";
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new AIError("structured output was not valid JSON", "validation", 200, provider);
      }
      const data = (req.validate ? req.validate(parsed) : (parsed as T));
      return {
        text: raw,
        model: out.model ?? model.id,
        provider,
        data,
        usage: {
          promptTokens: out.usage?.prompt_tokens,
          completionTokens: out.usage?.completion_tokens,
        },
      };
    },
    async embeddings(req: AIEmbeddingRequest): Promise<AIEmbeddingResponse> {
      const res = await fetch(`${GATEWAY_URL}/embeddings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Lovable-API-Key": apiKey(),
          "X-Lovable-AIG-SDK": "lovable-integrations-ai/1",
        },
        body: JSON.stringify({
          model: req.model ?? "google/gemini-embedding-001",
          input: req.input,
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        const code =
          res.status === 429 ? "rate_limit" : res.status === 402 ? "credits" : "provider";
        throw new AIError(`embeddings ${res.status}: ${text.slice(0, 300)}`, code, res.status, provider);
      }
      const json = (await res.json()) as {
        data: Array<{ embedding: number[] }>;
        model: string;
        usage?: { prompt_tokens?: number };
      };
      return {
        vectors: json.data.map((d) => d.embedding),
        model: json.model,
        usage: { promptTokens: json.usage?.prompt_tokens },
      };
    },
  };
}

export const lovableGeminiAdapter = buildAdapter("lovable-gemini", [
  {
    id: "google/gemini-3-flash-preview",
    provider: "lovable-gemini",
    capabilities: ["text", "structured", "stream", "vision", "fast", "cheap", "long-context"],
    contextTokens: 1_000_000,
    costPer1kInput: 0.1,
    costPer1kOutput: 0.3,
    supportsFastMode: false,
  },
  {
    id: "google/gemini-2.5-pro",
    provider: "lovable-gemini",
    capabilities: ["text", "structured", "vision", "reasoning", "long-context", "tool-calling"],
    contextTokens: 2_000_000,
    costPer1kInput: 1.25,
    costPer1kOutput: 5.0,
    supportsFastMode: false,
  },
  {
    id: "google/gemini-2.5-flash-lite",
    provider: "lovable-gemini",
    capabilities: ["text", "cheap", "fast"],
    contextTokens: 1_000_000,
    costPer1kInput: 0.05,
    costPer1kOutput: 0.2,
    supportsFastMode: false,
  },
]);

export const lovableOpenAIAdapter = buildAdapter("lovable-openai", [
  {
    id: "openai/gpt-5",
    provider: "lovable-openai",
    capabilities: ["text", "structured", "vision", "reasoning", "tool-calling"],
    contextTokens: 400_000,
    costPer1kInput: 2.5,
    costPer1kOutput: 10.0,
    supportsFastMode: true,
  },
  {
    id: "openai/gpt-5-mini",
    provider: "lovable-openai",
    capabilities: ["text", "structured", "vision", "cheap"],
    contextTokens: 400_000,
    costPer1kInput: 0.25,
    costPer1kOutput: 1.0,
    supportsFastMode: true,
  },
  {
    id: "openai/gpt-5-nano",
    provider: "lovable-openai",
    capabilities: ["text", "cheap", "fast"],
    contextTokens: 400_000,
    costPer1kInput: 0.05,
    costPer1kOutput: 0.2,
    supportsFastMode: false,
  },
]);
