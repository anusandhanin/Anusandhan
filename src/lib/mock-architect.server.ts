// Mock Architect — server-only.
//
// Non-breaking additive agent. Produces a full "Mock Overview → Blueprint
// → Instructions → Questions → Answer Key → Analytics Schema" bundle for
// any exam. Never plagiarizes: the AI generates original questions inspired
// by the supplied blueprint / patterns.
//
// Composes with existing modules — call sites can feed evidence from
// pyq-mock.server (PYQ blueprints), exam-context-provider, and
// syllabus-builder without those modules needing to change.

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3-flash-preview";

export const MOCK_ARCHITECT_VERSION = "mock-architect/v1";

// ---- Types ---------------------------------------------------------------

export type MockMode =
  | "full"
  | "sectional"
  | "topic"
  | "pyq_style"
  | "adaptive"
  | "personalized"
  | "custom_upload";

export type QuestionType =
  | "MCQ" | "MSQ" | "TrueFalse" | "AssertionReason" | "CaseStudy"
  | "StatementBased" | "Numerical" | "FillBlank" | "Descriptive"
  | "Diagram" | "Match" | "Comprehension" | "Coding" | "Proof"
  | "Subjective" | "Practical" | "Lab" | "Viva";

export interface MockRequest {
  exam: string;                        // e.g. "UPSC Prelims GS Paper I"
  mode: MockMode;
  subject?: string;
  topic?: string;
  chapter?: string;
  language?: "English" | "Hindi" | "Bilingual" | string;
  num_questions: number;
  duration_minutes: number;
  negative_marking?: number;           // e.g. 0.33
  marks_per_correct?: number;
  difficulty_mix?: { easy: number; medium: number; hard: number }; // sums to 1
  allowed_question_types?: QuestionType[];
  syllabus_context?: unknown;          // from getExamContext / syllabus-builder
  pyq_patterns?: unknown;              // from PYQ Intelligence
  weak_topics?: string[];              // for adaptive/personalized
  strong_topics?: string[];
  student_profile?: {
    past_accuracy?: number;
    avg_time_per_q_sec?: number;
    common_mistake_types?: string[];
  };
  uploaded_paper_blueprint?: unknown;  // from PDF parser
  extra_instructions?: string;
  seed?: string;                       // optional deterministic seed
  known_pyq_stems?: string[];          // optional originality guard input
}

export interface MockBlueprintSection {
  name: string;
  question_count: number;
  marks_per_correct: number;
  negative_marks: number;
  time_minutes: number;
  question_types: QuestionType[];
  difficulty_mix: { easy: number; medium: number; hard: number };
  topic_coverage: Array<{ topic: string; questions: number }>;
}

export interface MockBlueprint {
  exam: string;
  mode: MockMode;
  total_questions: number;
  duration_minutes: number;
  marks_total: number;
  language: string;
  sections: MockBlueprintSection[];
  instructions: string[];
  marking_scheme: {
    correct: number;
    incorrect: number;
    unattempted: number;
    partial?: number;
  };
  calculator_allowed?: boolean;
  rough_sheet?: boolean;
  submission_rules?: string[];
}

export interface MockQuestion {
  id: string;                          // stable q_1, q_2, ...
  section: string;
  type: QuestionType;
  topic: string;
  subtopic?: string;
  concept_tested: string;
  difficulty: "Easy" | "Medium" | "Hard" | "Very Hard";
  language: string;
  stem: string;
  options?: string[];                  // for MCQ/MSQ etc.
  correct: string | string[];          // option letter(s) or answer text
  marks: number;
  negative_marks: number;
  expected_time_sec: number;
  fast_time_sec: number;
  explanation: string;                 // detailed why-correct
  distractor_reasons?: Record<string, string>; // why each wrong option is wrong
  shortcut?: string;
  memory_trick?: string;
  bloom_level?: string;
  reference_topic?: string;
}

export interface MockBundle {
  overview: {
    exam: string;
    mode: MockMode;
    total_questions: number;
    duration_minutes: number;
    marks_total: number;
    language: string;
    version: string;
    generated_at: string;
  };
  blueprint: MockBlueprint;
  instructions: string[];
  questions: MockQuestion[];
  time_estimate: {
    ideal_minutes: number;
    average_minutes: number;
    fast_minutes: number;
    lengthy_warning: boolean;
  };
  analytics_schema: {
    per_question: string[];
    per_section: string[];
    overall: string[];
    average_difficulty?: number;
    expected_completion_time?: number;
    average_question_time?: number;
    topic_distribution?: Record<string, number>;
    difficulty_distribution?: Record<string, number>;
    section_distribution?: Record<string, number>;
    estimated_accuracy_target?: number;
  };
  ai_recommendations: string[];
  // Additive hardening fields (all optional — legacy consumers ignore them).
  meta?: any;
  answer_key?: any[];
  quality_score?: any;
  diagnostics?: any;
}

// ---- Blueprint generation (deterministic pre-pass) -----------------------

/**
 * Build a baseline blueprint deterministically before calling the model so
 * question distribution never depends on LLM whim. The model may still
 * refine section names/instructions but must respect these totals.
 */
export function buildBaselineBlueprint(req: MockRequest): MockBlueprint {
  const mix = req.difficulty_mix ?? { easy: 0.2, medium: 0.5, hard: 0.3 };
  const marks = req.marks_per_correct ?? 1;
  const neg = req.negative_marking ?? 0;
  const sections: MockBlueprintSection[] = [
    {
      name: req.subject ?? req.topic ?? "General",
      question_count: req.num_questions,
      marks_per_correct: marks,
      negative_marks: neg,
      time_minutes: req.duration_minutes,
      question_types: req.allowed_question_types ?? ["MCQ"],
      difficulty_mix: mix,
      topic_coverage: req.topic
        ? [{ topic: req.topic, questions: req.num_questions }]
        : [],
    },
  ];
  return {
    exam: req.exam,
    mode: req.mode,
    total_questions: req.num_questions,
    duration_minutes: req.duration_minutes,
    marks_total: req.num_questions * marks,
    language: req.language ?? "English",
    sections,
    instructions: defaultInstructions(req),
    marking_scheme: {
      correct: marks,
      incorrect: -neg,
      unattempted: 0,
    },
    calculator_allowed: false,
    rough_sheet: true,
    submission_rules: [
      "Answers once submitted cannot be changed after final submit.",
      "Auto-submit will occur when the timer reaches zero.",
    ],
  };
}

function defaultInstructions(req: MockRequest): string[] {
  const lines = [
    `This is a ${req.mode.replace("_", " ")} mock for ${req.exam}.`,
    `Total questions: ${req.num_questions}. Duration: ${req.duration_minutes} minutes.`,
  ];
  if (req.negative_marking && req.negative_marking > 0) {
    lines.push(`Negative marking: -${req.negative_marking} per incorrect answer.`);
  } else {
    lines.push("No negative marking.");
  }
  lines.push("Read every question carefully before answering.");
  lines.push("You may mark questions for review and return to them later.");
  return lines;
}

// ---- LLM system prompt ---------------------------------------------------

export const MOCK_ARCHITECT_SYSTEM_PROMPT = `
You are the Mock Architect Agent of Anusandhan.

You simulate real examinations. You NEVER reproduce or paraphrase
copyrighted PYQs verbatim. You generate ORIGINAL questions that match the
supplied blueprint's pattern, difficulty, style, and weightage.

Absolute rules:
- Return ONLY a single JSON object. No prose, no markdown fences.
- Every question must have plausible distractors, unambiguous phrasing,
  exactly one correct answer (unless the type is MSQ), a detailed
  explanation, and reasons every distractor is wrong.
- Respect the blueprint's totals exactly:
  * total questions = sum of section question_counts
  * difficulty mix per section (Easy/Medium/Hard) within ±1 question
  * question types drawn only from the section's allowed types
  * topic_coverage drives topic assignment
- Estimate expected_time_sec, fast_time_sec, and marks per question.
- Never invent PYQs. Never claim any question "appeared in year X".
- If the request specifies a language, honor it. For bilingual, provide
  the question stem in English followed by the same question in Hindi.

Return this shape:

{
  "questions": [
    {
      "id": "q_1",
      "section": string,
      "type": string,
      "topic": string,
      "subtopic": string,
      "concept_tested": string,
      "difficulty": "Easy"|"Medium"|"Hard"|"Very Hard",
      "language": string,
      "stem": string,
      "options": string[],
      "correct": string | string[],
      "marks": number,
      "negative_marks": number,
      "expected_time_sec": number,
      "fast_time_sec": number,
      "explanation": string,
      "distractor_reasons": { "A": string, "B": string, ... },
      "shortcut": string,
      "memory_trick": string,
      "bloom_level": string,
      "reference_topic": string
    }
  ],
  "ai_recommendations": string[]
}
`.trim();

// ---- Runner --------------------------------------------------------------

export async function generateMockBundle(
  apiKey: string,
  req: MockRequest,
): Promise<{ bundle: MockBundle; tokens?: number }> {
  const startedAt = Date.now();
  const blueprint = buildBaselineBlueprint(req);
  const { hashBlueprint, runHardeningPipeline } =
    await import("@/lib/mock-architect-validation.server");
  const blueprint_hash = hashBlueprint(blueprint, req.seed);

  const userPrompt = [
    `Blueprint (respect exactly):`,
    JSON.stringify(blueprint, null, 2),
    "",
    req.syllabus_context
      ? `Syllabus context:\n${JSON.stringify(req.syllabus_context).slice(0, 8000)}`
      : null,
    req.pyq_patterns
      ? `PYQ pattern intelligence (style/difficulty/weightage cues — DO NOT copy any question):\n${JSON.stringify(req.pyq_patterns).slice(0, 8000)}`
      : null,
    req.uploaded_paper_blueprint
      ? `Uploaded-paper blueprint to mimic (structure only, generate fresh questions):\n${JSON.stringify(req.uploaded_paper_blueprint).slice(0, 8000)}`
      : null,
    req.weak_topics?.length ? `Weak topics to emphasize: ${req.weak_topics.join(", ")}` : null,
    req.strong_topics?.length ? `Strong topics to under-weight: ${req.strong_topics.join(", ")}` : null,
    req.student_profile
      ? `Student profile: ${JSON.stringify(req.student_profile)}`
      : null,
    req.extra_instructions ? `Additional instructions: ${req.extra_instructions}` : null,
    "",
    `Generate ${req.num_questions} original questions total.`,
  ].filter(Boolean).join("\n\n");

  const res = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: MOCK_ARCHITECT_SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) {
    throw new Error(`Mock Architect gateway ${res.status}: ${(await res.text()).slice(0, 400)}`);
  }
  const data = await res.json();
  const parsed = JSON.parse(data?.choices?.[0]?.message?.content ?? "{}") as {
    questions?: MockQuestion[]; ai_recommendations?: string[];
  };
  const questions = (parsed.questions ?? []).map((q, i) => ({
    ...q,
    id: q.id ?? `q_${i + 1}`,
    language: q.language ?? blueprint.language,
    marks: q.marks ?? blueprint.marking_scheme.correct,
    negative_marks: q.negative_marks ?? Math.abs(blueprint.marking_scheme.incorrect),
  }));

  const idealMin = Math.round(
    questions.reduce((s, q) => s + (q.expected_time_sec ?? 60), 0) / 60,
  );
  const fastMin = Math.round(
    questions.reduce((s, q) => s + (q.fast_time_sec ?? 40), 0) / 60,
  );
  const bundle: MockBundle = {
    overview: {
      exam: req.exam,
      mode: req.mode,
      total_questions: questions.length,
      duration_minutes: req.duration_minutes,
      marks_total: blueprint.marks_total,
      language: blueprint.language,
      version: MOCK_ARCHITECT_VERSION,
      generated_at: new Date().toISOString(),
    },
    blueprint,
    instructions: blueprint.instructions,
    questions,
    time_estimate: {
      ideal_minutes: idealMin,
      average_minutes: Math.round((idealMin + req.duration_minutes) / 2),
      fast_minutes: fastMin,
      lengthy_warning: idealMin > req.duration_minutes * 1.1,
    },
    analytics_schema: {
      per_question: [
        "attempted", "correct", "time_spent_sec", "changed_answer",
        "marked_for_review", "confidence",
      ],
      per_section: [
        "score", "accuracy", "avg_time_per_q", "difficulty_accuracy",
      ],
      overall: [
        "score", "percentile_estimate", "accuracy", "speed", "negative_marks",
        "topic_accuracy", "subject_accuracy", "difficulty_performance",
        "weak_chapters", "strong_chapters", "careless_mistakes",
        "conceptual_mistakes", "time_wastage", "guessing_score",
        "confidence_score", "readiness_meter", "expected_real_exam_score",
      ],
    },
    ai_recommendations: parsed.ai_recommendations ?? [],
  };

  // ---- Additive hardening: meta, quality, analytics enrichment, diagnostics
  try {
    const report = runHardeningPipeline(bundle, { knownStems: req.known_pyq_stems });
    bundle.meta = {
      schema_version: "1.0",
      blueprint_version: "1.0",
      generated_at: bundle.overview.generated_at,
      exam_name: req.exam,
      subject: req.subject,
      topic: req.topic,
      mode: req.mode,
      blueprint_hash,
      seed: req.seed,
    };
    bundle.answer_key = questions.map((q) => ({
      question_id: q.id,
      correct: q.correct,
      marks: q.marks,
      negative_marks: q.negative_marks,
      explanation: {
        correct_reason: q.explanation,
        distractor_reasons: q.distractor_reasons,
        shortcut: q.shortcut,
        memory_trick: q.memory_trick,
        concept_tested: q.concept_tested,
        reference_topic: q.reference_topic,
      },
    }));
    bundle.quality_score = report.quality;
    bundle.analytics_schema = { ...bundle.analytics_schema, ...report.analytics };
    bundle.diagnostics = {
      generation_time_ms: Date.now() - startedAt,
      tokens_used: data?.usage?.total_tokens,
      model_name: MODEL,
      generation_seed: req.seed,
      validation_warnings: [
        ...report.blueprintValidation.warnings,
        ...report.difficultyValidation.warnings,
        ...report.topicValidation.warnings,
        ...report.answerKeyValidation.warnings,
      ],
      validation_errors: [
        ...report.blueprintValidation.errors,
        ...report.answerKeyValidation.errors,
      ],
    };
  } catch {
    // Hardening is best-effort; never break the existing bundle contract.
  }

  return { bundle, tokens: data?.usage?.total_tokens };
}
