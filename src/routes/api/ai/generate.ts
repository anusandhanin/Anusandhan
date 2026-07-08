// Unified generator endpoint. Mirrors src/lib/ai.functions.ts and replaces
// the createServerFn-based approach (which can't statically import server-only
// modules from a client-graph file). Client wrappers in ai.functions.ts fetch
// this endpoint with the user's Supabase access token.

import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { AIMessage } from "@/server/ai/index.server";
import { PROMPTS } from "@/server/ai/prompts.server";
import { fetchAttachments } from "@/server/ai/files.server";
import { checkRateLimit } from "@/server/ai/rate-limit.server";
import { AIError, safeLog } from "@/server/ai/errors.server";
import { newTraceId, runResilient, type RunContext } from "@/server/ai/resilience.server";
import { chainFor } from "@/server/ai/routing.server";
import { beginTrace, transition, getTrace } from "@/server/ai/recovery.server";
import { repairQuestions, repairFlashcards, scoreQuiz, scoreFlashcards } from "@/server/ai/repair.server";
import { continueIfTruncated } from "@/server/ai/continuation.server";

const AI_DEBUG_FULL = process.env.NODE_ENV !== "production";

// Safe provider diagnostics that are OK to return in production.
// Excludes raw response bodies, headers, request payloads, and stacks.
function safeDebug(debug: Record<string, unknown> | undefined) {
  if (!debug) return undefined;
  const out: Record<string, unknown> = {};
  for (const k of [
    "provider", "model", "endpoint", "providerStatus", "statusText", "suggestedModel",
    "traceId", "kind", "retryCount", "fallbackCount", "fallbackChain", "attempted",
  ]) {
    if (debug[k] !== undefined) out[k] = debug[k];
  }
  // Extract a short upstream message if present, without leaking full body.
  const pr = debug.providerResponse as { error?: { message?: string; type?: string } } | undefined;
  if (pr?.error?.message) out.providerMessage = String(pr.error.message).slice(0, 240);
  if (pr?.error?.type) out.providerErrorType = String(pr.error.type);
  return out;
}


const AttachmentSchema = z.object({
  bucket: z.string().min(1).max(100),
  path: z.string().min(1).max(500),
  name: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(100),
});

const Base = {
  prompt: z.string().min(1).max(20_000).optional(),
  topic: z.string().min(1).max(500).optional(),
  attachments: z.array(AttachmentSchema).max(6).optional(),
  examContext: z.string().max(4_000).optional(),
};

const BodySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("notes"), ...Base, format: z.string().max(40).default("summary") }),
  z.object({ kind: z.literal("quiz"), ...Base,
    count: z.number().int().min(1).max(30).default(10),
    difficulty: z.string().max(20).default("mixed"),
    type: z.string().max(40).default("mcq"),
  }),
  z.object({ kind: z.literal("mock"), ...Base,
    exam: z.string().min(1).max(80),
    durationMinutes: z.number().int().min(5).max(360).default(60),
    totalQuestions: z.number().int().min(5).max(200).default(30),
    subject: z.string().max(200).optional(),
    chapters: z.array(z.string().max(200)).max(30).optional(),
    difficulty: z.string().max(20).optional(),
    language: z.string().max(40).optional(),
    types: z.array(z.string().max(40)).max(20).optional(),
  }),
  z.object({ kind: z.literal("flashcards"), ...Base,
    count: z.number().int().min(3).max(50).default(15),
  }),
  z.object({ kind: z.literal("planner"), ...Base,
    goal: z.string().min(1).max(500),
    days: z.number().int().min(1).max(180).default(14),
    hoursPerDay: z.number().min(0.25).max(16).default(2),
  }),
  z.object({ kind: z.literal("mindmap"), ...Base }),
  z.object({ kind: z.literal("infographic"), ...Base }),
  z.object({ kind: z.literal("doubt"), ...Base,
    mode: z.enum(["simple", "detailed", "step", "hint", "teacher", "exam"]).default("detailed"),
    question: z.string().min(1).max(8_000),
  }),
  z.object({
    kind: z.enum([
      "mentor", "recovery", "weakness", "recommend",
      "revisionPack", "explain", "mockAnalysis", "search",
      "missionCoach",
    ]),
    context: z.string().min(1).max(20_000),
    examContext: z.string().max(4_000).optional(),
  }),
  z.object({
    kind: z.literal("ramanCard"),
    action: z.enum(["explain", "why", "example", "simplify", "translate", "mnemonic"]),
    front: z.string().min(1).max(2_000),
    back: z.string().min(1).max(4_000),
    subject: z.string().max(120).optional(),
    language: z.string().max(40).optional(),
  }),
  z.object({
    kind: z.literal("pyq_analyze"),
    ...Base,
    pastedText: z.string().max(60_000).optional(),
  }),
  z.object({
    kind: z.literal("pyq_mock"),
    ...Base,
    dna: z.record(z.unknown()),
    totalQuestions: z.number().int().min(5).max(150).default(30),
    durationMinutes: z.number().int().min(5).max(360).default(60),
    similarity: z.number().int().min(0).max(100).default(80),
    difficultyShift: z.enum(["easier", "same", "harder"]).default("same"),
    language: z.string().max(40).optional(),
  }),
]);

const QuizSchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          stem: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          correctIndex: { type: "integer" },
          explanation: { type: "string" },
          difficulty: { type: "string" },
        },
        required: ["stem", "explanation"],
      },
    },
  },
  required: ["title", "questions"],
} as const;

const MockSchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string" },
          stem: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          correctIndex: { type: "integer" },
          correctIndices: { type: "array", items: { type: "integer" } },
          answer: {},
          pairs: {
            type: "array",
            items: {
              type: "object",
              properties: { left: { type: "string" }, right: { type: "string" } },
              required: ["left", "right"],
            },
          },
          explanation: { type: "string" },
          difficulty: { type: "string" },
          topic: { type: "string" },
        },
        required: ["stem", "explanation"],
      },
    },
  },
  required: ["title", "questions"],
} as const;

const FlashSchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    cards: {
      type: "array",
      items: {
        type: "object",
        properties: { front: { type: "string" }, back: { type: "string" } },
        required: ["front", "back"],
      },
    },
  },
  required: ["title", "cards"],
} as const;

const PlannerSchema = {
  type: "object",
  properties: {
    summary: { type: "string" },
    days: {
      type: "array",
      items: {
        type: "object",
        properties: {
          day: { type: "integer" },
          tasks: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: { type: "string" },
                subject: { type: "string" },
                type: { type: "string" },
                minutes: { type: "integer" },
              },
              required: ["title", "minutes"],
            },
          },
        },
        required: ["day", "tasks"],
      },
    },
  },
  required: ["days"],
} as const;

const MindSchema = {
  type: "object",
  properties: {
    root: { type: "string" },
    children: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          children: { type: "array", items: { type: "object", properties: { label: { type: "string" } }, required: ["label"] } },
        },
        required: ["label"],
      },
    },
  },
  required: ["root", "children"],
} as const;

const PyqDnaSchema = {
  type: "object",
  properties: {
    examName: { type: "string" },
    organization: { type: "string" },
    subject: { type: "string" },
    branch: { type: "string" },
    year: { type: "string" },
    session: { type: "string" },
    totalQuestions: { type: "integer" },
    totalMarks: { type: "number" },
    durationMinutes: { type: "integer" },
    negativeMarking: { type: "string" },
    passingMarks: { type: "number" },
    instructions: { type: "array", items: { type: "string" } },
    sections: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          questionCount: { type: "integer" },
          marks: { type: "number" },
        },
        required: ["name"],
      },
    },
    questionTypeDistribution: {
      type: "array",
      items: {
        type: "object",
        properties: { type: { type: "string" }, percent: { type: "number" } },
        required: ["type", "percent"],
      },
    },
    difficultyDistribution: {
      type: "object",
      properties: {
        easy: { type: "number" },
        medium: { type: "number" },
        hard: { type: "number" },
      },
    },
    topicDistribution: {
      type: "array",
      items: {
        type: "object",
        properties: {
          topic: { type: "string" },
          count: { type: "integer" },
          weightage: { type: "number" },
        },
        required: ["topic"],
      },
    },
    frequentConcepts: { type: "array", items: { type: "string" } },
    bloomLevels: {
      type: "object",
      properties: {
        remember: { type: "number" },
        understand: { type: "number" },
        apply: { type: "number" },
        analyze: { type: "number" },
        evaluate: { type: "number" },
        create: { type: "number" },
      },
    },
    numericalVsTheoryRatio: {
      type: "object",
      properties: {
        numerical: { type: "number" },
        theory: { type: "number" },
      },
    },
    languageComplexity: {
      type: "object",
      properties: {
        level: { type: "string" },
        averageWordsPerQuestion: { type: "integer" },
      },
    },
    examinerStyle: { type: "string" },
    confidenceScore: { type: "number" },
    notes: { type: "array", items: { type: "string" } },
  },
  required: ["examName", "subject", "questionTypeDistribution", "difficultyDistribution", "topicDistribution", "examinerStyle", "confidenceScore"],
} as const;

const InfoSchema = {
  type: "object",
  properties: {
    title: { type: "string" },
    subtitle: { type: "string" },
    sections: {
      type: "array",
      items: {
        type: "object",
        properties: {
          heading: { type: "string" },
          bullets: { type: "array", items: { type: "string" } },
          stat: { type: "string" },
        },
        required: ["heading"],
      },
    },
  },
  required: ["title", "sections"],
} as const;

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

export const Route = createFileRoute("/api/ai/generate")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const traceId = newTraceId();
        beginTrace(traceId);
        try {
          const { supabase, userId } = await authenticate(request);
          checkRateLimit(userId);

          const json = await request.json().catch(() => null);
          const parsed = BodySchema.safeParse(json);
          if (!parsed.success) throw new AIError("invalid_input", "Invalid request.", 400, { traceId });
          const body = parsed.data;

          const chain = chainFor(body.kind);
          // Coarse input-size estimate for cost tracking.
          const inputChars = JSON.stringify(body).length;
          const ctx: RunContext = {
            traceId, kind: body.kind, chain, userId, inputChars,
            attempted: [], retryCount: 0, fallbackCount: 0,
          };
          safeLog("generate", { traceId, phase: "dispatch", kind: body.kind, chain: chain.map((s) => `${s.key}${s.model ? `:${s.model}` : ""}`) });

          transition(traceId, "started");
          const result = await dispatch(body, supabase, ctx);
          transition(traceId, "completed");
          const gt = getTrace(traceId);
          const meta = {
            provider: ctx.finalProvider ?? "unknown",
            model: ctx.finalModel ?? "unknown",
            traceId,
            retryCount: ctx.retryCount,
            fallbackCount: ctx.fallbackCount,
            fallbackChain: chain.map((s) => `${s.key}${s.model ? `:${s.model}` : ""}`),
            attempted: ctx.attempted,
            estimatedCost: ctx.estimatedCost,
            recovery: gt ? {
              state: gt.state,
              interruptions: gt.interruptions,
              continuationAttempts: gt.continuationAttempts,
              repairCount: gt.repairCount,
              repairedSections: gt.repairedSections,
              qualityScore: gt.qualityScore,
            } : undefined,
          };
          return Response.json({
            ...(result as Record<string, unknown>),
            debug: AI_DEBUG_FULL ? { ...meta, providerRaw: result } : meta,
          });

        } catch (err) {
          const e = err instanceof AIError ? err : new AIError("unknown", "Something went wrong.", 500, { traceId });
          transition(traceId, "failed", e.code);
          safeLog("generate", { traceId, error: String(err), status: e.status, code: e.code, stack: err instanceof Error ? err.stack : undefined, debug: e.debug });
          const safe = safeDebug({ traceId, ...(e.debug ?? {}) });
          return new Response(
            JSON.stringify({
              error: { code: e.code, message: e.message },
              debug: AI_DEBUG_FULL
                ? { traceId, ...(e.debug ?? {}), stack: err instanceof Error ? err.stack : undefined }
                : safe,
            }),
            { status: e.status, headers: { "content-type": "application/json", "x-trace-id": traceId } },
          );
        }
      },
    },
  },
});

type Body = z.infer<typeof BodySchema>;

async function dispatch(
  body: Body,
  supabase: import("@supabase/supabase-js").SupabaseClient,
  ctx: RunContext,
) {
  const atts = "attachments" in body
    ? await fetchAttachments(supabase, body.attachments)
    : [];

  // Exam Studio propagation: when the caller has an active exam selection,
  // its compact context is prepended to every system prompt so notes/quizzes/
  // coaching/plans automatically match the exam's syllabus, pattern and tone.
  const examCtx = ("examContext" in body && typeof body.examContext === "string" && body.examContext.trim())
    ? body.examContext.trim()
    : null;
  const withExam = (system: string): string =>
    examCtx ? `${system}\n\n---\nEXAM CONTEXT (authoritative — always respect):\n${examCtx}` : system;

  const userMessages = (text: string): AIMessage[] => [{ role: "user", content: text, attachments: atts }];
  const runText = (system: string, text: string) =>
    runResilient(ctx, (provider) => provider.generate({ messages: userMessages(text), system: withExam(system) }));
  const runJson = (system: string, text: string, schema: Record<string, unknown>) =>
    runResilient(ctx, async (provider) =>
      (await provider.json<Record<string, unknown>>({ messages: userMessages(text), system: withExam(system), schema })) ?? {},
    );

  switch (body.kind) {
    case "notes": {
      const prompt = `Format: ${body.format}\nTopic: ${body.topic ?? "(from attachments)"}\n${body.prompt ?? ""}`;
      const first = await runText(PROMPTS.notes, prompt);
      const content = await continueIfTruncated(ctx, PROMPTS.notes, prompt, first);
      return { format: body.format, content };
    }
    case "quiz": {
      const prompt = `Create ${body.count} ${body.type} questions, difficulty ${body.difficulty}.\nTopic: ${body.topic ?? "(from attachments)"}\n${body.prompt ?? ""}`;
      const raw = await runJson(PROMPTS.quiz, prompt, QuizSchema) as { questions?: unknown[] };
      const repaired = await repairQuestions(ctx, raw as never, { system: PROMPTS.quiz, schema: QuizSchema as never, contextPrompt: prompt });
      const t = getTrace(ctx.traceId); if (t) t.qualityScore = scoreQuiz(repaired as never);
      return repaired;
    }
    case "mock": {
      const typesLine = body.types?.length ? body.types.join(", ") : "mcq_single";
      const chaptersLine = body.chapters?.length ? body.chapters.join(", ") : "all";
      const prompt =
        `Exam: ${body.exam}\n` +
        `Subject: ${body.subject ?? "(unspecified)"}\n` +
        `Chapters: ${chaptersLine}\n` +
        `Language: ${body.language ?? "English"}\n` +
        `Difficulty: ${body.difficulty ?? "mixed"}\n` +
        `Duration: ${body.durationMinutes} min\n` +
        `Total questions: ${body.totalQuestions}\n` +
        `Question types to use (distribute across the paper): ${typesLine}\n` +
        `Topic emphasis: ${body.topic ?? body.subject ?? "syllabus for the exam"}\n` +
        `Extra guidance: ${body.prompt ?? "(none)"}\n\n` +
        `Produce exactly ${body.totalQuestions} unique, exam-quality questions. ` +
        `Each question object MUST include a "type" field matching one of the requested types.`;
      const raw = await runJson(PROMPTS.mock, prompt, MockSchema);
      const repaired = await repairQuestions(ctx, raw as never, { system: PROMPTS.mock, schema: MockSchema as never, contextPrompt: prompt });
      const t = getTrace(ctx.traceId); if (t) t.qualityScore = scoreQuiz(repaired as never);
      return repaired;
    }
    case "flashcards": {
      const prompt = `Create ${body.count} flashcards.\nTopic: ${body.topic ?? "(from attachments)"}\n${body.prompt ?? ""}`;
      const raw = await runJson(PROMPTS.flashcards, prompt, FlashSchema);
      const repaired = await repairFlashcards(ctx, raw as never, { system: PROMPTS.flashcards, schema: FlashSchema as never, contextPrompt: prompt });
      const t = getTrace(ctx.traceId); if (t) t.qualityScore = scoreFlashcards(repaired as never);
      return repaired;
    }
    case "planner": {
      const prompt = `Goal: ${body.goal}\nWindow: ${body.days} days\nDaily capacity: ${body.hoursPerDay} hours\nContext: ${body.prompt ?? ""}`;
      return runJson(PROMPTS.planner, prompt, PlannerSchema);
    }
    case "mindmap": {
      const prompt = `Topic: ${body.topic ?? "(from attachments)"}\n${body.prompt ?? ""}`;
      return runJson(PROMPTS.mindmap, prompt, MindSchema);
    }
    case "infographic": {
      const prompt = `Topic: ${body.topic ?? "(from attachments)"}\n${body.prompt ?? ""}`;
      return runJson(PROMPTS.infographic, prompt, InfoSchema);
    }
    case "doubt": {
      const system = PROMPTS.doubt(body.mode);
      const first = await runText(system, body.question);
      const content = await continueIfTruncated(ctx, system, body.question, first);
      return { mode: body.mode, content };
    }
    case "ramanCard": {
      const langLine = body.language ? `Respond in: ${body.language}\n` : "";
      const subjLine = body.subject ? `Subject: ${body.subject}\n` : "";
      const prompt = `Action: ${body.action}\n${subjLine}${langLine}Card front:\n${body.front}\n\nCard back:\n${body.back}`;
      const first = await runText(PROMPTS.ramanCard, prompt);
      const content = await continueIfTruncated(ctx, PROMPTS.ramanCard, prompt, first);
      return { action: body.action, content };
    }
    case "pyq_analyze": {
      const promptText =
        (body.pastedText ? `PASTED PAPER TEXT (verbatim OCR / copy):\n${body.pastedText}\n\n` : "") +
        (body.topic ? `Hint about the exam: ${body.topic}\n` : "") +
        (body.prompt ?? "") +
        `\nAnalyze the paper and return the Exam DNA JSON.`;
      const raw = await runJson(PROMPTS.pyqAnalyze, promptText, PyqDnaSchema);
      return { dna: raw };
    }
    case "pyq_mock": {
      const promptText =
        `EXAM DNA (authoritative reference — mimic this fingerprint):\n${JSON.stringify(body.dna, null, 2)}\n\n` +
        `Generate ${body.totalQuestions} completely ORIGINAL questions.\n` +
        `Similarity to reference pattern: ${body.similarity}%.\n` +
        `Difficulty shift vs reference: ${body.difficultyShift}.\n` +
        `Duration: ${body.durationMinutes} min.\n` +
        `Language: ${body.language ?? "English"}.\n` +
        (body.prompt ? `Extra guidance: ${body.prompt}\n` : "") +
        `Return the standard mock JSON (title + questions[]).`;
      const raw = await runJson(PROMPTS.pyqMock, promptText, MockSchema);
      const repaired = await repairQuestions(ctx, raw as never, { system: PROMPTS.pyqMock, schema: MockSchema as never, contextPrompt: promptText });
      const t = getTrace(ctx.traceId); if (t) t.qualityScore = scoreQuiz(repaired as never);
      return repaired;
    }
    default: {
      // Plain text prompts keyed by name.
      const kind = (body as { kind: string }).kind;
      const context = (body as { context?: string }).context ?? "";
      const system = (PROMPTS as unknown as Record<string, string>)[kind];
      return { content: await runText(system, context) };
    }
  }
}

