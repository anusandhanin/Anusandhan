/**
 * Event bus — subscribers get notified when telemetry changes so the
 * dashboard panel can re-render without polling.
 */
type Listener = () => void;

const listeners = new Set<Listener>();
let scheduled = false;

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Coalesce notifications to at most once per animation frame. */
export function notify(): void {
  if (scheduled) return;
  scheduled = true;
  const raf =
    typeof requestAnimationFrame !== "undefined"
      ? requestAnimationFrame
      : (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 16);
  raf(() => {
    scheduled = false;
    listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        /* isolate */
      }
    });
  });
}
