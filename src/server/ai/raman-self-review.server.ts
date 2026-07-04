// Phase 15.3 — Deterministic silent self-review + analytics signals.
// No second LLM call. Pure heuristics over the last user turn, the
// assistant response, and the working-memory / context we already built.

type Msg = { role: "user" | "assistant" | "system"; content: string; attachments?: unknown[] };

export interface SelfReview {
  answered: boolean;
  too_long: boolean;
  repetition_detected: boolean;
  suggest_diagram: boolean;
  suggest_notes: boolean;
  suggest_flashcards: boolean;
  suggest_quiz: boolean;
  suggest_learning_map: boolean;
  prerequisite_skipped: boolean;
  notes: string[];
}

export interface AnalyticsSignals {
  message_count: number;
  user_messages: number;
  assistant_messages: number;
  attachments: number;
  response_chars: number;
  response_words: number;
  diagrams_this_reply: number;
  callouts_this_reply: number;
  formulas_this_reply: number;
  cognitive_load: "Low" | "Medium" | "High";
  question_type: "definition" | "howto" | "why" | "example" | "compare" | "solve" | "other";
}

function detectQuestionType(text: string): AnalyticsSignals["question_type"] {
  const t = text.toLowerCase();
  if (/\bwhat\s+is\b|\bdefine\b|\bmeaning of\b/.test(t)) return "definition";
  if (/\bhow (do|to|can|does)\b/.test(t)) return "howto";
  if (/\bwhy\b/.test(t)) return "why";
  if (/\bexample|instance|illustrate\b/.test(t)) return "example";
  if (/\bcompare|difference|vs\.?\b/.test(t)) return "compare";
  if (/\bsolve|calculate|find |evaluate|prove\b/.test(t)) return "solve";
  return "other";
}

/**
 * Build deterministic signals about a Raman turn.
 */
export function buildSelfReview(
  messages: Msg[],
  assistantResponse: string,
): { review: SelfReview; signals: AnalyticsSignals; quality_score: number } {
  const userTurns = messages.filter((m) => m.role === "user");
  const assistantTurns = messages.filter((m) => m.role === "assistant");
  const priorAssistant = assistantTurns.map((m) => m.content).join("\n\n");
  const lastUser = userTurns[userTurns.length - 1]?.content ?? "";

  const responseChars = assistantResponse.length;
  const responseWords = assistantResponse.trim().split(/\s+/).filter(Boolean).length;
  const diagrams = (assistantResponse.match(/```svg\b/gi) ?? []).length;
  const callouts = (assistantResponse.match(/^\s*>\s*\[!/gm) ?? []).length;
  const formulas = (assistantResponse.match(/\$[^$\n]+\$|\$\$[^$]+\$\$/g) ?? []).length;

  // "answered" heuristic: non-trivial length + not solely a clarifying question.
  const trailing = assistantResponse.trim().slice(-160);
  const endsWithQuestion = /\?\s*$/.test(trailing);
  const isPureQuestion = endsWithQuestion && responseWords < 30;
  const answered = responseWords >= 20 && !isPureQuestion;

  const tooLong = responseWords > 700;

  // Repetition: any 8-word phrase already in prior assistant text.
  let repetition = false;
  if (priorAssistant.length > 40) {
    const cur = assistantResponse.toLowerCase().replace(/\s+/g, " ");
    const tokens = cur.split(" ");
    for (let i = 0; i + 8 <= tokens.length && !repetition; i += 4) {
      const ng = tokens.slice(i, i + 8).join(" ");
      if (ng.length > 30 && priorAssistant.toLowerCase().includes(ng)) repetition = true;
    }
  }

  const qType = detectQuestionType(lastUser);
  const topicHint = /diagram|figure|circuit|ray|graph|force|geometry|structure|reaction|flow/i.test(lastUser + " " + assistantResponse);
  const suggestDiagram = topicHint && diagrams === 0 && responseWords > 120;

  const suggestNotes = responseWords > 400 && !/\bnotebook\b/i.test(assistantResponse);
  const suggestFlashcards = (qType === "definition" || formulas >= 2) && !/\bflashcard/i.test(assistantResponse);
  const suggestQuiz = (qType === "solve" || qType === "compare") && assistantTurns.length >= 2 && !/\bquiz\b/i.test(assistantResponse);
  const suggestLearningMap = /prerequisite|before this|foundation|earlier concept/i.test(assistantResponse);

  // Prerequisite skipped: user asked "why" / "solve" and assistant gave < 60 words with no reasoning verbs.
  const reasoningVerbs = /because|therefore|so that|which means|as a result|hence|thus/i.test(assistantResponse);
  const prerequisiteSkipped = (qType === "why" || qType === "solve") && !reasoningVerbs && responseWords < 60;

  const notes: string[] = [];
  if (!answered) notes.push("Response looks incomplete or purely a clarifying question.");
  if (tooLong) notes.push("Response is long; a mid-answer summary would help.");
  if (repetition) notes.push("Overlap with earlier explanation detected.");
  if (suggestDiagram) notes.push("A diagram would likely aid understanding.");
  if (prerequisiteSkipped) notes.push("Reasoning steps may have been skipped.");

  // Cognitive load estimate (mirrors working-memory logic).
  const totalChars = messages.reduce((s, m) => s + (m.content?.length ?? 0), 0);
  const loadScore =
    userTurns.length * 1.2 + diagrams * 1.5 + Math.floor(totalChars / 1500);
  const cognitive_load: AnalyticsSignals["cognitive_load"] =
    loadScore >= 14 ? "High" : loadScore >= 7 ? "Medium" : "Low";

  const attachments = messages.reduce(
    (s, m) => s + (Array.isArray(m.attachments) ? m.attachments.length : 0),
    0,
  );

  // Quality score (0-100): coarse composite, higher is better.
  let score = 60;
  if (answered) score += 15; else score -= 20;
  if (!tooLong) score += 5;
  if (!repetition) score += 8; else score -= 10;
  if (diagrams > 0) score += 4;
  if (callouts > 0) score += 3;
  if (prerequisiteSkipped) score -= 8;
  if (responseWords < 15) score -= 15;
  score = Math.max(0, Math.min(100, score));

  const review: SelfReview = {
    answered,
    too_long: tooLong,
    repetition_detected: repetition,
    suggest_diagram: suggestDiagram,
    suggest_notes: suggestNotes,
    suggest_flashcards: suggestFlashcards,
    suggest_quiz: suggestQuiz,
    suggest_learning_map: suggestLearningMap,
    prerequisite_skipped: prerequisiteSkipped,
    notes,
  };

  const signals: AnalyticsSignals = {
    message_count: messages.length,
    user_messages: userTurns.length,
    assistant_messages: assistantTurns.length + 1,
    attachments,
    response_chars: responseChars,
    response_words: responseWords,
    diagrams_this_reply: diagrams,
    callouts_this_reply: callouts,
    formulas_this_reply: formulas,
    cognitive_load,
    question_type: qType,
  };

  return { review, signals, quality_score: score };
}
