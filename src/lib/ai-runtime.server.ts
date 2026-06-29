// Server-only runtime for AI server functions. Kept out of the client graph
// by the `.server.ts` filename rule. Server-function handlers import this
// dynamically inside their handler body so the import is stripped from the
// client bundle.
import { fetchAttachments } from "@/server/ai/files.server";
import { getAIProvider, type AIMessage } from "@/server/ai/index.server";
import { PROMPTS } from "@/server/ai/prompts.server";
import { checkRateLimit } from "@/server/ai/rate-limit.server";

type JsonPrim = string | number | boolean | null;
type JsonValue = JsonPrim | JsonValue[] | { [k: string]: JsonValue };
type JsonObject = { [k: string]: JsonValue };

export type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

export type Attachment = {
  bucket: string;
  path: string;
  name: string;
  mimeType: string;
};

export async function runJson(
  ctx: Ctx,
  system: string,
  userText: string,
  schema: Record<string, unknown>,
  attachments?: Attachment[],
): Promise<JsonObject> {
  checkRateLimit(ctx.userId);
  const atts = await fetchAttachments(ctx.supabase, attachments);
  const messages: AIMessage[] = [{ role: "user", content: userText, attachments: atts }];
  const provider = getAIProvider();
  const result = await provider.json<JsonObject>({ messages, system, schema });
  return (result ?? {}) as JsonObject;
}

export async function runText(
  ctx: Ctx,
  system: string,
  userText: string,
  attachments?: Attachment[],
): Promise<string> {
  checkRateLimit(ctx.userId);
  const atts = await fetchAttachments(ctx.supabase, attachments);
  const messages: AIMessage[] = [{ role: "user", content: userText, attachments: atts }];
  const provider = getAIProvider();
  return provider.generate({ messages, system });
}

export { PROMPTS };
