// Multi-pass targeted regeneration for structured outputs.
// Never regenerates the whole document — only invalid items are re-requested
// through the same resilience chain, then merged back in place.

import type { RunContext } from "./resilience.server";
import { runResilient } from "./resilience.server";
import { replaceAt } from "./merge.server";
import { recordRepair, recordValidationPass, transition } from "./recovery.server";
import type { AIProvider } from "./provider.server";
import { safeLog } from "./errors.server";

type QuizItem = {
  stem?: string; options?: string[]; correctIndex?: number;
  correctIndices?: number[]; answer?: unknown; pairs?: Array<{ left: string; right: string }>;
  explanation?: string; difficulty?: string; topic?: string; type?: string;
};

type FlashCard = { front?: string; back?: string };

const MAX_REPAIR_PASSES = 2;

function validQuestion(q: QuizItem): boolean {
  if (!q || typeof q !== "object") return false;
  if (!q.stem || typeof q.stem !== "string" || q.stem.trim().length < 6) return false;
  if (!q.explanation || typeof q.explanation !== "string" || q.explanation.trim().length < 4) return false;
  const type = (q.type ?? "mcq_single").toLowerCase();
  if (type.includes("mcq") || type === "mcq_single" || type === "mcq_multi") {
    if (!Array.isArray(q.options) || q.options.length < 2) return false;
    if (q.options.some((o) => typeof o !== "string" || !o.trim())) return false;
    if (type === "mcq_multi") {
      if (!Array.isArray(q.correctIndices) || q.correctIndices.length === 0) return false;
    } else if (typeof q.correctIndex !== "number" || q.correctIndex < 0 || q.correctIndex >= q.options.length) {
      return false;
    }
  }
  if (type === "match" && (!Array.isArray(q.pairs) || q.pairs.length < 2)) return false;
  return true;
}

function validCard(c: FlashCard) {
  return !!c && typeof c.front === "string" && c.front.trim().length > 0
    && typeof c.back === "string" && c.back.trim().length > 0;
}

/** Repair invalid questions in a quiz/mock payload. Returns updated payload. */
export async function repairQuestions(
  ctx: RunContext,
  payload: { title?: string; questions?: QuizItem[] } & Record<string, unknown>,
  opts: { system: string; schema: Record<string, unknown>; contextPrompt: string },
): Promise<typeof payload> {
  if (!payload?.questions || !Array.isArray(payload.questions)) return payload;
  let current = payload;

  for (let pass = 0; pass < MAX_REPAIR_PASSES; pass++) {
    recordValidationPass();
    const invalid: number[] = [];
    current.questions!.forEach((q, i) => { if (!validQuestion(q)) invalid.push(i); });
    if (invalid.length === 0) return current;

    transition(ctx.traceId, "repairing", `pass=${pass + 1} invalid=${invalid.length}`);
    const started = Date.now();
    const repairPrompt =
      `${opts.contextPrompt}\n\n` +
      `Regenerate ONLY the following ${invalid.length} question slots. ` +
      `Return JSON of the exact same shape { "title": string, "questions": Array } ` +
      `containing exactly ${invalid.length} valid, exam-quality questions in order. ` +
      `Do NOT include unrelated content. Do NOT repeat existing valid questions.\n\n` +
      `Existing valid questions to avoid duplicating (stems only):\n` +
      current.questions!
        .filter((_, i) => !invalid.includes(i))
        .map((q, i) => `${i + 1}. ${(q.stem ?? "").slice(0, 160)}`)
        .join("\n");

    let ok = false;
    try {
      const patch = await runResilient(ctx, async (p: AIProvider) =>
        (await p.json<{ questions?: QuizItem[] }>({
          messages: [{ role: "user", content: repairPrompt }],
          system: opts.system,
          schema: opts.schema,
        })) ?? {},
      );
      const patches = (patch.questions ?? []).slice(0, invalid.length);
      const merged = replaceAt(current.questions!, patches.map((value, i) => ({ index: invalid[i], value })));
      current = { ...current, questions: merged };
      const stillBad = merged.reduce((n, q) => n + (validQuestion(q) ? 0 : 1), 0);
      ok = stillBad < invalid.length;
      recordRepair(invalid.length - stillBad, Date.now() - started, ok);
      safeLog("repair", { traceId: ctx.traceId, pass: pass + 1, before: invalid.length, after: stillBad });
      if (stillBad === 0) return current;
    } catch (err) {
      recordRepair(0, Date.now() - started, false);
      safeLog("repair", { traceId: ctx.traceId, pass: pass + 1, error: String(err) });
      break;
    }
  }
  return current;
}

export async function repairFlashcards(
  ctx: RunContext,
  payload: { title?: string; cards?: FlashCard[] } & Record<string, unknown>,
  opts: { system: string; schema: Record<string, unknown>; contextPrompt: string },
): Promise<typeof payload> {
  if (!payload?.cards || !Array.isArray(payload.cards)) return payload;
  let current = payload;

  for (let pass = 0; pass < MAX_REPAIR_PASSES; pass++) {
    recordValidationPass();
    const invalid: number[] = [];
    current.cards!.forEach((c, i) => { if (!validCard(c)) invalid.push(i); });
    if (invalid.length === 0) return current;

    transition(ctx.traceId, "repairing", `flashcards pass=${pass + 1} invalid=${invalid.length}`);
    const started = Date.now();
    const prompt = `${opts.contextPrompt}\n\nRegenerate exactly ${invalid.length} flashcards as JSON { "cards": [...] }. Do not duplicate existing ones.`;
    let ok = false;
    try {
      const patch = await runResilient(ctx, async (p: AIProvider) =>
        (await p.json<{ cards?: FlashCard[] }>({
          messages: [{ role: "user", content: prompt }],
          system: opts.system,
          schema: opts.schema,
        })) ?? {},
      );
      const patches = (patch.cards ?? []).slice(0, invalid.length);
      const merged = replaceAt(current.cards!, patches.map((value, i) => ({ index: invalid[i], value })));
      current = { ...current, cards: merged };
      const stillBad = merged.reduce((n, c) => n + (validCard(c) ? 0 : 1), 0);
      ok = stillBad < invalid.length;
      recordRepair(invalid.length - stillBad, Date.now() - started, ok);
      if (stillBad === 0) return current;
    } catch (err) {
      recordRepair(0, Date.now() - started, false);
      safeLog("repair", { traceId: ctx.traceId, error: String(err) });
      break;
    }
  }
  return current;
}

/** Rough quality score in [0,1] for observability. */
export function scoreQuiz(payload: { questions?: QuizItem[] }): number {
  const qs = payload?.questions ?? [];
  if (!qs.length) return 0;
  const good = qs.filter(validQuestion).length;
  return Number((good / qs.length).toFixed(3));
}

export function scoreFlashcards(payload: { cards?: FlashCard[] }): number {
  const cs = payload?.cards ?? [];
  if (!cs.length) return 0;
  return Number((cs.filter(validCard).length / cs.length).toFixed(3));
}
