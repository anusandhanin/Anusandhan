export type DiffKind =
  | "added"
  | "removed"
  | "modified"
  | "renamed"
  | "unchanged";

export interface DiffEntry {
  path: string;
  kind: DiffKind;
  before?: unknown;
  after?: unknown;
  similarity?: number;
}

function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const la = a.length;
  const lb = b.length;
  if (!la || !lb) return 0;
  const dp: number[] = new Array(lb + 1).fill(0);
  let prev = 0;
  for (let i = 1; i <= la; i++) {
    prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= lb; j++) {
      const temp = dp[j];
      dp[j] =
        a[i - 1] === b[j - 1]
          ? prev
          : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = temp;
    }
  }
  return 1 - dp[lb] / Math.max(la, lb);
}

export class DiffEngine {
  static objectDiff(
    before: Record<string, unknown> | undefined,
    after: Record<string, unknown> | undefined,
    prefix = "",
  ): DiffEntry[] {
    const entries: DiffEntry[] = [];
    const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
    for (const key of keys) {
      const path = prefix ? `${prefix}.${key}` : key;
      const b = before?.[key];
      const a = after?.[key];
      if (b === undefined && a !== undefined) {
        entries.push({ path, kind: "added", after: a });
      } else if (b !== undefined && a === undefined) {
        entries.push({ path, kind: "removed", before: b });
      } else if (JSON.stringify(b) !== JSON.stringify(a)) {
        if (typeof b === "string" && typeof a === "string") {
          const sim = similarity(b, a);
          entries.push({
            path,
            kind: sim > 0.6 ? "renamed" : "modified",
            before: b,
            after: a,
            similarity: sim,
          });
        } else if (
          b && a && typeof b === "object" && typeof a === "object" &&
          !Array.isArray(b) && !Array.isArray(a)
        ) {
          entries.push(
            ...this.objectDiff(
              b as Record<string, unknown>,
              a as Record<string, unknown>,
              path,
            ),
          );
        } else {
          entries.push({ path, kind: "modified", before: b, after: a });
        }
      }
    }
    return entries;
  }

  static arrayDiff<T extends { id: string; name?: string }>(
    before: T[],
    after: T[],
  ): DiffEntry[] {
    const entries: DiffEntry[] = [];
    const beforeById = new Map(before.map((x) => [x.id, x]));
    const afterById = new Map(after.map((x) => [x.id, x]));
    for (const [id, b] of beforeById) {
      const a = afterById.get(id);
      if (!a) {
        // Try rename detection on name similarity
        const candidate = after.find(
          (x) =>
            !beforeById.has(x.id) &&
            b.name &&
            x.name &&
            similarity(b.name, x.name) > 0.7,
        );
        if (candidate) {
          entries.push({
            path: id,
            kind: "renamed",
            before: b,
            after: candidate,
            similarity: similarity(b.name!, candidate.name!),
          });
        } else {
          entries.push({ path: id, kind: "removed", before: b });
        }
      } else if (JSON.stringify(a) !== JSON.stringify(b)) {
        entries.push({ path: id, kind: "modified", before: b, after: a });
      }
    }
    for (const [id, a] of afterById) {
      if (!beforeById.has(id) && !entries.find((e) => (e.after as T | undefined)?.id === id)) {
        entries.push({ path: id, kind: "added", after: a });
      }
    }
    return entries;
  }

  static similarity = similarity;
}
