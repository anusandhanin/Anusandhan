/**
 * Polish pass — offline awareness.
 *
 * Reactive `navigator.onLine` wrapper for error surfaces and toasts.
 * SSR-safe: defaults to `true` on the server so no hydration mismatch
 * occurs on first paint.
 */

import { useEffect, useState } from "react";

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(true);

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  return online;
}
