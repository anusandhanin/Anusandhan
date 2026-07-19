/**
 * Exam lens — re-weights and re-annotates nodes for a chosen exam without
 * mutating the underlying document. Composes with `applyDetailLevel`.
 */

import { adaptForExam } from "../../ai/exam-adapter";
import type { InteractiveNode } from "../types";

export interface ExamLensAnnotation {
  nodeId: string;
  emphasis: 0 | 1 | 2 | 3;
  tags: string[];
  note?: string;
}

export function lensFor(nodes: InteractiveNode[], exam?: string): ExamLensAnnotation[] {
  const adaptation = adaptForExam(exam);
  if (!adaptation) {
    return nodes.map((n) => ({ nodeId: n.id, emphasis: 1, tags: [] }));
  }
  return nodes.map((n) => {
    const focus = adaptation.focus.some((f) =>
      [n.label, ...(n.meta?.tags ?? [])].some((t) => t.toLowerCase().includes(f.toLowerCase())),
    );
    const highlight = adaptation.highlight.some((h) =>
      n.label.toLowerCase().includes(h.toLowerCase()),
    );
    return {
      nodeId: n.id,
      emphasis: (highlight ? 3 : focus ? 2 : 1) as 0 | 1 | 2 | 3,
      tags: [...adaptation.highlight, ...(n.meta?.tags ?? [])],
      note: focus ? `Important for ${exam}: ${adaptation.examplesStyle}` : undefined,
    };
  });
}
