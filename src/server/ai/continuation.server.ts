// Partial-response continuation for text (notes / doubt / raman) outputs.
// If the model's response looks truncated (mid-code-fence, mid-LaTeX, mid-sentence),
// re-ask through the same resilient chain for the missing tail, then merge.

import type { RunContext } from "./resilience.server";
import { runResilient } from "./resilience.server";
import { looksTruncated, mergeContinuation } from "./merge.server";
import { recordContinuation, recordRecovery, transition } from "./recovery.server";
import { safeLog } from "./errors.server";
import type { AIProvider } from "./provider.server";

const MAX_CONTINUATIONS = 2;

export async function continueIfTruncated(
  ctx: RunContext,
  system: string,
  originalPrompt: string,
  firstText: string,
): Promise<string> {
  let acc = firstText;
  for (let i = 0; i < MAX_CONTINUATIONS; i++) {
    if (!looksTruncated(acc)) return acc;
    transition(ctx.traceId, "continuing", `attempt=${i + 1}`);
    recordContinuation();
    const tail = acc.slice(-800);
    const contPrompt =
      `The following response was cut off. Continue seamlessly from EXACTLY where it stops. ` +
      `Do NOT restart, do NOT repeat text, do NOT add preamble. ` +
      `Preserve markdown, code fences, LaTeX, and SVG integrity.\n\n` +
      `Original request:\n${originalPrompt}\n\n` +
      `Response so far (last 800 chars):\n---\n${tail}\n---\n\nContinue now:`;
    try {
      const cont = await runResilient(ctx, async (p: AIProvider) =>
        p.generate({ messages: [{ role: "user", content: contPrompt }], system }),
      );
      if (!cont || !cont.trim()) break;
      acc = mergeContinuation(acc, cont);
      recordRecovery();
      safeLog("continuation", { traceId: ctx.traceId, attempt: i + 1, added: cont.length });
    } catch (err) {
      safeLog("continuation", { traceId: ctx.traceId, error: String(err) });
      break;
    }
  }
  return acc;
}
