/**
 * AI Notes — pseudo-streaming shim.
 *
 * The current AI Orchestrator returns full responses. This shim slices the
 * final string into token-sized chunks so the editor can render
 * progressively and respect a cancel signal, without holding another
 * SSE implementation. Slice 4.3 can swap in a real SSE stream behind the
 * same signature.
 */

export type StreamHandlers = {
  onChunk?: (delta: string, accumulated: string) => void;
  onDone?: (final: string) => void;
  onError?: (err: Error) => void;
  onCancel?: () => void;
};

export type StreamHandle = {
  cancel: () => void;
  done: Promise<string>;
};

export type StreamOptions = {
  chunkSize?: number;   // chars per tick
  intervalMs?: number;
};

export function streamAINoteResult(
  produce: () => Promise<string>,
  handlers: StreamHandlers,
  opts: StreamOptions = {},
): StreamHandle {
  const chunkSize = Math.max(4, opts.chunkSize ?? 24);
  const intervalMs = Math.max(0, opts.intervalMs ?? 25);
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const done = (async () => {
    let final = "";
    try {
      final = await produce();
    } catch (err) {
      handlers.onError?.(err as Error);
      throw err;
    }
    if (cancelled) { handlers.onCancel?.(); return final; }

    let acc = "";
    await new Promise<void>((resolve) => {
      const tick = () => {
        if (cancelled) { handlers.onCancel?.(); resolve(); return; }
        const next = final.slice(acc.length, acc.length + chunkSize);
        if (!next) { handlers.onDone?.(acc); resolve(); return; }
        acc += next;
        handlers.onChunk?.(next, acc);
        timer = setTimeout(tick, intervalMs);
      };
      tick();
    });
    return final;
  })();

  return {
    cancel: () => {
      cancelled = true;
      if (timer) { clearTimeout(timer); timer = null; }
    },
    done,
  };
}
