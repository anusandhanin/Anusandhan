import { DEFAULT_IDEMPOTENCY_WINDOW_MS } from "./constants";

type Entry = { execution_id: string; expires_at: number };

const store = new Map<string, Entry>();

export function fingerprint(input: unknown): string {
  const s = JSON.stringify(input ?? null);
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return `fp_${(h >>> 0).toString(36)}`;
}

export function checkIdempotency(
  key: string,
  window_ms: number = DEFAULT_IDEMPOTENCY_WINDOW_MS,
): { duplicate: boolean; execution_id?: string } {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expires_at > now) {
    return { duplicate: true, execution_id: hit.execution_id };
  }
  return { duplicate: false };
}

export function recordIdempotency(
  key: string,
  execution_id: string,
  window_ms: number = DEFAULT_IDEMPOTENCY_WINDOW_MS,
) {
  store.set(key, { execution_id, expires_at: Date.now() + window_ms });
}

export function clearExpired(now = Date.now()) {
  for (const [k, v] of store) if (v.expires_at <= now) store.delete(k);
}
