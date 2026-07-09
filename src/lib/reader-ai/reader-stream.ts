/**
 * Reader AI Streaming shim.
 *
 * The existing orchestrator endpoint (`/api/ai/generate`) returns complete
 * responses, not SSE. This shim wraps a non-streaming call in an async
 * iterator that emits progressive text chunks so the UI can render "as it
 * types". Cancellation is supported via AbortController; retry / resume
 * are implemented at the caller (`runReaderAI`).
 */

export type StreamChunk = { text: string; done: boolean };

export type StreamOptions = {
  signal?: AbortSignal;
  onStart?: () => void;
  onChunk?: (chunk: StreamChunk) => void;
  onEnd?: () => void;
  chunkSize?: number;
  chunkDelayMs?: number;
};

export async function streamText(
  produce: () => Promise<string>,
  opts: StreamOptions = {},
): Promise<string> {
  const chunkSize = opts.chunkSize ?? 24;
  const delay = opts.chunkDelayMs ?? 12;
  opts.onStart?.();

  const full = await produce();
  if (opts.signal?.aborted) throw new DOMException("Aborted", "AbortError");

  let cursor = 0;
  while (cursor < full.length) {
    if (opts.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const next = Math.min(full.length, cursor + chunkSize);
    const slice = full.slice(cursor, next);
    cursor = next;
    opts.onChunk?.({ text: slice, done: cursor >= full.length });
    if (cursor < full.length && delay > 0) {
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(resolve, delay);
        opts.signal?.addEventListener("abort", () => {
          clearTimeout(t);
          reject(new DOMException("Aborted", "AbortError"));
        }, { once: true });
      });
    }
  }
  opts.onEnd?.();
  return full;
}
