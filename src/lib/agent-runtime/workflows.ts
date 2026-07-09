// Slice 9 — Agent Runtime workflow registry.
//
// Each workflow is a sequence of steps. Every step invokes orchestrateRaman()
// as its reasoning engine and returns a partial state patch merged into the
// job's `state` column. New workflows can be added by registering here without
// touching the runtime.

import type {
  OrchestratorRequest,
  OrchestratorResult,
} from "@/lib/raman-intelligence-orchestrator.functions";

export type OrchestrateFn = (req: OrchestratorRequest) => Promise<OrchestratorResult>;

export type StepContext = {
  jobId: string;
  userId: string;
  input: Record<string, unknown>;
  state: Record<string, unknown>;
  orchestrate: OrchestrateFn;
  log: (message: string, payload?: Record<string, unknown>) => Promise<void>;
};

export type StepResult = {
  statePatch?: Record<string, unknown>;
  output?: Record<string, unknown>;
  outputLink?: string;
  awaitUser?: { reason: string; prompt?: string };
};

export type WorkflowStep = {
  id: string;
  title: string;
  run: (ctx: StepContext) => Promise<StepResult | void>;
};

export type WorkflowDefinition = {
  id: string;
  title: string;
  description: string;
  defaultTitle?: (input: Record<string, unknown>) => string;
  steps: WorkflowStep[];
};

// ── Helper: a step that just asks the orchestrator to produce a section ──
const orchestrateStep = (
  id: string,
  title: string,
  buildQuery: (ctx: StepContext) => string,
  stateKey?: string,
): WorkflowStep => ({
  id,
  title,
  run: async (ctx) => {
    const examId = (ctx.input.examId as string | undefined) ?? null;
    const result = await ctx.orchestrate({
      query: buildQuery(ctx),
      examId,
    });
    return { statePatch: { [stateKey ?? id]: { prompt: result.prompt, format: result.format } } };
  },
});

// ── Registered workflows ────────────────────────────────────────────────

export const WORKFLOWS: Record<string, WorkflowDefinition> = {
  study_plan_generator: {
    id: "study_plan_generator",
    title: "Study Plan Generator",
    description: "Builds a full personalized study plan for the primary exam.",
    steps: [
      orchestrateStep("load_context", "Load exam context",
        () => "Summarize the student's current exam context, stage, and target date."),
      orchestrateStep("assess_readiness", "Assess readiness",
        () => "Assess the student's current readiness, mastery gaps, and burnout risk."),
      orchestrateStep("draft_plan", "Draft study plan",
        (c) => `Draft a week-by-week study plan for the next ${Number(c.input.weeks ?? 12)} weeks.`),
      orchestrateStep("refine_plan", "Refine schedule",
        () => "Refine the plan with revision cycles, PYQ practice slots, and mock schedules."),
    ],
  },
  subject_notes_generator: {
    id: "subject_notes_generator",
    title: "Subject Notes Generator",
    description: "Generates structured notes for an entire subject.",
    steps: [
      orchestrateStep("outline", "Outline subject",
        (c) => `Produce a chapter/topic outline for the subject: ${String(c.input.subject ?? "General Studies")}.`),
      orchestrateStep("generate_notes", "Generate chapter notes",
        (c) => `Write detailed exam-oriented notes for every chapter of ${String(c.input.subject ?? "General Studies")}.`),
      orchestrateStep("summaries", "Add summaries & mnemonics",
        () => "Add revision summaries, key facts, and mnemonics for each chapter."),
    ],
  },
  flashcard_builder: {
    id: "flashcard_builder",
    title: "Flashcard Builder",
    description: "Creates a large batch of spaced-repetition flashcards.",
    steps: [
      orchestrateStep("scope", "Determine scope",
        (c) => `Identify the highest-yield concepts for flashcards on topic: ${String(c.input.topic ?? "priority weak areas")}.`),
      orchestrateStep("draft_cards", "Draft flashcards",
        (c) => `Draft ${Number(c.input.count ?? 100)} exam-oriented flashcards (Q → A) for the identified concepts.`),
      orchestrateStep("quality_pass", "Quality pass",
        () => "Deduplicate, tighten wording, and tag flashcards by difficulty and topic."),
    ],
  },
  quiz_generator: {
    id: "quiz_generator",
    title: "Quiz Generator",
    description: "Generates a targeted practice quiz.",
    steps: [
      orchestrateStep("blueprint", "Draft blueprint",
        (c) => `Draft a quiz blueprint of ${Number(c.input.count ?? 20)} MCQs on ${String(c.input.topic ?? "recent weak areas")}.`),
      orchestrateStep("write_items", "Write questions",
        () => "Write all quiz items with 4 options each, correct answer, and short explanation."),
      orchestrateStep("calibrate", "Calibrate difficulty",
        () => "Calibrate the item difficulty against the student's ability profile."),
    ],
  },
  mock_generator: {
    id: "mock_generator",
    title: "Mock Generator",
    description: "Generates a full-length mock test.",
    steps: [
      orchestrateStep("exam_context", "Load exam context",
        () => "Load the exam's mock blueprint (sections, marks, difficulty mix)."),
      orchestrateStep("student_intel", "Load student intelligence",
        () => "Load the student's mastery, weak areas, and prior mock performance."),
      orchestrateStep("select_questions", "Select questions",
        () => "Select questions matching the blueprint and student ability."),
      orchestrateStep("calibrate", "Difficulty calibration",
        () => "Calibrate the paper so overall difficulty matches the target percentile."),
      orchestrateStep("quality", "Quality validation",
        () => "Validate for ambiguity, duplicates, and syllabus alignment."),
      orchestrateStep("assemble", "Assemble mock",
        () => "Assemble the final mock with instructions, sections, and answer key."),
      orchestrateStep("explanations", "Generate explanations",
        () => "Generate concise but complete explanations for every question."),
    ],
  },
  pyq_analyzer: {
    id: "pyq_analyzer",
    title: "PYQ Analyzer",
    description: "Analyzes previous years' questions for trends.",
    steps: [
      orchestrateStep("scan", "Scan PYQs",
        (c) => `Scan PYQs for ${String(c.input.subject ?? "the primary exam")} across the last ${Number(c.input.years ?? 10)} years.`),
      orchestrateStep("cluster", "Cluster themes",
        () => "Cluster questions into recurring themes and rank by frequency."),
      orchestrateStep("forecast", "Forecast high-yield areas",
        () => "Forecast likely upcoming high-yield topics and suggest a study focus."),
    ],
  },
  revision_scheduler: {
    id: "revision_scheduler",
    title: "Revision Scheduler",
    description: "Builds a spaced-revision schedule.",
    steps: [
      orchestrateStep("gather", "Gather learned topics",
        () => "Gather the student's recently learned and low-retention topics."),
      orchestrateStep("schedule", "Build spaced schedule",
        () => "Build a spaced-repetition revision schedule for the next 30 days."),
    ],
  },
  pdf_knowledge_extraction: {
    id: "pdf_knowledge_extraction",
    title: "PDF Knowledge Extraction",
    description: "Extracts structured knowledge from uploaded PDFs.",
    steps: [
      orchestrateStep("index", "Index PDFs",
        (c) => `Index the PDFs specified: ${JSON.stringify(c.input.pdfIds ?? [])}.`),
      orchestrateStep("extract", "Extract knowledge",
        () => "Extract concepts, definitions, formulas, and exam-relevant facts."),
      orchestrateStep("summaries", "Summaries & flashcards",
        () => "Produce chapter summaries and candidate flashcards from the extracted knowledge."),
    ],
  },
  current_affairs_digest: {
    id: "current_affairs_digest",
    title: "Current Affairs Digest",
    description: "Summarizes current affairs for a week or month.",
    steps: [
      orchestrateStep("collect", "Collect items",
        (c) => `Collect current affairs items for the last ${Number(c.input.days ?? 7)} days.`),
      orchestrateStep("group", "Group by theme",
        () => "Group items by exam-relevant themes (polity, economy, IR, S&T, environment)."),
      orchestrateStep("digest", "Produce digest",
        () => "Produce a concise digest with prelims-style facts and mains-style angles."),
    ],
  },
  exam_strategy_builder: {
    id: "exam_strategy_builder",
    title: "Exam Strategy Builder",
    description: "Produces a personalized exam-day strategy.",
    steps: [
      orchestrateStep("analyze", "Analyze profile",
        () => "Analyze the student's strengths, weaknesses, and mock trends."),
      orchestrateStep("strategy", "Draft strategy",
        () => "Draft section-wise attempt strategy, time allocation, and risk plan for exam day."),
    ],
  },
};

export function getWorkflow(id: string): WorkflowDefinition | undefined {
  return WORKFLOWS[id];
}

export function listWorkflows(): Array<Pick<WorkflowDefinition, "id" | "title" | "description">> {
  return Object.values(WORKFLOWS).map(({ id, title, description }) => ({ id, title, description }));
}
