// Streaming chat endpoint. All chat surfaces (Raman Tutor / Nova / Doubt
// Solver / Homework Solver / Mentor chat) call this single route.
//
// Wire format (NDJSON-over-text/event-stream-lite):
//   data: {"delta":"...partial text..."}\n
//   data: {"done":true}\n
//   data: {"error":{"code":"...","message":"..."}}\n
//
// The browser never sees the model id, the provider name, or the API key.

import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { getAIProvider, type AIMessage } from "@/server/ai/index.server";
import { PROMPTS } from "@/server/ai/prompts.server";
import { fetchAttachments } from "@/server/ai/files.server";
import { checkRateLimit } from "@/server/ai/rate-limit.server";
import { AIError, safeLog } from "@/server/ai/errors.server";

const AI_DEBUG = process.env.NODE_ENV !== "production";

function providerMeta(provider: ReturnType<typeof getAIProvider>) {
  const [providerName, ...modelParts] = provider.name.split(":");
  return { provider: providerName || provider.name, model: modelParts.join(":") || provider.name };
}

const AttachmentSchema = z.object({
  bucket: z.string().min(1).max(100),
  path: z.string().min(1).max(500),
  name: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(100),
});

const MessageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().max(20_000),
  attachments: z.array(AttachmentSchema).max(6).optional(),
});

const BodySchema = z.object({
  messages: z.array(MessageSchema).min(1).max(40),
  surface: z.enum(["tutor", "doubt", "mentor", "homework"]).default("tutor"),
  mode: z.string().max(40).optional(),
});

async function authenticate(request: Request) {
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) throw new AIError("unauthorized", "Sign in to use AI.", 401);
  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    },
  );
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new AIError("unauthorized", "Your session has expired.", 401);
  return { supabase, userId: data.user.id };
}

export const Route = createFileRoute("/api/ai/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { supabase, userId } = await authenticate(request);
          checkRateLimit(userId);

          const json = await request.json().catch(() => null);
          const parsed = BodySchema.safeParse(json);
          if (!parsed.success) {
            throw new AIError("invalid_input", "Invalid request.", 400);
          }
          const body = parsed.data;

          // Build message list with attachments resolved server-side.
          const messages: AIMessage[] = [];
          for (const m of body.messages) {
            const atts = await fetchAttachments(supabase, m.attachments);
            messages.push({ role: m.role, content: m.content, attachments: atts });
          }

          const system =
            body.surface === "doubt" ? PROMPTS.doubt(body.mode || "detailed")
            : body.surface === "mentor" ? PROMPTS.mentor
            : PROMPTS.tutor;

          // Phase 11 — Learning Map awareness: if the last user turn mentions a
          // known concept, look up weak prerequisites and inject a natural note
          // so Raman can offer a detour without blocking.
          let systemWithMap = system;
          try {
            const lastUser = [...body.messages].reverse().find((m) => m.role === "user")?.content ?? "";
            const q = lastUser.slice(0, 400).toLowerCase();
            if (q.length > 4) {
              const { data: matches } = await supabase
                .from("concepts")
                .select("slug, title")
                .limit(200);
              const hit = (matches ?? []).find((c) => q.includes(c.title.toLowerCase()));
              if (hit) {
                const { data: prereqs } = await supabase.rpc("check_concept_prerequisites", { _concept_slug: hit.slug });
                type PR = { prereq_title: string; mastery: number; status: string };
                const weak = ((prereqs ?? []) as PR[]).filter((p) => Number(p.mastery) < 0.6);
                if (weak.length) {
                  const list = weak.slice(0, 3).map((p) => `${p.prereq_title} (${Math.round(Number(p.mastery) * 100)}%)`).join(", ");
                  systemWithMap = `${system}\n\nLEARNING-MAP CONTEXT (do not mention this label to the learner):\nThe learner asked about "${hit.title}". Their weak prerequisite concepts are: ${list}. Offer a short, warm detour to review one of these before continuing — the learner keeps the choice. Never block. If they say continue, teach the requested topic anyway.`;
                }
              }
            }
          } catch { /* best-effort; never block chat on graph lookup */ }



          const provider = getAIProvider();
          const meta = providerMeta(provider);
          const encoder = new TextEncoder();
          const stream = new ReadableStream({
            async start(controller) {
              try {
                for await (const chunk of provider.stream({ messages, system: systemWithMap })) {
                  controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta: chunk })}\n\n`));
                }

                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
              } catch (err) {
                const safe = err instanceof AIError
                  ? {
                      code: err.code,
                      message: err.message,
                      ...(AI_DEBUG ? { ...meta, ...(err.debug ?? {}), stack: err.stack } : {}),
                    }
                  : { code: "unknown", message: "Something went wrong." };
                safeLog("chat", { surface: body.surface, error: String(err), stack: err instanceof Error ? err.stack : undefined, debug: err instanceof AIError ? err.debug : undefined });
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: safe })}\n\n`));
              } finally {
                controller.close();
              }
            },
          });

          return new Response(stream, {
            headers: {
              "content-type": "text/event-stream; charset=utf-8",
              "cache-control": "no-cache, no-transform",
              "x-accel-buffering": "no",
              ...(AI_DEBUG ? { "x-ai-provider": meta.provider, "x-ai-model": meta.model } : {}),
            },
          });
        } catch (err) {
          const e = err instanceof AIError ? err : new AIError("unknown", "Something went wrong.");
          return new Response(
            JSON.stringify({
              error: { code: e.code, message: e.message },
              ...(AI_DEBUG ? { debug: { ...(e.debug ?? {}), stack: err instanceof Error ? err.stack : undefined } } : {}),
            }),
            { status: e.status, headers: { "content-type": "application/json" } },
          );
        }
      },
    },
  },
});
