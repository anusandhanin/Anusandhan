/**
 * Note Search — version diffing.
 *
 * Line-oriented longest-common-subsequence diff, plus a "moved" pass that
 * detects lines that shifted position without content changes. Pure data
 * — the UI renders `DiffChunk[]`.
 */

import type { NoteVersion } from "./version-storage";

export type DiffOp = "added" | "removed" | "modified" | "moved" | "equal";

export type DiffChunk = {
  op: DiffOp;
  from_line?: number;
  to_line?: number;
  text: string;
  origin?: "user" | "ai";
};

function lines(s: string): string[] {
  return (s ?? "").split(/\r?\n/);
}

function lcsMatrix(a: string[], b: string[]): number[][] {
  const m = a.length, n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  return dp;
}

export function diffVersions(from: NoteVersion, to: NoteVersion): DiffChunk[] {
  const a = lines(from.body);
  const b = lines(to.body);
  const dp = lcsMatrix(a, b);
  const chunks: DiffChunk[] = [];
  const originTag: "user" | "ai" = to.editor === "ai" ? "ai" : "user";

  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      chunks.push({ op: "equal", from_line: i + 1, to_line: j + 1, text: a[i] });
      i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      chunks.push({ op: "removed", from_line: i + 1, text: a[i], origin: originTag });
      i++;
    } else {
      chunks.push({ op: "added", to_line: j + 1, text: b[j], origin: originTag });
      j++;
    }
  }
  while (i < a.length) chunks.push({ op: "removed", from_line: i + 1, text: a[i++], origin: originTag });
  while (j < b.length) chunks.push({ op: "added", to_line: j + 1, text: b[j++], origin: originTag });

  // Pair adjacent add/remove pairs into "modified" and detect "moved".
  const collapsed: DiffChunk[] = [];
  for (let k = 0; k < chunks.length; k++) {
    const cur = chunks[k];
    const next = chunks[k + 1];
    if (cur.op === "removed" && next?.op === "added") {
      collapsed.push({
        op: "modified",
        from_line: cur.from_line,
        to_line: next.to_line,
        text: next.text,
        origin: originTag,
      });
      k++;
      continue;
    }
    collapsed.push(cur);
  }

  const removedIdx = new Map<string, number[]>();
  collapsed.forEach((c, idx) => {
    if (c.op === "removed") {
      const arr = removedIdx.get(c.text) ?? [];
      arr.push(idx);
      removedIdx.set(c.text, arr);
    }
  });
  collapsed.forEach((c) => {
    if (c.op === "added") {
      const hits = removedIdx.get(c.text);
      if (hits && hits.length) {
        const idx = hits.shift()!;
        collapsed[idx] = { ...collapsed[idx], op: "moved" };
        c.op = "moved";
      }
    }
  });

  return collapsed;
}

export type DiffSummary = {
  added: number;
  removed: number;
  modified: number;
  moved: number;
  ai_lines: number;
  user_lines: number;
};

export function summarizeDiff(chunks: DiffChunk[]): DiffSummary {
  const s: DiffSummary = { added: 0, removed: 0, modified: 0, moved: 0, ai_lines: 0, user_lines: 0 };
  for (const c of chunks) {
    if (c.op === "added") s.added++;
    else if (c.op === "removed") s.removed++;
    else if (c.op === "modified") s.modified++;
    else if (c.op === "moved") s.moved++;
    if (c.op !== "equal") {
      if (c.origin === "ai") s.ai_lines++;
      else if (c.origin === "user") s.user_lines++;
    }
  }
  return s;
}
