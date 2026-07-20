/**
 * Payload analysis — safely estimate transferred size and row counts
 * without breaking on cyclic structures or huge blobs.
 */
import type { PayloadInfo } from "./types";

const MAX_SERIALIZE = 2_000_000; // 2 MB cap for safety

export function measurePayload(data: unknown): PayloadInfo {
  const bytes = estimateBytes(data);
  return {
    bytes,
    kb: +(bytes / 1024).toFixed(2),
    mb: +(bytes / (1024 * 1024)).toFixed(3),
    rows: countRows(data),
  };
}

function estimateBytes(data: unknown): number {
  if (data == null) return 0;
  try {
    const seen = new WeakSet<object>();
    const str = JSON.stringify(data, (_k, v) => {
      if (typeof v === "object" && v !== null) {
        if (seen.has(v as object)) return "[Circular]";
        seen.add(v as object);
      }
      return v;
    });
    if (!str) return 0;
    if (str.length > MAX_SERIALIZE) return MAX_SERIALIZE;
    return str.length;
  } catch {
    return 0;
  }
}

export function countRows(data: unknown): number {
  if (data == null) return 0;
  if (Array.isArray(data)) return data.length;
  if (typeof data === "object") {
    const obj = data as Record<string, unknown>;
    // Common Supabase / paginated shape: { data: [...], count: N }
    if (Array.isArray(obj.data)) return obj.data.length;
    if (Array.isArray(obj.items)) return obj.items.length;
    if (Array.isArray(obj.rows)) return obj.rows.length;
    if (Array.isArray(obj.results)) return obj.results.length;
    if (typeof obj.count === "number") return obj.count;
    // Nested collections — sum first-level arrays.
    let total = 0;
    for (const v of Object.values(obj)) if (Array.isArray(v)) total += v.length;
    if (total > 0) return total;
    return 1;
  }
  return 1;
}
