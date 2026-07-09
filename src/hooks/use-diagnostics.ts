/**
 * useDiagnostics (P9).
 *
 * React hook wrapping the P8 diagnostics module: subscribes to the shared
 * event bus so the snapshot refreshes whenever activity occurs, and
 * exposes `runProbe()` for a synthetic end-to-end health check.
 *
 * Additive; safe to mount anywhere (debug panels, admin routes, tests).
 * No producer or store is modified.
 */
import { useCallback, useEffect, useState } from "react";
import { eventBus } from "@/lib/workflow";
import {
  getDiagnosticsSnapshot,
  runDiagnosticsProbe,
  type DiagnosticsProbeResult,
  type DiagnosticsSnapshot,
} from "@/lib/diagnostics";

export interface UseDiagnosticsOptions {
  /** Debounce window for bus-driven refreshes, in ms. Default 500. */
  refreshMs?: number;
  /** When true, subscribe to the shared bus for live refreshes. Default true. */
  live?: boolean;
}

export interface UseDiagnosticsValue {
  snapshot: DiagnosticsSnapshot;
  refresh: () => void;
  runProbe: (opts?: Parameters<typeof runDiagnosticsProbe>[0]) => Promise<DiagnosticsProbeResult>;
  lastProbe: DiagnosticsProbeResult | null;
  probing: boolean;
}

export function useDiagnostics(options: UseDiagnosticsOptions = {}): UseDiagnosticsValue {
  const { refreshMs = 500, live = true } = options;
  const [snapshot, setSnapshot] = useState<DiagnosticsSnapshot>(() => getDiagnosticsSnapshot());
  const [lastProbe, setLastProbe] = useState<DiagnosticsProbeResult | null>(null);
  const [probing, setProbing] = useState(false);

  const refresh = useCallback(() => {
    setSnapshot(getDiagnosticsSnapshot());
  }, []);

  useEffect(() => {
    if (!live) return;
    let pending = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = eventBus.subscribe("diagnostics:refresh", () => {
      if (pending) return;
      pending = true;
      timer = setTimeout(() => {
        pending = false;
        setSnapshot(getDiagnosticsSnapshot());
      }, refreshMs);
    });
    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, [live, refreshMs]);

  const runProbe = useCallback(
    async (opts?: Parameters<typeof runDiagnosticsProbe>[0]) => {
      setProbing(true);
      try {
        const result = await runDiagnosticsProbe(opts);
        setLastProbe(result);
        setSnapshot(getDiagnosticsSnapshot());
        return result;
      } finally {
        setProbing(false);
      }
    },
    [],
  );

  return { snapshot, refresh, runProbe, lastProbe, probing };
}
