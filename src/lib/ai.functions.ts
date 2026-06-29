// One-shot AI server functions. Every non-chat AI feature in the app calls
// one of these. They run on the server, are auth-gated by
// requireSupabaseAuth, and never leak the model or API key to the client.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { AIError } from "@/server/ai/errors.server";
import { fetchAttachments } from "@/server/ai/files.server";
import { getAIProvider, type AIMessage } from "@/server/ai/index.server";
import { PROMPTS } from "@/server/ai/prompts.server";
import { checkRateLimit } from "@/server/ai/rate-limit.server";

// ---- shared schemas ----------------------------------------------------------
const AttachmentSchema = z.object({
  bucket: z.string().min(1).max(100),
  path: z.string().min(1).max(500),
  name: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(100),
});

const BaseInput = z.object({
  prompt: z.string().min(1).max(20_000).optional(),
  topic: z.string().min(1).max(500).optional(),
  attachments: z.array(AttachmentSchema).max(6).optional(),
});

type JsonPrim = string | number | boolean | null;
type JsonValue = JsonPrim | JsonValue[] | { [k: string]: JsonValue };
type JsonObject = { [k: string]: JsonValue };

async function runJson(
  ctx: { supabase: import("@supabase/supabase-js").SupabaseClient; userId: string },
  system: string,
  userText: string,
  schema: Record<string, unknown>,
  attachments?: z.infer<typeof AttachmentSchema>[],
): Promise<JsonObject> {
  checkRateLimit(ctx.userId);
  const atts = await fetchAttachments(ctx.supabase, attachments);
  const messages: AIMessage[] = [{ role: "user", content: userText, attachments: atts }];
  const provider = getAIProvider();
  const result = await provider.json<JsonObject>({ messages, system, schema });
  return (result ?? {}) as JsonObject;
}



async function runText(
  ctx: { supabase: import("@supabase/supabase-js").SupabaseClient; userId: string },
  system: string,
  userText: string,
  attachments?: z.infer<typeof AttachmentSchema>[],
): Promise<string> {
  checkRateLimit(ctx.userId);
  const atts = await fetchAttachments(ctx.supabase, attachments);
  const messages: AIMessage[] = [{ role: "user", content: userText, attachments: atts }];
  const provider = getAIProvider();
  return provider.generate({ messages, system });
}

// ---- AI Notes ---------------------------------------------------------------
const NotesInput = BaseInput.extend({
  format: z.enum([
    "summary", "cornell", "outline", "qa", "cheatsheet", "mindmap",
    "flashcards", "highlights", "exam_prep", "narrative",
  ]).default("summary"),
});
export const generateNotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => NotesInput.parse(d))
  .handler(async ({ data, context }) => {
    const prompt = `Format: ${data.format}\nTopic: ${data.topic ?? "(from attachments)"}\n${data.prompt ?? ""}`;
    const text = await runText(context, PROMPTS.notes, prompt, data.attachments);
    return { format: data.format, content: text };
  });

// ---- AI Quiz ----------------------------------------------------------------
const QuizInput = BaseInput.extend({
  count: z.number().int().min(1).max(30).default(10),
  difficulty: z.enum(["easy", "medium", "hard", "mixed"]).default("mixed"),
  type: z.enum(["mcq", "true_false", "fill_blank", "short_answer", "multi_select", "matching", "ordering"]).default("mcq"),
});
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
export const generateQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => QuizInput.parse(d))
  .handler(async ({ data, context }) => {
    const prompt = `Create ${data.count} ${data.type} questions, difficulty ${data.difficulty}.\nTopic: ${data.topic ?? "(from attachments)"}\n${data.prompt ?? ""}`;
    return runJson(context, PROMPTS.quiz, prompt, QuizSchema, data.attachments);
  });

// ---- AI Mock Test -----------------------------------------------------------
const MockInput = BaseInput.extend({
  exam: z.string().min(1).max(80),
  durationMinutes: z.number().int().min(5).max(360).default(60),
  totalQuestions: z.number().int().min(5).max(200).default(30),
});
export const generateMockTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => MockInput.parse(d))
  .handler(async ({ data, context }) => {
    const prompt = `Exam: ${data.exam}\nDuration: ${data.durationMinutes} min\nQuestions: ${data.totalQuestions}\nTopic emphasis: ${data.topic ?? "all"}`;
    return runJson(context, PROMPTS.mock, prompt, QuizSchema, data.attachments);
  });

// ---- AI Flashcards ----------------------------------------------------------
const FlashInput = BaseInput.extend({
  count: z.number().int().min(3).max(50).default(15),
});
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
export const generateFlashcards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => FlashInput.parse(d))
  .handler(async ({ data, context }) => {
    const prompt = `Create ${data.count} flashcards.\nTopic: ${data.topic ?? "(from attachments)"}\n${data.prompt ?? ""}`;
    return runJson(context, PROMPTS.flashcards, prompt, FlashSchema, data.attachments);
  });

// ---- Study Planner ----------------------------------------------------------
const PlannerInput = BaseInput.extend({
  goal: z.string().min(1).max(500),
  days: z.number().int().min(1).max(180).default(14),
  hoursPerDay: z.number().min(0.25).max(16).default(2),
});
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
export const generateStudyPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => PlannerInput.parse(d))
  .handler(async ({ data, context }) => {
    const prompt = `Goal: ${data.goal}\nWindow: ${data.days} days\nDaily capacity: ${data.hoursPerDay} hours\nContext: ${data.prompt ?? ""}`;
    return runJson(context, PROMPTS.planner, prompt, PlannerSchema, data.attachments);
  });

// ---- Mind Map ---------------------------------------------------------------
const MindInput = BaseInput.extend({});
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
export const generateMindMap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => MindInput.parse(d))
  .handler(async ({ data, context }) => {
    const prompt = `Topic: ${data.topic ?? "(from attachments)"}\n${data.prompt ?? ""}`;
    return runJson(context, PROMPTS.mindmap, prompt, MindSchema, data.attachments);
  });

// ---- Infographic ------------------------------------------------------------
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
export const generateInfographic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => BaseInput.parse(d))
  .handler(async ({ data, context }) => {
    const prompt = `Topic: ${data.topic ?? "(from attachments)"}\n${data.prompt ?? ""}`;
    return runJson(context, PROMPTS.infographic, prompt, InfoSchema, data.attachments);
  });

// ---- Doubt / Homework Solver (one-shot variant) -----------------------------
const DoubtInput = BaseInput.extend({
  mode: z.enum(["simple", "detailed", "step", "hint", "teacher", "exam"]).default("detailed"),
  question: z.string().min(1).max(8_000),
});
export const solveDoubt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => DoubtInput.parse(d))
  .handler(async ({ data, context }) => {
    const text = await runText(context, PROMPTS.doubt(data.mode), data.question, data.attachments);
    return { mode: data.mode, content: text };
  });

// ---- Mentor / Recovery / Weakness / Recommend / Revision / Explain ---------
const TextInput = z.object({ context: z.string().min(1).max(20_000) });
function plain(system: string) {
  return createServerFn({ method: "POST" })
    .middleware([requireSupabaseAuth])
    .inputValidator((d: unknown) => TextInput.parse(d))
    .handler(async ({ data, context }) => ({
      content: await runText(context, system, data.context),
    }));
}
export const generateMentorBriefing = plain(PROMPTS.mentor);
export const generateRecoveryPlan = plain(PROMPTS.recovery);
export const detectWeakTopics = plain(PROMPTS.weakness);
export const recommendStudy = plain(PROMPTS.recommend);
export const generateRevisionPack = plain(PROMPTS.revisionPack);
export const explainQuestion = plain(PROMPTS.explain);
export const analyzeMockAttempt = plain(PROMPTS.mockAnalysis);
export const universalSearchSummarize = plain(PROMPTS.search);
