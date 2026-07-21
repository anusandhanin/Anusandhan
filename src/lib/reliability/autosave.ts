/**
 * Autosave — debounced, offline-aware, conflict-safe hook.
 *
 * Wraps any async save function with:
 *   - Debounced write on value change (default 800 ms).
 *   - Status transitions: idle → dirty → saving → saved / error / offline-queued / conflict.
 *   - Automatic retry when connectivity returns.
 *   - Manual `retry()` and `flush()` escape hatches.
 *
 * Callers own the serialization of `value`. Pass a stable `serialize`
 * (default `JSON.stringify`) so we can skip no-op saves. The save
 * function may throw an `Error` whose message contains "conflict" to
 * surface the conflict state (opt-in — never guessed).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useOnlineStatus } from "@/hooks/use-online-status";
import type { SaveMeta, SaveStatus } from "./types";

export interface UseAutosaveOptions<T> {
  /** The value to persist. */
  value: T;
  /** Async save handler. Throw to signal an error. */
  save: (value: T) => Promise<void>;
  /** Debounce in ms. Default 800. */
  debounceMs?: number;
  /** Enable autosave. Default true. */
  enabled?: boolean;
  /** Custom serializer for change detection. */
  serialize?: (value: T) => string;
}

export interface UseAutosaveReturn {
  status: SaveStatus;
  meta: SaveMeta;
  /** Force save immediately, cancelling debounce. */
  flush: () => Promise<void>;
  /** Retry the last failed save. */
  retry: () => Promise<void>;
}

export function useAutosave<T>({
  value,
  save,
  debounceMs = 800,
  enabled = true,
  serialize = (v: T) => JSON.stringify(v),
}: UseAutosaveOptions<T>): UseAutosaveReturn {
  const online = useOnlineStatus();
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [meta, setMeta] = useState<SaveMeta>({});

  const lastSerializedRef = useRef<string>(serialize(value));
  const pendingRef = useRef<T>(value);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef(false);

  const doSave = useCallback(async () => {
    if (inFlightRef.current) return;
    if (!online) {
      setStatus("offline-queued");
      return;
    }
    inFlightRef.current = true;
    setStatus("saving");
    try {
      await save(pendingRef.current);
      lastSerializedRef.current = serialize(pendingRef.current);
      setStatus("saved");
      setMeta((m) => ({
        ...m,
        lastSavedAt: Date.now(),
        lastAttemptAt: Date.now(),
        attempts: 0,
        errorMessage: undefined,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      const isConflict = /conflict/i.test(message);
      setStatus(isConflict ? "conflict" : "error");
      setMeta((m) => ({
        ...m,
        lastAttemptAt: Date.now(),
        attempts: (m.attempts ?? 0) + 1,
        errorMessage: message,
      }));
    } finally {
      inFlightRef.current = false;
    }
  }, [online, save, serialize]);

  // Debounced trigger on value change.
  useEffect(() => {
    if (!enabled) return;
    const next = serialize(value);
    pendingRef.current = value;
    if (next === lastSerializedRef.current) return;
    setStatus((s) => (s === "saving" ? s : "dirty"));
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void doSave();
    }, debounceMs);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [value, enabled, debounceMs, serialize, doSave]);

  // Retry once connectivity returns.
  useEffect(() => {
    if (online && (status === "offline-queued" || status === "error")) {
      void doSave();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  const flush = useCallback(async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    await doSave();
  }, [doSave]);

  const retry = useCallback(async () => {
    await doSave();
  }, [doSave]);

  return { status, meta, flush, retry };
}
