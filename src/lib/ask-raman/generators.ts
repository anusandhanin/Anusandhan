// Ask Raman — inline resource generators. Each generator turns the last
// answer into a study resource by streaming a specialised prompt through
// the same `streamChat` transport already used by the conversation, then
// persists the result as an Artifact. No navigation, no duplicate work.

import { streamChat, type ChatCitation } from "@/lib/ai-client";
import { type Artifact, type ArtifactKind, saveArtifact } from "./artifacts";

export type GenerateContext = {
  threadId: string;
  messageId: string;
  question?: string;
  answer: string;
  subject?: string;
  chapter?: string;
  concept?: string;
};

type PromptSpec = { title: string; mode: string; prompt: string };

function buildPrompt(kind: ArtifactKind, ctx: GenerateContext): PromptSpec {
  const q = ctx.question ? `Question: ${ctx.question}\n\n` : "";
  const src = `${q}Answer:\n${ctx.answer}`;
  const meta = [ctx.subject, ctx.chapter, ctx.concept].filter(Boolean).join(" · ");
  const suffix = meta ? `\n\nContext: ${meta}` : "";
  switch (kind) {
    case "notes":
      return {
        title: `Notes — ${(ctx.question || "Ask Raman").slice(0, 60)}`,
        mode: "notes",
        prompt: `Turn the following answer into clean, exam-ready study notes.
Use clear markdown with headings, bullet points, and bold key terms.
Add a short "Key Takeaways" section at the end.

${src}${suffix}`,
      };
    case "flashcards":
      return {
        title: `Flashcards — ${(ctx.question || "Ask Raman").slice(0, 60)}`,
        mode: "flashcards",
        prompt: `Create 8 spaced-repetition flashcards from the answer below.
Return each card on two lines as:
Q: <question>
A: <concise answer>

Leave one blank line between cards. Do not add any other commentary.

${src}${suffix}`,
      };
    case "quiz":
      return {
        title: `Quiz — ${(ctx.question || "Ask Raman").slice(0, 60)}`,
        mode: "quiz",
        prompt: `Generate a 5-question multiple-choice quiz from the answer below.
For each question use this exact format:

Q1. <question>
A) <option>
B) <option>
C) <option>
D) <option>
Answer: <letter> — <one-line explanation>

${src}${suffix}`,
      };
    case "mindmap":
      return {
        title: `Mind Map — ${(ctx.question || "Ask Raman").slice(0, 60)}`,
        mode: "mindmap",
        prompt: `Convert the answer below into a mind map outline as a
markdown nested list. The root is the central concept; second-level are
main branches; third-level are supporting ideas. Keep each node under 6
words.

${src}${suffix}`,
      };
    case "infographic":
      return {
        title: `Infographic — ${(ctx.question || "Ask Raman").slice(0, 60)}`,
        mode: "infographic",
        prompt: `Design an infographic summary of the answer below.
Return markdown with:
- A one-line hook
- 4 numbered "panels" each with a bold title and a 1-line insight
- A closing "Remember" line with the key takeaway

${src}${suffix}`,
      };
    case "plan":
      return {
        title: `Study plan — ${(ctx.question || "Ask Raman").slice(0, 60)}`,
        mode: "plan",
        prompt: `Create a focused 5-day study plan to master this topic.
For each day (Day 1 — Day 5) provide a short heading, three tasks with
estimated minutes, and one self-check question. Use markdown.

${src}${suffix}`,
      };
    case "bookmark":
      return {
        title: (ctx.question || ctx.answer).slice(0, 80) || "Ask Raman",
        mode: "bookmark",
        prompt: "",
      };
  }
}

export type GenerateHandlers = {
  onDelta?: (delta: string) => void;
  onCitations?: (c: ChatCitation[]) => void;
};

/** Stream a resource inline and persist as an artifact. */
export async function generateArtifact(
  kind: ArtifactKind,
  ctx: GenerateContext,
  handlers: GenerateHandlers = {},
): Promise<Artifact> {
  const spec = buildPrompt(kind, ctx);

  // Bookmarks and "save to memory" don't need a model round-trip; keep the
  // artifact small and instantaneous.
  if (kind === "bookmark") {
    const artifact: Artifact = {
      id: crypto.randomUUID(),
      threadId: ctx.threadId,
      messageId: ctx.messageId,
      kind,
      title: spec.title,
      content: ctx.answer,
      subject: ctx.subject,
      chapter: ctx.chapter,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    saveArtifact(artifact);
    return artifact;
  }

  let text = "";
  await streamChat(
    {
      surface: "doubt",
      mode: spec.mode,
      subject: ctx.subject,
      chapter: ctx.chapter,
      concept: ctx.concept,
      conversationId: ctx.threadId,
      messages: [{ role: "user", content: spec.prompt }],
    },
    {
      onDelta: (d) => {
        text += d;
        handlers.onDelta?.(d);
      },
      onCitations: (c) => handlers.onCitations?.(c),
      onError: (err) => {
        if (!text.trim()) text = `Sorry — ${err.message}`;
      },
    },
  );

  const artifact: Artifact = {
    id: crypto.randomUUID(),
    threadId: ctx.threadId,
    messageId: ctx.messageId,
    kind,
    title: spec.title,
    content: text.trim() || `(no ${kind} generated)`,
    subject: ctx.subject,
    chapter: ctx.chapter,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  saveArtifact(artifact);
  return artifact;
}
