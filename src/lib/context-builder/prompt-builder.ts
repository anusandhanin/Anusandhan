import type { AIContext } from "./context.types";

export interface PromptOptions {
  systemPreamble?: string;
  includeCitations?: boolean;
  maxPyqs?: number;
  maxConcepts?: number;
}

/** Serialize an AIContext into a grounded, exam-aware LLM prompt. */
export function buildPrompt(context: AIContext, opts: PromptOptions = {}): string {
  const {
    systemPreamble = `You are an expert tutor for ${context.exam.examId}.`,
    includeCitations = true,
    maxPyqs = 5,
    maxConcepts = 8,
  } = opts;

  const sections: string[] = [];
  sections.push(systemPreamble);
  sections.push(
    [
      `Learner Level: ${context.user.level}`,
      `Preferred Language: ${context.user.preferredLanguage}`,
      context.user.weakTopics.length ? `Weak Topics: ${context.user.weakTopics.join(", ")}` : "",
      context.user.strongTopics.length ? `Strong Topics: ${context.user.strongTopics.join(", ")}` : "",
    ].filter(Boolean).join("\n"),
  );

  if (context.learning.currentTopic) {
    sections.push(
      `Current Topic: ${context.learning.currentTopic}\n` +
        `Completion: ${(context.learning.completion * 100).toFixed(0)}%` +
        (context.learning.mockScore != null ? ` · Mock Score: ${context.learning.mockScore}` : ""),
    );
  }

  const concepts = context.knowledge.concepts.slice(0, maxConcepts);
  if (concepts.length) {
    sections.push(
      `Relevant Concepts:\n` +
        concepts.map((c) => `- ${c.name}${c.summary ? ` — ${c.summary}` : ""}`).join("\n"),
    );
  }

  if (context.knowledge.formulas.length) {
    sections.push(
      `Formulas:\n` +
        context.knowledge.formulas.slice(0, maxConcepts).map((f) => `- ${f.latex}${f.description ? ` (${f.description})` : ""}`).join("\n"),
    );
  }

  const pyqs = context.retrieval.pyqs.slice(0, maxPyqs);
  if (pyqs.length) {
    sections.push(`PYQs:\n` + pyqs.map((p) => `- ${p.entity.title}`).join("\n"));
  }

  if (context.memory.mistakes.length) {
    sections.push(`Address Prior Mistakes: ${context.memory.mistakes.join("; ")}`);
  }

  if (includeCitations && context.retrieval.citations.length) {
    sections.push(
      `Available Citations:\n` +
        context.retrieval.citations
          .slice(0, 10)
          .map((c, i) => `[${i + 1}] ${c.sourceId}${c.page ? `:p${c.page}` : ""}${c.url ? ` ${c.url}` : ""}`)
          .join("\n"),
    );
  }

  sections.push(`User Question:\n${context.query}`);

  sections.push(
    [
      "Instructions:",
      `- Explain clearly at a ${context.user.level} level.`,
      "- Focus on the learner's weak areas.",
      "- Use exam-relevant examples and cite sources by their bracketed index.",
      context.user.level === "beginner" ? "- Simplify jargon and add analogies." : "- Include derivations where relevant.",
      context.metadata.confidenceScore < 0.4
        ? "- Retrieval confidence is low; be explicit about uncertainty and avoid speculation."
        : "",
    ]
      .filter(Boolean)
      .join("\n"),
  );

  return sections.join("\n\n");
}
