// Slice 8 — Raman Intelligence Orchestrator (Master AI Brain)
//
// The single decision-making layer for every Raman AI interaction.
// Composes existing systems (ExamContext, Hybrid Retrieval, Student Learning
// Intelligence, Notification Engine) into one deterministic pipeline that
// produces a grounded, prioritized prompt package ready to stream through
// any provider.
//
// Design rules:
//   • Does NOT replace any existing system — only composes them.
//   • Does NOT contain provider-specific code — pure orchestration.
//   • Does NOT introduce new exam / retrieval / notification logic.
//   • Uses server-only helpers (loadExamContext) where available to avoid
//     RPC round-trips within the same request.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// ─── Types ────────────────────────────────────────────────────────────────

export type RamanIntent =
  | "explain_concept"
  | "solve_question"
  | "create_notes"
  | "generate_quiz"
  | "build_mock"
  | "revision"
  | "study_planning"
  | "motivation"
  | "exam_information"
  | "notification_query"
  | "current_affairs"
  | "performance_analysis"
  | "syllabus_guidance"
  | "career_advice"
  | "general_qa";

export type RamanTool =
  | "hybrid_retrieval"
  | "student_intelligence"
  | "exam_intelligence"
  | "notification_engine"
  | "pyq_intelligence"
  | "syllabus_intelligence"
  | "performance_analytics"
  | "current_affairs_engine"
  | "timeline_engine"
  | "ai_memory";

export type ResponseFormat =
  | "step_by_step"
  | "structured_notes"
  | "flashcards"
  | "quiz"
  | "study_plan"
  | "timeline"
  | "checklist"
  | "comparison_table"
  | "strategy_guide"
  | "action_items"
  | "conversation";

export interface OrchestratorRequest {
  query: string;
  examId?: string | null;
  secondaryExamIds?: string[];
  categoryId?: string | null;
  conversationSummary?: string | null;
  hints?: { format?: ResponseFormat };
}

export interface ToolInvocation {
  tool: RamanTool;
  ok: boolean;
  latencyMs: number;
  error?: string;
  summary?: string;
}

export interface OrchestratorResult {
  intents: RamanIntent[];
  format: ResponseFormat;
  toolsPlanned: RamanTool[];
  toolsInvoked: ToolInvocation[];
  contextBlocks: Array<{ label: string; priority: number; content: string }>;
  prompt: string;                       // final composed system prompt
  grounding: {
    coverage: number;                   // 0..1 heuristic
    citations: Array<{ title: string; url?: string | null; source: string }>;
    confidence: "high" | "medium" | "low";
    missing: string[];
  };
  telemetry: {
    orchestrationMs: number;
    contextChars: number;
    intentMs: number;
    planMs: number;
    fetchMs: number;
  };
  meta: { schema_version: 1; source: "raman-intelligence-orchestrator" };
}

// ─── Intent classification (deterministic, keyword-driven) ────────────────

const INTENT_RULES: Array<{ intent: RamanIntent; patterns: RegExp[] }> = [
  { intent: "explain_concept",       patterns: [/\bexplain\b/i, /\bwhat\s+is\b/i, /\bhow\s+does\b/i, /\bmeaning\s+of\b/i, /\bconcept\b/i] },
  { intent: "solve_question",        patterns: [/\bsolve\b/i, /\banswer\b/i, /\bcalculate\b/i, /\bderiv/i, /=\s*\?/] },
  { intent: "create_notes",          patterns: [/\bnotes\b/i, /\bsummari[sz]e\b/i, /\brevision\s+notes\b/i, /\bcheat\s*sheet\b/i] },
  { intent: "generate_quiz",         patterns: [/\bquiz\b/i, /\bmcq\b/i, /\bpractice\s+questions?\b/i] },
  { intent: "build_mock",            patterns: [/\bmock\s*test\b/i, /\bfull\s+test\b/i, /\bmock\s+paper\b/i] },
  { intent: "revision",              patterns: [/\brevis(e|ion)\b/i, /\brecap\b/i, /\bflashcards?\b/i] },
  { intent: "study_planning",        patterns: [/\bstudy\s+plan\b/i, /\btimetable\b/i, /\bschedule\b/i, /\bplanner\b/i] },
  { intent: "motivation",            patterns: [/\bmotivat/i, /\bencourag/i, /\bgive\s+up\b/i, /\bstressed\b/i] },
  { intent: "exam_information",      patterns: [/\beligibilit/i, /\bsyllabus\b/i, /\bpattern\b/i, /\bapplication\b/i, /\bexam\s+date/i] },
  { intent: "notification_query",    patterns: [/\bnotification/i, /\bupdate/i, /\bannouncement/i, /\bnew\s+(notice|circular)\b/i] },
  { intent: "current_affairs",       patterns: [/\bcurrent\s+affairs\b/i, /\bnews\b/i, /\brecent\s+events?\b/i] },
  { intent: "performance_analysis",  patterns: [/\bperformance\b/i, /\bweak\s+area/i, /\bmy\s+score/i, /\banalyt/i] },
  { intent: "syllabus_guidance",     patterns: [/\bsyllabus\b/i, /\btopics?\s+to\s+cover\b/i, /\bwhat\s+to\s+study\b/i] },
  { intent: "career_advice",         patterns: [/\bcareer\b/i, /\bpost(ing)?\b/i, /\bsalary\b/i, /\bjob\s+profile\b/i] },
];

function classifyIntents(query: string): RamanIntent[] {
  const found = new Set<RamanIntent>();
  for (const { intent, patterns } of INTENT_RULES) {
    if (patterns.some((rx) => rx.test(query))) found.add(intent);
  }
  if (found.size === 0) found.add("general_qa");
  return [...found];
}

// ─── Tool planning ────────────────────────────────────────────────────────

const INTENT_TOOL_MAP: Record<RamanIntent, RamanTool[]> = {
  explain_concept:      ["hybrid_retrieval", "student_intelligence", "exam_intelligence"],
  solve_question:       ["hybrid_retrieval", "pyq_intelligence", "student_intelligence"],
  create_notes:         ["hybrid_retrieval", "exam_intelligence", "syllabus_intelligence"],
  generate_quiz:        ["hybrid_retrieval", "student_intelligence", "pyq_intelligence"],
  build_mock:           ["exam_intelligence", "pyq_intelligence", "syllabus_intelligence"],
  revision:             ["student_intelligence", "hybrid_retrieval"],
  study_planning:       ["student_intelligence", "exam_intelligence", "timeline_engine"],
  motivation:           ["student_intelligence"],
  exam_information:     ["exam_intelligence", "notification_engine"],
  notification_query:   ["notification_engine", "timeline_engine"],
  current_affairs:      ["current_affairs_engine", "notification_engine"],
  performance_analysis: ["student_intelligence", "performance_analytics"],
  syllabus_guidance:    ["exam_intelligence", "syllabus_intelligence", "student_intelligence"],
  career_advice:        ["exam_intelligence"],
  general_qa:           ["hybrid_retrieval", "student_intelligence"],
};

function planTools(intents: RamanIntent[]): RamanTool[] {
  const set = new Set<RamanTool>();
  for (const i of intents) for (const t of INTENT_TOOL_MAP[i]) set.add(t);
  return [...set];
}

// ─── Response format selection ────────────────────────────────────────────

function pickFormat(intents: RamanIntent[], hinted?: ResponseFormat): ResponseFormat {
  if (hinted) return hinted;
  if (intents.includes("create_notes")) return "structured_notes";
  if (intents.includes("generate_quiz") || intents.includes("build_mock")) return "quiz";
  if (intents.includes("revision")) return "flashcards";
  if (intents.includes("study_planning")) return "study_plan";
  if (intents.includes("notification_query") || intents.includes("current_affairs")) return "timeline";
  if (intents.includes("solve_question") || intents.includes("explain_concept")) return "step_by_step";
  if (intents.includes("performance_analysis")) return "action_items";
  if (intents.includes("exam_information") || intents.includes("syllabus_guidance")) return "strategy_guide";
  if (intents.includes("motivation")) return "conversation";
  return "conversation";
}

// ─── Context budgeting ────────────────────────────────────────────────────

const MAX_CONTEXT_CHARS = 12000;

function budget(
  blocks: Array<{ label: string; priority: number; content: string }>,
  cap = MAX_CONTEXT_CHARS,
) {
  const sorted = [...blocks].sort((a, b) => a.priority - b.priority);
  const kept: typeof blocks = [];
  let used = 0;
  for (const b of sorted) {
    const remaining = cap - used;
    if (remaining <= 200) break;
    if (b.content.length <= remaining) {
      kept.push(b);
      used += b.content.length;
    } else {
      kept.push({ ...b, content: b.content.slice(0, remaining - 50) + "\n…[trimmed]" });
      used = cap;
      break;
    }
  }
  return kept;
}

// ─── Orchestrator core (server-only) ──────────────────────────────────────

async function invoke<T>(
  tool: RamanTool,
  fn: () => Promise<T>,
  invocations: ToolInvocation[],
): Promise<T | null> {
  const t0 = Date.now();
  try {
    const result = await fn();
    invocations.push({ tool, ok: true, latencyMs: Date.now() - t0 });
    return result;
  } catch (err) {
    invocations.push({
      tool,
      ok: false,
      latencyMs: Date.now() - t0,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

async function runOrchestration(
  req: OrchestratorRequest,
  ctx: { supabase: any; userId: string },
): Promise<OrchestratorResult> {
  const startedAt = Date.now();

  // 1. Intent classification
  const intentT0 = Date.now();
  const intents = classifyIntents(req.query);
  const intentMs = Date.now() - intentT0;

  // 2. Tool planning
  const planT0 = Date.now();
  const toolsPlanned = planTools(intents);
  const format = pickFormat(intents, req.hints?.format);
  const planMs = Date.now() - planT0;

  // 3. Parallel capability fetch
  const invocations: ToolInvocation[] = [];
  const fetchT0 = Date.now();

  const wantsExam = req.examId && toolsPlanned.some((t) =>
    t === "exam_intelligence" || t === "syllabus_intelligence" || t === "pyq_intelligence",
  );
  const wantsStudent = toolsPlanned.some((t) =>
    t === "student_intelligence" || t === "performance_analytics",
  );
  const wantsRetrieval = toolsPlanned.includes("hybrid_retrieval");
  const wantsNotifications = toolsPlanned.some((t) =>
    t === "notification_engine" || t === "timeline_engine" || t === "current_affairs_engine",
  );

  const [examCtx, studentCtx, retrieval, notifications] = await Promise.all([
    wantsExam
      ? invoke("exam_intelligence", async () => {
          const { loadExamContext } = await import("./exam-context-provider.functions");
          return loadExamContext(req.examId!, ["current_affairs"]);
        }, invocations)
      : Promise.resolve(null),
    wantsStudent
      ? invoke("student_intelligence", async () => {
          const mod = await import("./student-learning-intelligence.functions");
          // Direct handler call — bypasses HTTP; same auth context implied.
          return (mod.getStudentLearningIntelligence as any)();
        }, invocations)
      : Promise.resolve(null),
    wantsRetrieval
      ? invoke("hybrid_retrieval", async () => {
          const mod = await import("./knowledge-retrieval.functions");
          return (mod.retrieveKnowledge as any)({
            data: { query: req.query, matchCount: 8, exam: req.examId ?? null },
          });
        }, invocations)
      : Promise.resolve(null),
    wantsNotifications
      ? invoke("notification_engine", async () => {
          const mod = await import("./exam-notification-engine.functions");
          return (mod.getPersonalizedNotifications as any)({
            data: {
              primaryExamId: req.examId ?? null,
              secondaryExamIds: req.secondaryExamIds ?? [],
              categoryId: req.categoryId ?? null,
              limit: 40,
            },
          });
        }, invocations)
      : Promise.resolve(null),
  ]);

  const fetchMs = Date.now() - fetchT0;

  // 4. Context assembly (priority: lower number = higher priority)
  const blocks: Array<{ label: string; priority: number; content: string }> = [
    { label: "user_question", priority: 1, content: `User question:\n${req.query}` },
  ];

  if (studentCtx) {
    const s: any = studentCtx;
    const weak = (s.knowledge_graph?.weak ?? []).slice(0, 6).map((n: any) => `- ${n.title} (${Math.round((n.mastery ?? 0) * 100)}%)`).join("\n");
    const due = (s.knowledge_graph?.due_for_review ?? []).slice(0, 5).map((n: any) => `- ${n.title}`).join("\n");
    blocks.push({
      label: "student_intelligence",
      priority: 2,
      content:
        `Student learning profile (exam=${s.exam_slug ?? "n/a"}):\n` +
        `- Readiness: ${Math.round((s.readiness?.overall ?? 0) * 100)}%\n` +
        `- Ability θ: ${(s.adaptive?.theta ?? 0).toFixed(2)} → prefer ${s.adaptive?.explanation_depth ?? "medium"} explanations, ${s.adaptive?.quiz_difficulty ?? "medium"} difficulty\n` +
        `- Streak: ${s.daily?.streak_current ?? 0} days · Burnout risk: ${s.daily?.burnout_risk ?? "low"}\n` +
        (weak ? `- Weak areas:\n${weak}\n` : "") +
        (due ? `- Due for revision:\n${due}` : ""),
    });
  }

  if (examCtx) {
    const e: any = examCtx;
    const mustDo = (e.analytics?.mustDo ?? []).slice(0, 8).map((t: string) => `- ${t}`).join("\n");
    blocks.push({
      label: "exam_intelligence",
      priority: 3,
      content:
        `Primary exam context (${e.examId}):\n` +
        (e.basic?.name ? `- Name: ${e.basic.name}\n` : "") +
        (e.pattern?.summary ? `- Pattern: ${String(e.pattern.summary).slice(0, 400)}\n` : "") +
        (mustDo ? `- Must-do topics:\n${mustDo}` : ""),
    });
  }

  const citations: OrchestratorResult["grounding"]["citations"] = [];

  if (retrieval && Array.isArray(retrieval) && retrieval.length > 0) {
    const passages = (retrieval as any[]).slice(0, 6).map((m, i) => {
      citations.push({ title: m.title ?? `Passage ${i + 1}`, url: m.source_url ?? null, source: "knowledge_base" });
      return `[${i + 1}] ${m.title ?? "Passage"}\n${String(m.content ?? "").slice(0, 800)}`;
    }).join("\n\n");
    blocks.push({ label: "retrieved_knowledge", priority: 4, content: `Grounded passages:\n${passages}` });
  }

  if (notifications) {
    const n: any = notifications;
    const alerts = (n.alerts ?? []).slice(0, 5).map((a: any) => `- ${a.title} (${a.type})`).join("\n");
    const upcoming = (n.primary ?? []).slice(0, 5).map((a: any) => {
      citations.push({ title: a.title, url: a.official_url ?? null, source: "notification_engine" });
      return `- ${a.title}${a.deadline ? ` — due ${a.deadline}` : ""}`;
    }).join("\n");
    if (alerts || upcoming) {
      blocks.push({
        label: "notification_intelligence",
        priority: 5,
        content:
          (alerts ? `Proactive alerts:\n${alerts}\n` : "") +
          (upcoming ? `Upcoming for primary exam:\n${upcoming}` : ""),
      });
    }
  }

  if (req.conversationSummary) {
    blocks.push({ label: "conversation_memory", priority: 6, content: `Prior conversation:\n${req.conversationSummary}` });
  }

  const kept = budget(blocks);

  // 5. Compose final system prompt
  const formatDirective = describeFormat(format);
  const intentLine = `Detected intents: ${intents.join(", ")}.`;
  const prompt =
    `You are Raman, the exam-aware AI mentor. Ground every answer in the provided context; ` +
    `acknowledge uncertainty when evidence is insufficient rather than inventing details.\n\n` +
    `${intentLine}\n` +
    `Preferred response format: ${formatDirective}\n\n` +
    kept
      .sort((a, b) => a.priority - b.priority)
      .map((b) => `--- ${b.label.toUpperCase()} ---\n${b.content}`)
      .join("\n\n");

  // 6. Grounding quality
  const hasKnowledge = kept.some((b) => b.label === "retrieved_knowledge");
  const hasExam = kept.some((b) => b.label === "exam_intelligence");
  const hasStudent = kept.some((b) => b.label === "student_intelligence");
  const coverage = Number(
    (
      (hasKnowledge ? 0.5 : 0) +
      (hasExam ? 0.25 : 0) +
      (hasStudent ? 0.25 : 0)
    ).toFixed(2),
  );
  const confidence: "high" | "medium" | "low" =
    coverage >= 0.7 ? "high" : coverage >= 0.4 ? "medium" : "low";
  const missing: string[] = [];
  if (wantsRetrieval && !hasKnowledge) missing.push("knowledge_passages");
  if (wantsExam && !hasExam) missing.push("exam_context");
  if (wantsStudent && !hasStudent) missing.push("student_profile");

  const contextChars = kept.reduce((n, b) => n + b.content.length, 0);

  return {
    intents,
    format,
    toolsPlanned,
    toolsInvoked: invocations,
    contextBlocks: kept,
    prompt,
    grounding: { coverage, citations, confidence, missing },
    telemetry: {
      orchestrationMs: Date.now() - startedAt,
      contextChars,
      intentMs,
      planMs,
      fetchMs,
    },
    meta: { schema_version: 1, source: "raman-intelligence-orchestrator" },
  };
}

function describeFormat(f: ResponseFormat): string {
  switch (f) {
    case "step_by_step":     return "clear numbered steps with reasoning";
    case "structured_notes": return "structured notes with headings and bullet points";
    case "flashcards":       return "Q/A flashcard pairs suitable for spaced repetition";
    case "quiz":             return "multiple-choice questions with correct answer and one-line rationale";
    case "study_plan":       return "day-by-day study plan with time allocations";
    case "timeline":         return "chronological timeline of upcoming dates and actions";
    case "checklist":        return "actionable checklist";
    case "comparison_table": return "compact comparison table";
    case "strategy_guide":   return "structured strategy guide with sections and priorities";
    case "action_items":     return "prioritized action items";
    case "conversation":     return "friendly conversational reply";
  }
}

// ─── Public server function ───────────────────────────────────────────────

const RequestSchema = z.object({
  query: z.string().min(1).max(4000),
  examId: z.string().uuid().nullable().optional(),
  secondaryExamIds: z.array(z.string().uuid()).default([]),
  categoryId: z.string().uuid().nullable().optional(),
  conversationSummary: z.string().max(4000).nullable().optional(),
  hints: z
    .object({
      format: z
        .enum([
          "step_by_step",
          "structured_notes",
          "flashcards",
          "quiz",
          "study_plan",
          "timeline",
          "checklist",
          "comparison_table",
          "strategy_guide",
          "action_items",
          "conversation",
        ])
        .optional(),
    })
    .optional(),
});

export const orchestrateRamanRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => RequestSchema.parse(v))
  .handler(async ({ data, context }): Promise<OrchestratorResult> => {
    return runOrchestration(data as OrchestratorRequest, context as any);
  });

// Server-only helper for other server functions / chat routes to avoid an RPC.
export async function orchestrateRaman(
  req: OrchestratorRequest,
  ctx: { supabase: any; userId: string },
): Promise<OrchestratorResult> {
  return runOrchestration(req, ctx);
}
