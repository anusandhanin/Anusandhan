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

import type { AIMessage } from "@/server/ai/index.server";
import { PROMPTS } from "@/server/ai/prompts.server";
import { fetchAttachments } from "@/server/ai/files.server";
import { checkRateLimit } from "@/server/ai/rate-limit.server";
import { AIError, safeLog } from "@/server/ai/errors.server";
import { buildRamanContext } from "@/server/ai/raman-context.server";
import { buildWorkingMemory } from "@/server/ai/raman-working-memory.server";
import { buildSelfReview } from "@/server/ai/raman-self-review.server";
import { buildKbContext, type KbCitation } from "@/server/ai/raman-kb.server";
import { buildPyqInsight, type PyqInsight } from "@/server/ai/raman-pyq.server";
import { makeProvider, newTraceId, shouldFailover, type ProviderSpec } from "@/server/ai/resilience.server";
import { chainFor } from "@/server/ai/routing.server";

const AI_DEBUG = process.env.NODE_ENV !== "production";

function surfaceToKind(surface: string): string {
  if (surface === "mentor") return "mentor";
  if (surface === "doubt") return "doubt";
  return "doubt"; // tutor + homework → reasoning capability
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
  conversationId: z.string().max(80).optional(),
  subject: z.string().max(80).optional(),
  chapter: z.string().max(120).optional(),
  concept: z.string().max(120).optional(),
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

          // Phase 15.1 — Raman Context Engine: prepend verified learner context.
          // Bounded to 2.5s so a slow DB never delays the first token.
          let systemBase = system;
          try {
            const ctx = await Promise.race([
              buildRamanContext(supabase, userId),
              new Promise<string>((resolve) => setTimeout(() => resolve(""), 2500)),
            ]);
            if (ctx) systemBase = `${system}\n\n${ctx}`;
          } catch { /* best-effort; never block chat on context lookup */ }

          // Phase 15.2 — Working Memory: derive session-scoped notes from thread.
          try {
            const wm = buildWorkingMemory(body.messages);
            if (wm) systemBase = `${systemBase}\n\n${wm}`;
          } catch { /* best-effort */ }

          // Phase 11.1 — Learning Map awareness with evidence.
          // If the last user turn mentions a known concept, pull its explanation
          // so Raman can offer a natural, evidence-based detour without blocking.
          let systemWithMap = systemBase;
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
                const { data: exp } = await supabase.rpc("get_concept_explanation", { _slug: hit.slug });
                type Exp = {
                  mastery: number;
                  weak_prereqs: { title: string; mastery: number }[];
                  evidence: { label: string }[];
                  prediction: { downstream_count: number; sessions_to_master: number; wrong_quiz_questions: number };
                };
                const e = exp as unknown as Exp | null;
                if (e && (e.weak_prereqs?.length || e.prediction?.wrong_quiz_questions)) {
                  const reasons = (e.evidence ?? []).slice(0, 3).map((x) => `• ${x.label}`).join("\n");
                  const weak = (e.weak_prereqs ?? []).slice(0, 3)
                    .map((p) => `${p.title} (${Math.round(Number(p.mastery) * 100)}%)`).join(", ");
                  systemWithMap = `${systemBase}

LEARNING-MAP CONTEXT (do not mention this label to the learner):
The learner asked about "${hit.title}". Evidence from their history:
${reasons}
${weak ? `Weak prerequisites: ${weak}.` : ""}
${e.prediction?.downstream_count ? `Mastering this unlocks ~${e.prediction.downstream_count} downstream concepts.` : ""}
${e.prediction?.sessions_to_master ? `They're ~${e.prediction.sessions_to_master} focused sessions from mastery.` : ""}

If offering a detour, be transparent about WHY (cite one specific piece of evidence in plain language). Never block. If they say continue, teach the requested topic anyway.`;
                }
              }
            }
          } catch { /* best-effort; never block chat on graph lookup */ }
          // Slice 6 — Academic Knowledge Base retrieval (RAG grounding).
          // Slice 5 — PYQ Intelligence retrieval (parallel; shared 2.5s budget).
          // Both are best-effort and never block the first token.
          let kbCitations: KbCitation[] = [];
          let pyqInsight: PyqInsight | null = null;
          try {
            const lastUser = [...body.messages].reverse().find((m) => m.role === "user")?.content ?? "";
            if (lastUser.trim().length > 5) {
              const timeout = <T,>(fallback: T) =>
                new Promise<T>((resolve) => setTimeout(() => resolve(fallback), 2500));
              const [kb, pyq] = await Promise.all([
                Promise.race([
                  buildKbContext(supabase, lastUser, { subject: body.subject ?? null }),
                  timeout({ systemBlock: "", citations: [] as KbCitation[] }),
                ]),
                Promise.race([
                  buildPyqInsight(supabase, userId, lastUser, { subject: body.subject ?? null }),
                  timeout({ systemBlock: "", insight: null as PyqInsight | null }),
                ]),
              ]);
              if (kb.systemBlock) systemWithMap = `${systemWithMap}\n\n${kb.systemBlock}`;
              kbCitations = kb.citations;
              if (pyq.systemBlock) systemWithMap = `${systemWithMap}\n\n${pyq.systemBlock}`;
              pyqInsight = pyq.insight;
            }
          } catch { /* best-effort */ }




          const traceId = newTraceId();
          const chain = chainFor(surfaceToKind(body.surface));
          safeLog("chat", { traceId, phase: "dispatch", surface: body.surface, chain: chain.map((s) => `${s.key}${s.model ? `:${s.model}` : ""}`) });
          const encoder = new TextEncoder();

          // Try each provider in the chain; failover only if the first chunk
          // hasn't been committed to the client yet. Once tokens have shipped
          // we cannot rewind, so late failures surface as stream errors.
          const attempted: Array<{ provider: string; model?: string; ok: boolean; code?: string }> = [];
          let committedMeta: { provider: string; model?: string } | null = null;

          const stream = new ReadableStream({
            async start(controller) {
              let fullResponse = "";
              let lastErr: AIError | null = null;

              for (let i = 0; i < chain.length; i++) {
                const spec: ProviderSpec = chain[i];
                const provider = makeProvider(spec);
                try {
                  let committed = false;
                  for await (const chunk of provider.stream({ messages, system: systemWithMap })) {
                    if (!committed) {
                      committed = true;
                      committedMeta = { provider: spec.key, model: spec.model };
                      attempted.push({ provider: spec.key, model: spec.model, ok: true });
                      safeLog("chat", { traceId, phase: "committed", provider: spec.key, model: spec.model });
                      if (kbCitations.length > 0) {
                        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ citations: kbCitations })}\n\n`));
                      }
                      if (pyqInsight) {
                        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ pyq_insight: pyqInsight })}\n\n`));
                      }
                    }
                    fullResponse += chunk;
                    controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta: chunk })}\n\n`));
                  }
                  controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true, ...(AI_DEBUG ? { traceId, provider: spec.key, model: spec.model } : {}) })}\n\n`));

                  // Fire-and-forget analytics + silent self-review.
                  try {
                    const { review, signals, quality_score } = buildSelfReview(body.messages, fullResponse);
                    void supabase.from("raman_analytics_events").insert({
                      user_id: userId,
                      conversation_id: body.conversationId ?? null,
                      surface: body.surface,
                      event_type: "raman_response",
                      subject: body.subject ?? null,
                      chapter: body.chapter ?? null,
                      concept: body.concept ?? null,
                      quality_score,
                      self_review: review,
                      signals: {
                        ...(signals as unknown as Record<string, unknown>),
                        pyq: pyqInsight ? {
                          hit: pyqInsight.found ? 1 : 0,
                          asked_count: pyqInsight.asked_count,
                          similar_returned: pyqInsight.similar.length,
                          latency_ms: pyqInsight.analytics.latency_ms,
                          importance: pyqInsight.importance.score,
                          low_confidence: pyqInsight.low_confidence,
                        } : { hit: 0 },
                      },
                    }).then(({ error }) => { if (error) safeLog("analytics", { error: error.message }); });
                  } catch (e) { safeLog("analytics", { error: String(e) }); }
                  controller.close();
                  return;
                } catch (err) {
                  const e = err instanceof AIError ? err : new AIError("unknown", "Provider error");
                  lastErr = e;
                  attempted.push({ provider: spec.key, model: spec.model, ok: false, code: e.code });
                  safeLog("chat", { traceId, phase: "attempt_failed", provider: spec.key, model: spec.model, code: e.code, committed: !!committedMeta });
                  // If we've already streamed tokens we cannot recover — bubble out.
                  if (committedMeta) {
                    const safe = { code: e.code, message: e.message, ...(AI_DEBUG ? { traceId, ...committedMeta, attempted } : {}) };
                    controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: safe })}\n\n`));
                    controller.close();
                    return;
                  }
                  // Not committed: try next provider if this code is failover-eligible.
                  if (!shouldFailover(e.code) && i < chain.length - 1) continue;
                }
              }

              // Exhausted the chain without committing.
              const finalErr = lastErr ?? new AIError("upstream", "All AI providers failed.", 502);
              const safe = { code: finalErr.code, message: finalErr.message, ...(AI_DEBUG ? { traceId, attempted } : {}) };
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: safe })}\n\n`));
              controller.close();
            },
          });

          return new Response(stream, {
            headers: {
              "content-type": "text/event-stream; charset=utf-8",
              "cache-control": "no-cache, no-transform",
              "x-accel-buffering": "no",
              "x-trace-id": traceId,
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
