/**
 * Reader AI Action Runner.
 *
 * The single call site the Reader uses. Responsibilities:
 *
 *  1. Build the AI Orchestrator request (via existing `ai.functions.ts`).
 *  2. Emit lifecycle events onto the shared platform bus so KG / Analytics
 *     / Mission / Observability consumers react (Slice 2.5).
 *  3. Persist the turn in Reader conversation history.
 *  4. Attach citations, follow-ups, and observability metadata.
 *
 * Providers are never contacted directly — the endpoint kind chosen for
 * each action goes through the existing orchestrator's routing chain.
 */

import {
  explainQuestion,
  generateNotes,
  generateQuiz,
  generateFlashcards,
  generateMindMap,
  ramanCardAction,
} from "@/lib/ai.functions";
import { emitReader, READER_EVENTS } from "@/lib/reader-platform";
import { buildReaderPrompt } from "./reader-prompts";
import { streamText, type StreamOptions } from "./reader-stream";
import { buildReaderCitations, classifyResponseKind } from "./reader-citations";
import { suggestFollowups } from "./reader-followups";
import { appendReaderTurn } from "./reader-history";
import type {
  ReaderAIAction,
  ReaderAIRequest,
  ReaderAIResult,
  ReaderContext,
  ReaderConversationTurn,
  ReaderObservabilityRecord,
} from "./reader-ai-types";

function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Route a ReaderAIAction to the correct orchestrator wrapper. All wrappers
 * return `{ content?: string }` or a structured payload; we stringify.
 */
async function runOrchestrator(
  ctx: ReaderContext,
  action: ReaderAIAction,
  prompt: string,
  socratic: boolean,
  targetLanguage: string | undefined,
): Promise<string> {
  const { system, prompt: fullPrompt } = buildReaderPrompt(ctx, action, prompt, {
    socratic,
    targetLanguage,
  });
  const combined = `${system}\n\n${fullPrompt}`;
  const selectionQuote = ctx.selection?.quote ?? prompt;

  switch (action) {
    case "flashcards": {
      const raw = await generateFlashcards({ data: { prompt: combined, count: 5 } }) as
        { flashcards?: { front: string; back: string }[] };
      const list = raw.flashcards ?? [];
      return list.length
        ? list.map((f, i) => `${i + 1}. Q: ${f.front}\n   A: ${f.back}`).join("\n\n")
        : "No flashcards generated.";
    }
    case "mcqs":
    case "subjective": {
      const raw = await generateQuiz({ data: {
        prompt: combined, count: 5, type: action === "mcqs" ? "mcq" : "subjective", difficulty: "mixed",
      } }) as { questions?: { question?: string; text?: string; options?: string[]; correctIndex?: number; answer?: unknown }[] };
      const list = raw.questions ?? [];
      return list.length
        ? list.map((q, i) => {
            const stem = q.question ?? q.text ?? "(question)";
            const opts = q.options?.map((o, oi) => `   ${String.fromCharCode(65 + oi)}. ${o}`).join("\n") ?? "";
            const ans = q.correctIndex !== undefined
              ? `Answer: ${String.fromCharCode(65 + q.correctIndex)}`
              : q.answer ? `Answer: ${String(q.answer)}` : "";
            return `${i + 1}. ${stem}\n${opts}${opts ? "\n" : ""}${ans}`.trim();
          }).join("\n\n")
        : "No questions generated.";
    }
    case "mindmap": {
      const raw = await generateMindMap({ data: { prompt: combined } }) as { content?: string };
      return raw.content ?? "";
    }
    case "revision":
    case "summarize": {
      const raw = await generateNotes({ data: { prompt: combined, format: "summary" } }) as { content?: string };
      return raw.content ?? "";
    }
    case "translate": {
      const raw = await ramanCardAction({ data: {
        action: "translate", front: selectionQuote, back: "", language: targetLanguage ?? "hi",
      } }) as { content?: string };
      return raw.content ?? "";
    }
    case "simplify":
    case "explain":
    case "expand":
    case "examples":
    case "analogies":
    case "formula":
    case "diagram":
    case "table":
    case "socratic":
    case "numerical":
    case "ask":
    default: {
      const raw = await explainQuestion({ data: { context: combined } }) as { content?: string };
      return raw.content ?? "";
    }
  }
}

export type RunReaderAIOptions = StreamOptions & {
  history?: ReaderConversationTurn[];
  persistToHistory?: boolean;
};

export async function runReaderAI(
  ctx: ReaderContext,
  request: ReaderAIRequest,
  opts: RunReaderAIOptions = {},
): Promise<ReaderAIResult> {
  const request_id = newId("re_ai");
  const started = performance.now();
  const startedISO = new Date().toISOString();
  const targetLanguage = request.target_language ?? (request.action === "translate" ? "hi" : undefined);
  const socratic = request.socratic ?? request.action === "socratic";

  emitReader(ctx.student.user_id, READER_EVENTS.AiActionRequested, {
    note_id: ctx.note.id,
    action: request.action,
    request_id,
    correlation_id: ctx.workflow.correlation_id,
  });

  const streamStarted = performance.now();
  let text = "";
  let retries = 0;
  try {
    text = await streamText(
      async () => runOrchestrator(ctx, request.action, request.prompt, socratic, targetLanguage),
      {
        signal: opts.signal,
        onStart: () => {
          opts.onStart?.();
          emitReader(ctx.student.user_id, READER_EVENTS.AiActionRequested, {
            note_id: ctx.note.id, action: request.action, request_id, phase: "started",
          });
        },
        onChunk: opts.onChunk,
        onEnd: opts.onEnd,
        chunkSize: opts.chunkSize,
        chunkDelayMs: opts.chunkDelayMs,
      },
    );
  } catch (err) {
    const aborted = (err as { name?: string } | undefined)?.name === "AbortError";
    const observability: ReaderObservabilityRecord = {
      started_at: startedISO,
      ended_at: new Date().toISOString(),
      latency_ms: Math.round(performance.now() - started),
      streaming_ms: Math.round(performance.now() - streamStarted),
      retries,
      success: false,
      error: aborted ? "aborted" : (err instanceof Error ? err.message : String(err)),
    };
    emitReader(ctx.student.user_id, READER_EVENTS.AiActionCompleted, {
      note_id: ctx.note.id, action: request.action, request_id, success: false,
      aborted, latency_ms: observability.latency_ms,
    });
    throw Object.assign(err instanceof Error ? err : new Error(String(err)), { observability });
  }

  const citations = buildReaderCitations(ctx, text);
  const followups = suggestFollowups(ctx, request.action, text);
  const kind = classifyResponseKind(text);
  const observability: ReaderObservabilityRecord = {
    started_at: startedISO,
    ended_at: new Date().toISOString(),
    latency_ms: Math.round(performance.now() - started),
    streaming_ms: Math.round(performance.now() - streamStarted),
    retries,
    success: true,
  };

  const turn: ReaderConversationTurn = {
    id: request_id,
    role: "assistant",
    action: request.action,
    text,
    citations,
    kind,
    created_at: observability.ended_at,
    meta: { correlation_id: ctx.workflow.correlation_id },
  };

  if (opts.persistToHistory !== false) {
    appendReaderTurn(ctx.student.user_id, ctx.note.id, {
      id: `${request_id}_u`,
      role: "user",
      action: request.action,
      text: request.prompt,
      created_at: startedISO,
    });
    appendReaderTurn(ctx.student.user_id, ctx.note.id, turn);
  }

  // Lifecycle + specialised completion events.
  emitReader(ctx.student.user_id, READER_EVENTS.AiActionCompleted, {
    note_id: ctx.note.id, action: request.action, request_id,
    correlation_id: ctx.workflow.correlation_id,
    latency_ms: observability.latency_ms, success: true,
  });
  switch (request.action) {
    case "flashcards": emitReader(ctx.student.user_id, READER_EVENTS.FlashcardsGenerated, { note_id: ctx.note.id, request_id }); break;
    case "mcqs":
    case "subjective": emitReader(ctx.student.user_id, READER_EVENTS.QuizGenerated, { note_id: ctx.note.id, request_id }); break;
    case "summarize":
    case "revision": emitReader(ctx.student.user_id, READER_EVENTS.SummaryGenerated, { note_id: ctx.note.id, request_id }); break;
    case "mindmap": emitReader(ctx.student.user_id, READER_EVENTS.MindmapGenerated, { note_id: ctx.note.id, request_id }); break;
    default: break;
  }

  const suggestions = followups;
  return {
    request_id,
    correlation_id: ctx.workflow.correlation_id,
    action: request.action,
    text,
    citations,
    followups,
    suggestions,
    kind,
    observability,
  };
}
