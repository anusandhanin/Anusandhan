// Content Generator Agent — pure planner + prompt builder.
//
// This agent is deterministic scaffolding: it produces a fully-typed
// GeneratedContent object with a rich, exam-aware prompt that downstream
// AI callers (Studios, Mock Architect, Raman, Notes/Flashcards pipelines)
// can feed to any LLM. It does NOT call the model itself, keeping the
// module free of provider coupling and safe to import anywhere.
//
// Additive: no new tables, no schema changes, no writes.

import {
  CONTENT_GENERATOR_VERSION,
  CONTENT_SCHEMA_VERSION,
  ContentInputSchema,
  GeneratedContentSchema,
  type ContentInput,
  type ContentQuestion,
  type ContentSection,
  type GeneratedContent,
  type VisualHint,
} from "@/lib/schema/content-generator";

const TIME_BY_TYPE: Partial<Record<ContentInput["content_type"], number>> = {
  chapter_notes: 40, short_notes: 15, revision_notes: 20, last_minute_notes: 10,
  one_pager: 8, cheat_sheet: 10, memory_notes: 12, formula_sheet: 10,
  mind_map: 15, flowchart: 15, comparison_table: 15,
  practice_questions: 30, topic_test: 45, mixed_test: 60, mock_paper: 180,
  daily_challenge: 12, flashcards: 15, revision_pack: 60, study_plan: 20,
  interview_prep: 30, essay: 45, current_affairs: 15, coding_problem: 45,
  mcq: 20, msq: 20, numerical: 30, assertion_reason: 20, case_based: 30,
  statement_based: 20, true_false: 10, fill_blanks: 10, match_following: 10,
  short_answer: 20, long_answer: 45,
};

function estimateTime(input: ContentInput): number {
  if (input.time_available_min) return input.time_available_min;
  return TIME_BY_TYPE[input.content_type] ?? 30;
}

function defaultQuestionCount(input: ContentInput): number {
  if (input.question_count) return input.question_count;
  switch (input.content_type) {
    case "daily_challenge": return 10;
    case "mock_paper": return 100;
    case "topic_test": return 25;
    case "mixed_test": return 50;
    case "flashcards": return 20;
    case "practice_questions": return 15;
    default: return 5;
  }
}

function baseSections(input: ContentInput): ContentSection[] {
  return [
    { heading: "Concept", body: `Core idea behind ${input.topic} in ${input.subject} for ${input.exam}.` },
    { heading: "Why it matters", body: `Relevance of ${input.topic} to the ${input.exam} syllabus and question trends.` },
    { heading: "Where asked in exams", body: input.pyq_trends.length
        ? `Frequently examined via: ${input.pyq_trends.slice(0, 5).join("; ")}.`
        : `Historically features across ${input.exam} papers.` },
    { heading: "Easy explanation", body: `Teacher-style walkthrough calibrated for a ${input.student_level} learner.` },
    { heading: "Worked example", body: "Step-by-step model solution demonstrating the technique." },
    { heading: "Common mistakes", body: "Traps students fall into and how to avoid them." },
    { heading: "Shortcut / memory trick", body: "Fast recall aids for exam-day use." },
    { heading: "PYQ connection", body: input.pyq_trends.length
        ? `Ties to: ${input.pyq_trends.slice(0, 3).join("; ")}.`
        : `Maps to prior year question patterns for ${input.exam}.` },
  ];
}

function scaffoldQuestions(input: ContentInput, n: number): ContentQuestion[] {
  const out: ContentQuestion[] = [];
  for (let i = 0; i < n; i++) {
    out.push({
      id: `q_${i + 1}`,
      question: `[${input.topic}] question ${i + 1} — to be filled by the LLM using the prompt below.`,
      kind: input.content_type,
      difficulty: input.difficulty,
      options: input.content_type === "mcq" || input.content_type === "msq"
        ? ["Option A", "Option B", "Option C", "Option D"] : undefined,
      answer: "",
      explanation: "",
    });
  }
  return out;
}

function visualsFor(input: ContentInput): VisualHint[] {
  const v: VisualHint[] = [];
  if (["chapter_notes","mind_map","revision_notes","revision_pack"].includes(input.content_type)) {
    v.push({ kind: "mind_map", title: `${input.topic} mind map`,
      spec: `Central node: ${input.topic}. Branches: key subtopics, formulas, PYQ hooks.` });
  }
  if (["comparison_table","chapter_notes","short_notes"].includes(input.content_type)) {
    v.push({ kind: "comparison_table", title: `${input.topic} vs related concepts`,
      spec: "Columns: attribute, this topic, contrasting concept." });
  }
  if (input.subject.toLowerCase().includes("history") || input.content_type === "current_affairs") {
    v.push({ kind: "timeline", title: `${input.topic} timeline`, spec: "Chronological milestones with dates + significance." });
  }
  return v;
}

function buildPrompt(input: ContentInput, questionCount: number): string {
  const lines: string[] = [];
  lines.push("You are Content Generator inside Anusandhan. Produce high-quality, exam-aligned educational content.");
  lines.push("");
  lines.push(`Exam: ${input.exam}`);
  lines.push(`Subject: ${input.subject}`);
  lines.push(`Topic: ${input.topic}${input.subtopic ? ` / ${input.subtopic}` : ""}`);
  lines.push(`Content type: ${input.content_type}`);
  lines.push(`Difficulty: ${input.difficulty}`);
  lines.push(`Language: ${input.language}`);
  lines.push(`Student level: ${input.student_level}`);
  if (input.learning_objective) lines.push(`Learning objective: ${input.learning_objective}`);
  if (input.explanation_style) lines.push(`Preferred style: ${input.explanation_style}`);
  if (input.pyq_trends.length) lines.push(`PYQ trends to reflect: ${input.pyq_trends.join("; ")}`);
  if (input.weak_topics.length) lines.push(`Reinforce these weak areas: ${input.weak_topics.join(", ")}`);
  if (input.current_affairs.length) lines.push(`Current affairs to weave in (only if factual): ${input.current_affairs.join("; ")}`);
  lines.push("");
  lines.push("Rules:");
  lines.push("- Match the latest syllabus and exam pattern exactly.");
  lines.push("- No hallucinations. No outdated syllabus. No duplicate questions.");
  lines.push("- Every explanation: concept → why it matters → where asked → easy explanation → worked example → common mistakes → shortcut → memory trick → practice question → PYQ connection.");
  lines.push("- Balance easy / medium / hard questions and vary phrasing.");
  lines.push("- Use proper educational terminology in the requested language.");
  if (questionCount) lines.push(`- Produce exactly ${questionCount} original questions.`);
  lines.push("");
  lines.push("Output must conform to the GeneratedContent schema v" + CONTENT_SCHEMA_VERSION + ".");
  return lines.join("\n");
}

export function generateContent(rawInput: unknown): GeneratedContent {
  const input = ContentInputSchema.parse(rawInput);
  const questionCount = defaultQuestionCount(input);
  const content: GeneratedContent = {
    title: `${input.topic} — ${input.content_type.replaceAll("_", " ")} (${input.exam})`,
    exam: input.exam,
    subject: input.subject,
    topic: input.topic,
    subtopic: input.subtopic,
    difficulty: input.difficulty,
    language: input.language,
    learning_objective: input.learning_objective ?? `Master ${input.topic} for ${input.exam}.`,
    estimated_study_time_min: estimateTime(input),
    sections: baseSections(input),
    examples: [
      { title: `Model example: ${input.topic}`,
        problem: "Representative problem to be filled by the LLM.",
        solution: "Step-by-step solution to be filled by the LLM.",
        steps: ["Identify given data", "Apply core concept", "Compute", "Verify"] },
    ],
    practice_questions: scaffoldQuestions(input, questionCount),
    key_takeaways: [
      `Definition and scope of ${input.topic}.`,
      `Formulae / rules / facts most tested by ${input.exam}.`,
      `One high-yield shortcut for exam day.`,
    ],
    revision_tips: [
      "Revisit within 24h, 7d, 30d (spaced repetition).",
      "Attempt 5 PYQs after first study.",
    ],
    common_mistakes: ["Misreading the question stem.", "Skipping unit conversions.", "Overlooking edge cases."],
    shortcuts: [`Fast track approach for ${input.topic}.`],
    memory_tricks: [`Mnemonic anchor for ${input.topic}.`],
    pyq_connections: input.pyq_trends.slice(0, 5),
    related_topics: [],
    next_lesson: null,
    visuals: visualsFor(input),
    prompt: buildPrompt(input, questionCount),
    meta: {
      schema_version: CONTENT_SCHEMA_VERSION,
      generated_at: new Date().toISOString(),
      generator_version: CONTENT_GENERATOR_VERSION,
      confidence: 0.7,
      source_agents: [
        "syllabus_builder", "pyq_intelligence", "exam_architect",
        "mock_architect", "daily_challenge", "analytics_readiness",
      ],
    },
  };
  GeneratedContentSchema.parse(content);
  return content;
}
