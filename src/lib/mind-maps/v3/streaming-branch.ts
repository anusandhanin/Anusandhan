/**
 * Mind Maps V3 — progressive branch streaming.
 *
 * Wraps the existing branch-generator idea with an async iterator that
 * yields sections in the order students expect to see knowledge grow:
 *
 *   main → children → examples → PYQs → revision tips
 *
 * Consumers can await each section and update the UI incrementally
 * (spinner → node → children …). This module is transport-agnostic —
 * the actual AI call happens in the caller-provided `fetchSection`.
 */
import type { CopilotIntent } from "./types";

export type StreamPhase = "thinking" | "main" | "children" | "examples" | "pyqs" | "revision" | "done";

export interface StreamChunk {
  phase: StreamPhase;
  label: string;
  /** Titles to graft under the current node for this phase. Empty when
   *  the phase produced nothing (e.g. "no PYQs available"). */
  titles: string[];
}

export interface StreamRequest {
  intent: CopilotIntent;
  parentTitle: string;
  ancestors: string[];
}

/** Section order — visible to the UI so it can render placeholders. */
export const STREAM_ORDER: StreamPhase[] = [
  "thinking",
  "main",
  "children",
  "examples",
  "pyqs",
  "revision",
  "done",
];

/** Human labels for each phase. */
export const PHASE_LABELS: Record<StreamPhase, string> = {
  thinking: "Thinking…",
  main: "Adding main node",
  children: "Expanding children",
  examples: "Attaching examples",
  pyqs: "Linking PYQs",
  revision: "Adding revision tips",
  done: "Complete",
};

/**
 * Yield each phase in order. `fetchSection` is called once per phase and
 * may return either an array of titles (success) or `null` (skipped).
 * A cancellation token stops the stream cleanly between phases.
 */
export async function* streamBranch(
  req: StreamRequest,
  fetchSection: (phase: StreamPhase, req: StreamRequest) => Promise<string[] | null>,
  signal?: AbortSignal,
): AsyncGenerator<StreamChunk> {
  for (const phase of STREAM_ORDER) {
    if (signal?.aborted) return;
    if (phase === "thinking" || phase === "done") {
      yield { phase, label: PHASE_LABELS[phase], titles: [] };
      continue;
    }
    const titles = (await fetchSection(phase, req)) ?? [];
    if (signal?.aborted) return;
    yield { phase, label: PHASE_LABELS[phase], titles };
  }
}

/** Combine a phase's titles into a normalised, deduped list. */
export function normaliseTitles(titles: string[], seen: Set<string>): string[] {
  const out: string[] = [];
  for (const raw of titles) {
    const t = raw.trim();
    if (!t) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}
