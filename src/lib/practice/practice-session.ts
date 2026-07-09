/**
 * Practice Session.
 *
 * Stateful facade around a single practice run. Owns the queue, the
 * evaluation loop, hint reveal, solution reveal, and event emission.
 * Adaptive difficulty is delegated to `practice-engine`.
 */

import type { PracticeContext } from "./practice-context";
import type {
  DifficultyLevel, PracticeQuestion, QuestionType,
} from "./practice-generator";
import { generateQuestions } from "./practice-generator";
import { evaluateAnswer, type AnswerValue, type EvaluationResult } from "./practice-scoring";
import { publishPracticeEvent, PRACTICE_EVENTS } from "./practice-events";
import { adaptDifficulty } from "./practice-engine";

export type SessionMode =
  | "timed" | "untimed" | "quick" | "focused"
  | "weak_topic" | "revision" | "mixed";

export type SessionConfig = {
  mode: SessionMode;
  types: QuestionType[];
  target_count: number;
  initial_difficulty: DifficultyLevel;
  time_limit_ms?: number;
};

export type QuestionOutcome = {
  question: PracticeQuestion;
  result: EvaluationResult;
  submitted: AnswerValue;
};

export type SessionSnapshot = {
  id: string;
  status: "idle" | "running" | "completed" | "aborted";
  started_at?: string;
  ended_at?: string;
  current_index: number;
  questions: PracticeQuestion[];
  outcomes: QuestionOutcome[];
  hints_revealed_by_qid: Record<string, number>;
  solution_viewed_qids: Set<string>;
  current_difficulty: DifficultyLevel;
  config: SessionConfig;
};

function genId(): string {
  return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export class PracticeSession {
  readonly state: SessionSnapshot;
  constructor(readonly context: PracticeContext, config: SessionConfig) {
    this.state = {
      id: genId(),
      status: "idle",
      current_index: 0,
      questions: [],
      outcomes: [],
      hints_revealed_by_qid: {},
      solution_viewed_qids: new Set<string>(),
      current_difficulty: config.initial_difficulty,
      config,
    };
  }

  async start(): Promise<void> {
    this.state.status = "running";
    this.state.started_at = new Date().toISOString();
    this.state.questions = await generateQuestions({
      context: this.context,
      types: this.state.config.types,
      difficulty: this.state.current_difficulty,
      count: this.state.config.target_count,
    });
    publishPracticeEvent({
      user_id: this.context.user_id,
      name: PRACTICE_EVENTS.Started,
      correlation_id: this.context.correlation_id,
      payload: {
        session_id: this.state.id,
        mode: this.state.config.mode,
        count: this.state.questions.length,
      },
    });
  }

  current(): PracticeQuestion | null {
    return this.state.questions[this.state.current_index] ?? null;
  }

  revealHint(): string | null {
    const q = this.current();
    if (!q) return null;
    const shown = this.state.hints_revealed_by_qid[q.id] ?? 0;
    const next = q.hints[shown];
    if (next == null) return null;
    this.state.hints_revealed_by_qid[q.id] = shown + 1;
    publishPracticeEvent({
      user_id: this.context.user_id,
      name: PRACTICE_EVENTS.HintUsed,
      correlation_id: this.context.correlation_id,
      payload: { session_id: this.state.id, question_id: q.id, hint_index: shown },
    });
    return next;
  }

  viewSolution(): PracticeQuestion["solution"] | null {
    const q = this.current();
    if (!q) return null;
    this.state.solution_viewed_qids.add(q.id);
    publishPracticeEvent({
      user_id: this.context.user_id,
      name: PRACTICE_EVENTS.SolutionViewed,
      correlation_id: this.context.correlation_id,
      payload: { session_id: this.state.id, question_id: q.id },
    });
    return q.solution;
  }

  submit(input: { submitted: AnswerValue; time_taken_ms: number; self_confidence?: number }): EvaluationResult | null {
    const q = this.current();
    if (!q) return null;
    const result = evaluateAnswer({
      question: q,
      submitted: input.submitted,
      time_taken_ms: input.time_taken_ms,
      hints_used: this.state.hints_revealed_by_qid[q.id] ?? 0,
      solution_viewed: this.state.solution_viewed_qids.has(q.id),
      self_confidence: input.self_confidence,
    });
    this.state.outcomes.push({ question: q, result, submitted: input.submitted });
    publishPracticeEvent({
      user_id: this.context.user_id,
      name: PRACTICE_EVENTS.QuestionAnswered,
      correlation_id: this.context.correlation_id,
      payload: {
        session_id: this.state.id, question_id: q.id,
        correct: result.correct, accuracy: result.accuracy,
        difficulty: result.difficulty, time_ms: result.time_taken_ms,
        mastery_gain: result.mastery_gain,
      },
    });
    publishPracticeEvent({
      user_id: this.context.user_id,
      name: PRACTICE_EVENTS.MasteryUpdated,
      correlation_id: this.context.correlation_id,
      payload: {
        session_id: this.state.id,
        concept_ids: q.linked.concept_ids ?? [],
        delta: result.mastery_gain,
      },
    });
    this.state.current_difficulty = adaptDifficulty(this.state);
    this.state.current_index += 1;
    return result;
  }

  complete(): SessionSnapshot {
    this.state.status = "completed";
    this.state.ended_at = new Date().toISOString();
    const total = this.state.outcomes.length || 1;
    const accuracy =
      this.state.outcomes.reduce((s, o) => s + o.result.accuracy, 0) / total;
    const gain =
      this.state.outcomes.reduce((s, o) => s + o.result.mastery_gain, 0);
    publishPracticeEvent({
      user_id: this.context.user_id,
      name: PRACTICE_EVENTS.Completed,
      correlation_id: this.context.correlation_id,
      payload: {
        session_id: this.state.id, mode: this.state.config.mode,
        answered: this.state.outcomes.length, accuracy, mastery_gain: gain,
      },
    });
    return this.snapshot();
  }

  abort(): SessionSnapshot {
    this.state.status = "aborted";
    this.state.ended_at = new Date().toISOString();
    return this.snapshot();
  }

  snapshot(): SessionSnapshot {
    return { ...this.state, solution_viewed_qids: new Set(this.state.solution_viewed_qids) };
  }
}
