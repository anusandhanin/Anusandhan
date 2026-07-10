// Thin wrapper around the existing mock generation pipeline.
// Purpose: expose a single async function that both the Advanced Builder and
// the Smart Generator can call so business logic is not duplicated.

import {
  generateMockTest,
  hydrateQuestionFromAI,
  type MockTest,
  type ExamType,
  type QType,
  type Difficulty,
  type TestMode,
  type SourceKind,
} from "@/lib/mock-tests";
import {
  recordLearningEvent,
  bumpChallengeProgress,
  syncMissionProgress,
} from "@/lib/learning-engine";

export type GenerateConfig = {
  title: string;
  exam: ExamType;
  source: SourceKind;
  sourceLabel: string;
  subject: string;
  chapters?: string[];
  language: string;
  mode: TestMode;
  difficulty: Difficulty;
  count: number;
  durationMinutes: number;
  marksPerQuestion: number;
  negativeMarking: number;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  types: QType[];
  scheduledAt?: number | null;
};

export async function runMockGeneration(cfg: GenerateConfig): Promise<MockTest> {
  const t = generateMockTest({
    title: cfg.title,
    exam: cfg.exam,
    source: cfg.source,
    sourceLabel: cfg.sourceLabel || cfg.subject,
    subject: cfg.subject,
    chapters: cfg.chapters,
    language: cfg.language,
    mode: cfg.mode,
    difficulty: cfg.difficulty,
    count: cfg.count,
    durationMinutes: cfg.durationMinutes,
    marksPerQuestion: cfg.marksPerQuestion,
    negativeMarking: cfg.negativeMarking,
    randomizeQuestions: cfg.randomizeQuestions,
    randomizeOptions: cfg.randomizeOptions,
    types: cfg.types,
    scheduledAt: cfg.scheduledAt ?? null,
  });

  const { generateMockTest: aiGen } = await import("@/lib/ai.functions");
  const res: any = await aiGen({
    data: {
      exam: cfg.exam,
      subject: cfg.subject || undefined,
      chapters: cfg.chapters,
      language: cfg.language,
      difficulty: cfg.difficulty,
      types: cfg.types,
      topic: cfg.subject || cfg.sourceLabel || cfg.title || undefined,
      prompt: `Produce exam-quality, unique questions with meaningful distractors. No placeholder text. Chapters: ${(cfg.chapters || []).join(", ") || "syllabus"}.`,
      durationMinutes: cfg.durationMinutes,
      totalQuestions: cfg.count,
    },
  });

  const aiQs: Array<Record<string, unknown>> = Array.isArray(res?.questions)
    ? res.questions
    : [];
  if (!aiQs.length) throw new Error("AI didn't return any questions. Try again or narrow the topic.");

  const hydrated: typeof t.questions = [];
  for (let i = 0; i < t.questions.length && i < aiQs.length; i++) {
    const h = hydrateQuestionFromAI(t.questions[i], aiQs[i]);
    if (h) hydrated.push(h);
  }
  if (!hydrated.length) throw new Error("AI response was not usable. Please retry.");

  t.questions = hydrated;
  t.sections = t.sections
    .map((sec) => ({
      ...sec,
      questionIds: sec.questionIds.filter((id) => hydrated.some((q) => q.id === id)),
    }))
    .filter((sec) => sec.questionIds.length);
  if (!t.sections.length) {
    t.sections = [
      { id: crypto.randomUUID(), name: "Full Paper", questionIds: hydrated.map((q) => q.id) },
    ];
  }

  void (async () => {
    try {
      await recordLearningEvent({
        event_type: "mock_test_attempted",
        source: "mock-tests",
        subject: cfg.subject || null,
        topic: cfg.sourceLabel || cfg.title || null,
        difficulty: cfg.difficulty,
        metadata: {
          exam: cfg.exam,
          count: cfg.count,
          duration_minutes: cfg.durationMinutes,
          types: cfg.types,
        },
      });
      await bumpChallengeProgress("mini_mock");
      await syncMissionProgress();
    } catch {
      /* non-fatal */
    }
  })();

  return t;
}
