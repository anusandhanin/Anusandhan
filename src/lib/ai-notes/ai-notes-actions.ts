/**
 * AI Notes — action runner.
 *
 * Single entry point the Notes Workspace calls. Responsibilities:
 *  1. Build the AI Notes context (reader + grounding + notes + memory).
 *  2. Assemble a deterministic prompt for the action.
 *  3. Dispatch through the existing AI Orchestrator wrappers only —
 *     never a raw provider call.
 *  4. Stream the response into the editor via `streamAINoteResult`.
 *  5. Publish lifecycle events onto the shared platform bus.
 *  6. Record the turn in per-note history + update writing memory.
 */

import {
  generateNotes,
  generateFlashcards,
  generateQuiz,
  generateMindMap,
} from "@/lib/ai.functions";
import { buildAINoteContext, type BuildAINoteContextInput, type AINoteContext } from "./ai-notes-context";
import { buildAINotePrompt } from "./ai-notes-prompts";
import { AI_NOTE_EVENTS, publishAINoteEvent } from "./ai-notes-events";
import { streamAINoteResult, type StreamHandlers, type StreamHandle, type StreamOptions } from "./ai-notes-stream";
import { recordAINoteTurn, type AINoteTurn } from "./ai-notes-history";
import { recordEdit } from "./ai-notes-memory";
import { recordRegeneration, writeAINoteMemory } from "./ai-notes-memory";
import type { AINoteAction, AINoteInsertMode } from "./ai-notes-tools";
import { getAINoteTool } from "./ai-notes-tools";

export type RunAINoteInput = BuildAINoteContextInput & {
  action: AINoteAction;
  instruction?: string;
  note_id?: string;
  regenerated_from?: string;
  insert?: AINoteInsertMode;
  stream?: StreamHandlers;
  streamOptions?: StreamOptions;
};

export type RunAINoteResult = {
  turn: AINoteTurn;
  output: string;
  insert: AINoteInsertMode;
  context: AINoteContext;
  cancel: () => void;
};

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

async function dispatch(action: AINoteAction, combined: string): Promise<string> {
  if (action === "to-flashcards") {
    const raw = await generateFlashcards({ data: { prompt: combined, count: 8 } }) as
      { flashcards?: { front: string; back: string }[] };
    const list = raw.flashcards ?? [];
    return list.length
      ? list.map((f, i) => `**Q${i + 1}.** ${f.front}\n\n**A.** ${f.back}`).join("\n\n")
      : "_No flashcards generated._";
  }
  if (action === "to-quiz") {
    const raw = await generateQuiz({ data: { prompt: combined, count: 5, type: "mcq", difficulty: "mixed" } }) as
      { questions?: { question?: string; text?: string; options?: string[]; correctIndex?: number }[] };
    const list = raw.questions ?? [];
    return list.length
      ? list.map((q, i) => {
          const stem = q.question ?? q.text ?? "(question)";
          const opts = q.options?.map((o, oi) =>
            `- ${String.fromCharCode(65 + oi)}. ${o}${q.correctIndex === oi ? "  ✅" : ""}`).join("\n") ?? "";
          return `**${i + 1}. ${stem}**\n${opts}`;
        }).join("\n\n")
      : "_No questions generated._";
  }
  if (action === "to-mindmap") {
    const raw = await generateMindMap({ data: { prompt: combined } }) as { markdown?: string; content?: string };
    return raw.markdown ?? raw.content ?? "_No mind map generated._";
  }
  const raw = await generateNotes({ data: { prompt: combined } }) as
    { content?: string; text?: string; notes?: string };
  return raw.content ?? raw.text ?? raw.notes ?? "";
}

export async function runAINote(input: RunAINoteInput): Promise<RunAINoteResult> {
  const context = await buildAINoteContext(input);
  const { system, prompt } = buildAINotePrompt(context, input.action, input.instruction ?? "");
  const combined = `${system}\n\n${prompt}`;
  const tool = getAINoteTool(input.action);
  const insert: AINoteInsertMode = input.insert ?? tool?.default_insert ?? "append";
  const t0 = Date.now();

  publishAINoteEvent({
    user_id: input.user_id, note_id: input.note_id, correlation_id: context.correlation_id,
    name: AI_NOTE_EVENTS.Requested,
    payload: { action: input.action, insert, sources: context.sources_used },
  });
  publishAINoteEvent({
    user_id: input.user_id, note_id: input.note_id, correlation_id: context.correlation_id,
    name: AI_NOTE_EVENTS.Started, payload: { action: input.action },
  });

  let finalOutput = "";
  const handle: StreamHandle = streamAINoteResult(
    async () => {
      try {
        const out = await dispatch(input.action, combined);
        finalOutput = out;
        return out;
      } catch (err) {
        publishAINoteEvent({
          user_id: input.user_id, note_id: input.note_id, correlation_id: context.correlation_id,
          name: AI_NOTE_EVENTS.Failed,
          payload: { action: input.action, error: (err as Error).message },
        });
        throw err;
      }
    },
    input.stream ?? {},
    input.streamOptions,
  );

  try {
    await handle.done;
  } catch {
    /* Failure already emitted; propagate a lightweight turn so the UI can retry. */
  }

  const latency_ms = Date.now() - t0;
  const turn: AINoteTurn = {
    id: genId("aturn"),
    note_id: input.note_id ?? "",
    action: input.action,
    prompt: input.instruction ?? "",
    output: finalOutput,
    accepted: false,
    edited: false,
    regenerated_from: input.regenerated_from,
    latency_ms,
    created_at: new Date().toISOString(),
  };
  recordAINoteTurn(turn);
  writeAINoteMemory(input.user_id, { last_action: input.action });
  if (input.regenerated_from) recordRegeneration(input.user_id);

  publishAINoteEvent({
    user_id: input.user_id, note_id: input.note_id, correlation_id: context.correlation_id,
    name: AI_NOTE_EVENTS.Completed,
    payload: { action: input.action, latency_ms, length: finalOutput.length, insert },
  });

  // Semantic follow-up events for KG / analytics consumers.
  switch (input.action) {
    case "to-flashcards":
      publishAINoteEvent({ user_id: input.user_id, note_id: input.note_id,
        correlation_id: context.correlation_id, name: AI_NOTE_EVENTS.FlashcardsGenerated });
      break;
    case "rewrite":
      publishAINoteEvent({ user_id: input.user_id, note_id: input.note_id,
        correlation_id: context.correlation_id, name: AI_NOTE_EVENTS.Rewritten });
      break;
    case "expand":
      publishAINoteEvent({ user_id: input.user_id, note_id: input.note_id,
        correlation_id: context.correlation_id, name: AI_NOTE_EVENTS.Expanded });
      break;
    case "condense":
    case "template-chapter-summary":
    case "template-topic-summary":
      publishAINoteEvent({ user_id: input.user_id, note_id: input.note_id,
        correlation_id: context.correlation_id, name: AI_NOTE_EVENTS.Summarized });
      break;
    default:
      if (input.action.startsWith("generate-from-")) {
        publishAINoteEvent({ user_id: input.user_id, note_id: input.note_id,
          correlation_id: context.correlation_id, name: AI_NOTE_EVENTS.Generated });
      }
  }

  return { turn, output: finalOutput, insert, context, cancel: handle.cancel };
}

export function cancelAINoteRun(handle: StreamHandle, meta: { user_id: string; note_id?: string; correlation_id?: string }): void {
  handle.cancel();
  publishAINoteEvent({
    user_id: meta.user_id, note_id: meta.note_id, correlation_id: meta.correlation_id,
    name: AI_NOTE_EVENTS.Cancelled,
  });
}

export function markAINoteEdited(input: { user_id: string; note_id: string; turn_id: string }): void {
  recordEdit(input.user_id);
  // Best-effort: history entry may have rotated out.
  import("./ai-notes-history").then(({ markEdited }) => markEdited(input.note_id, input.turn_id)).catch(() => {});
}
