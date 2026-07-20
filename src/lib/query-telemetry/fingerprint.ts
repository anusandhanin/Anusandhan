/**
 * Query Telemetry V3 — Best-effort fingerprinting of query keys.
 *
 * We only see the queryKey array — we cannot inspect the actual Supabase
 * request. So this parses conventions used across the codebase:
 *   ["table-name", uid, { filters }]
 *   ["rpc:foo", args]
 *   ["notes", folderId, { limit: 20 }]
 */

export interface Fingerprint {
  kind: "table" | "rpc" | "generic";
  table?: string;
  rpc?: string;
  columns?: string[];
  filters?: Record<string, unknown>;
  order?: string;
  limit?: number;
  raw: unknown[];
}

const TABLE_HINTS: Record<string, string> = {
  "profile-row": "profiles",
  "user-xp": "profiles",
  "user-streak": "profiles",
  "ai-notes": "notes",
  "ai-folders": "note_folders",
  "notes": "notes",
  "referrals": "referrals",
  "community": "communities",
  "raman-uploads": "raman_uploads",
  "raman-memory": "raman_memory",
  "exam-profile": "exam_profiles",
  "exam-prefs": "exam_prefs",
  "notifications": "notifications",
  "mistake": "mistakes",
  "pyq": "pyq_questions",
  "student-intelligence": "student_intelligence_view",
};

export function fingerprintKey(keyArr: unknown[]): Fingerprint {
  if (!Array.isArray(keyArr) || keyArr.length === 0) {
    return { kind: "generic", raw: keyArr };
  }
  const first = keyArr[0];
  if (typeof first === "string" && first.startsWith("rpc:")) {
    return { kind: "rpc", rpc: first.slice(4), raw: keyArr };
  }
  const table = typeof first === "string" ? (TABLE_HINTS[first] ?? first) : undefined;

  const filters: Record<string, unknown> = {};
  let columns: string[] | undefined;
  let order: string | undefined;
  let limit: number | undefined;

  for (const part of keyArr.slice(1)) {
    if (part == null) continue;
    if (typeof part === "string" || typeof part === "number") {
      filters[filters._pk == null ? "_pk" : `arg${Object.keys(filters).length}`] = part;
    } else if (Array.isArray(part) && part.every((p) => typeof p === "string")) {
      columns = part as string[];
    } else if (typeof part === "object") {
      const obj = part as Record<string, unknown>;
      for (const [k, v] of Object.entries(obj)) {
        if (k === "select" && Array.isArray(v)) columns = v.filter((x) => typeof x === "string") as string[];
        else if (k === "order" && typeof v === "string") order = v;
        else if (k === "limit" && typeof v === "number") limit = v;
        else filters[k] = v;
      }
    }
  }

  return {
    kind: table ? "table" : "generic",
    table,
    columns,
    filters: Object.keys(filters).length ? filters : undefined,
    order,
    limit,
    raw: keyArr,
  };
}

export function formatFingerprint(fp: Fingerprint): string {
  if (fp.kind === "rpc") return `RPC ${fp.rpc}`;
  if (fp.kind === "table" && fp.table) {
    const cols = fp.columns ? `(${fp.columns.slice(0, 4).join(", ")}${fp.columns.length > 4 ? ", …" : ""})` : "(*)";
    return `SELECT ${cols} FROM ${fp.table}`;
  }
  return "generic";
}
