/**
 * useDeepFocusStats — subscribes to the Deep Focus analytics store and
 * re-computes aggregates whenever a new session is recorded (via the
 * `anusandhan:deep-focus` custom event) or on window focus.
 */
import { useCallback, useEffect, useState } from "react";
import { computeStats, listSessions, type DeepFocusStats } from "@/lib/focus-mode/deep-focus-analytics";

export function useDeepFocusStats(): DeepFocusStats {
  const [stats, setStats] = useState<DeepFocusStats>(() => computeStats(listSessions()));

  const refresh = useCallback(() => setStats(computeStats(listSessions())), []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.addEventListener("anusandhan:deep-focus", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("anusandhan:deep-focus", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [refresh]);

  return stats;
}
