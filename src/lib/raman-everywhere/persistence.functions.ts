/**
 * P7 — Raman persistence server functions.
 *
 * Durable, per-user Raman state (conversations, messages, artifacts)
 * with RLS enforced as the authenticated caller. Streaming, provider
 * routing, and token budgeting live in the existing AI server layer;
 * these functions are the persistence spine those pipelines call.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const RATE_LIMIT_PER_MINUTE = 30;

/** List the caller's recent conversations. */
export const listRamanConversations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { limit?: number }) => z.object({ limit: z.number().min(1).max(100).default(30) }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("raman_conversations")
      .select("id, title, surface, updated_at, last_message_at")
      .order("updated_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

/** Load a conversation + messages. */
export const getRamanConversation = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string }) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const [conv, msgs] = await Promise.all([
      context.supabase.from("raman_conversations").select("*").eq("id", data.id).maybeSingle(),
      context.supabase.from("raman_messages").select("*").eq("conversation_id", data.id).order("created_at"),
    ]);
    if (conv.error) throw new Error(conv.error.message);
    if (msgs.error) throw new Error(msgs.error.message);
    return { conversation: conv.data, messages: msgs.data ?? [] };
  });

/** Create a conversation (optimistic — client may pass its own id). */
export const createRamanConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id?: string; title?: string; surface?: string; context?: unknown }) =>
    z.object({
      id: z.string().uuid().optional(),
      title: z.string().max(200).default("New conversation"),
      surface: z.string().max(64).optional(),
      context: z.record(z.string(), z.unknown()).default({}),
    }).parse(i))
  .handler(async ({ data, context }) => {
    const insert = {
      ...(data.id ? { id: data.id } : {}),
      user_id: context.userId,
      title: data.title,
      surface: data.surface ?? null,
      context: data.context as never,
    };
    const { data: row, error } = await context.supabase
      .from("raman_conversations").insert(insert as never).select().single();

    if (error) throw new Error(error.message);
    return row;
  });

/** Append a message; enforces soft per-minute rate limit. */
export const appendRamanMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: {
    conversation_id: string;
    role: "user" | "assistant" | "system";
    content: string;
    context?: unknown;
    tokens_prompt?: number;
    tokens_completion?: number;
    model?: string;
    provider?: string;
  }) => z.object({
    conversation_id: z.string().uuid(),
    role: z.enum(["user", "assistant", "system"]),
    content: z.string().min(1).max(50_000),
    context: z.record(z.string(), z.unknown()).default({}),
    tokens_prompt: z.number().int().nonnegative().optional(),
    tokens_completion: z.number().int().nonnegative().optional(),
    model: z.string().max(120).optional(),
    provider: z.string().max(64).optional(),
  }).parse(i))
  .handler(async ({ data, context }) => {
    // Rate check (user-role only).
    if (data.role === "user") {
      const bucket = new Date();
      bucket.setSeconds(0, 0);
      const iso = bucket.toISOString();
      const { data: b } = await context.supabase
        .from("raman_rate_buckets").select("count").eq("bucket", iso).maybeSingle();
      if (b && b.count >= RATE_LIMIT_PER_MINUTE) {
        throw new Error("Rate limit reached. Please slow down for a moment.");
      }
      await context.supabase.from("raman_rate_buckets")
        .upsert({ user_id: context.userId, bucket: iso, count: (b?.count ?? 0) + 1 });
    }

    const { data: row, error } = await context.supabase
      .from("raman_messages")
      .insert({ ...data, user_id: context.userId } as never)
      .select().single();

    if (error) throw new Error(error.message);
    return row;
  });

/** Persist a generated artifact (note, flashcards, mindmap, …). */
export const saveRamanArtifact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: {
    conversation_id?: string; message_id?: string;
    kind: "note" | "flashcards" | "mindmap" | "infographic" | "quiz" | "summary" | "other";
    title: string; payload: unknown;
  }) => z.object({
    conversation_id: z.string().uuid().optional(),
    message_id: z.string().uuid().optional(),
    kind: z.enum(["note","flashcards","mindmap","infographic","quiz","summary","other"]),
    title: z.string().min(1).max(200),
    payload: z.record(z.string(), z.unknown()),
  }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("raman_artifacts")
      .insert({ ...data, user_id: context.userId } as never)
      .select().single();

    if (error) throw new Error(error.message);
    return row;
  });

/** Simple text search across a user's conversations + artifacts. */
export const searchRaman = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { q: string; limit?: number }) =>
    z.object({ q: z.string().min(1).max(200), limit: z.number().min(1).max(50).default(20) }).parse(i))
  .handler(async ({ data, context }) => {
    const like = `%${data.q.replace(/[%_]/g, "\\$&")}%`;
    const [convs, arts, msgs] = await Promise.all([
      context.supabase.from("raman_conversations").select("id,title,updated_at")
        .ilike("title", like).order("updated_at", { ascending: false }).limit(data.limit),
      context.supabase.from("raman_artifacts").select("id,kind,title,updated_at,conversation_id")
        .ilike("title", like).order("updated_at", { ascending: false }).limit(data.limit),
      context.supabase.from("raman_messages").select("id,conversation_id,content,created_at")
        .ilike("content", like).order("created_at", { ascending: false }).limit(data.limit),
    ]);
    return {
      conversations: convs.data ?? [],
      artifacts:     arts.data ?? [],
      messages:      msgs.data ?? [],
    };
  });
