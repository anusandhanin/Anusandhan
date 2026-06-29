// Unified AI provider interface. All AI features in the app go through this
// type, regardless of underlying vendor (Gemini today, OpenAI/Gateway later).

export type AIRole = "system" | "user" | "assistant";

export type AIAttachment = {
  /** Original filename, used for prompts only. */
  name: string;
  /** Real MIME type from the upload (e.g. application/pdf, image/png). */
  mimeType: string;
  /** Raw bytes already fetched server-side. */
  data: Uint8Array;
};

export type AIMessage = {
  role: AIRole;
  content: string;
  attachments?: AIAttachment[];
};

export type AIGenerateOptions = {
  messages: AIMessage[];
  system?: string;
  /** Soft cap; provider will clamp to its model max. */
  maxOutputTokens?: number;
  temperature?: number;
  /** AbortSignal for timeouts and client disconnects. */
  signal?: AbortSignal;
};

export type AIJsonOptions<T> = AIGenerateOptions & {
  /** JSON schema (subset) the model must conform to. */
  schema: Record<string, unknown>;
  /** Optional runtime validator (e.g. zod parse) — recommended. */
  parse?: (value: unknown) => T;
};

export interface AIProvider {
  readonly name: string;
  generate(opts: AIGenerateOptions): Promise<string>;
  stream(opts: AIGenerateOptions): AsyncIterable<string>;
  json<T = unknown>(opts: AIJsonOptions<T>): Promise<T>;
}
