// Flips to `true` once the browser is idle after first paint (or after a
// short fallback delay). Used to defer non-critical background queries so
// they don't compete with the initial render on route mount.
//
// Consumers gate a `useQuery({ enabled })` on this flag — the query still
// runs, but only after the page has become interactive, keeping first
// contentful render and Lovable Run Credit usage lower.

import { useEffect, useState } from "react";

const FALLBACK_MS = 800;

type IdleWindow = Window & {
  requestIdleCallback?: (
    cb: (deadline: { didTimeout: boolean; timeRemaining: () => number }) => void,
    opts?: { timeout?: number },
  ) => number;
  cancelIdleCallback?: (handle: number) => void;
};

export function useAppIdle(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) return;
    const w = window as IdleWindow;
    let idleHandle: number | null = null;
    let timerHandle: ReturnType<typeof setTimeout> | null = null;

    if (typeof w.requestIdleCallback === "function") {
      idleHandle = w.requestIdleCallback(() => setReady(true), { timeout: FALLBACK_MS });
    } else {
      timerHandle = setTimeout(() => setReady(true), FALLBACK_MS);
    }

    return () => {
      if (idleHandle !== null && typeof w.cancelIdleCallback === "function") {
        w.cancelIdleCallback(idleHandle);
      }
      if (timerHandle !== null) clearTimeout(timerHandle);
    };
  }, [ready]);

  return ready;
}
