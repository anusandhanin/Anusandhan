import type { NodeKind, NodeState } from "./types";

export const STATE_COLOR: Record<NodeState, { fill: string; stroke: string; dot: string; label: string }> = {
  mastered: { fill: "rgb(16 185 129 / 0.10)", stroke: "rgb(16 185 129 / 0.55)", dot: "bg-emerald-500", label: "Mastered" },
  learning: { fill: "rgb(234 179 8 / 0.10)", stroke: "rgb(234 179 8 / 0.55)", dot: "bg-amber-500", label: "Learning" },
  weak: { fill: "rgb(239 68 68 / 0.10)", stroke: "rgb(239 68 68 / 0.55)", dot: "bg-red-500", label: "Weak" },
  not_started: { fill: "rgb(148 163 184 / 0.10)", stroke: "rgb(148 163 184 / 0.45)", dot: "bg-slate-400", label: "Not started" },
};

export const KIND_LABEL: Record<NodeKind, string> = {
  subject: "Subject",
  chapter: "Chapter",
  topic: "Topic",
  concept: "Concept",
  subconcept: "Subconcept",
  learning_object: "Learning object",
};

export function nodeRadius(kind: NodeKind): number {
  switch (kind) {
    case "subject": return 22;
    case "chapter": return 18;
    case "topic": return 15;
    case "concept": return 12;
    case "subconcept": return 9;
    case "learning_object": return 7;
  }
}
