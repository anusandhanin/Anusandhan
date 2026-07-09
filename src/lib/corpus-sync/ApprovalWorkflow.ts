import type { ApprovalDecision, ChangeEvent } from "./types";

export interface ApprovalRule {
  match: (event: ChangeEvent) => boolean;
  decision: ApprovalDecision;
  reason: string;
}

const DEFAULT_RULES: ApprovalRule[] = [
  {
    match: (e) => e.entityType === "metadata" && e.changeType === "update",
    decision: "auto_approve",
    reason: "metadata update",
  },
  {
    match: (e) => e.changeType === "rename" && (e.confidence ?? 0) > 0.85,
    decision: "auto_approve",
    reason: "high-confidence rename",
  },
  {
    match: (e) =>
      e.entityType === "formula" ||
      (e.entityType === "syllabus" && e.changeType !== "insert"),
    decision: "human_review",
    reason: "formula or syllabus modification",
  },
  {
    match: (e) => e.entityType === "question" && e.changeType === "delete",
    decision: "human_review",
    reason: "question deletion",
  },
  {
    match: (e) => e.changeType === "delete" && e.entityType === "syllabus",
    decision: "admin_approval",
    reason: "syllabus deletion is a breaking change",
  },
];

export class ApprovalWorkflow {
  constructor(private rules: ApprovalRule[] = DEFAULT_RULES) {}

  decide(event: ChangeEvent): { decision: ApprovalDecision; reason: string } {
    for (const rule of this.rules) {
      if (rule.match(event)) return { decision: rule.decision, reason: rule.reason };
    }
    return { decision: "auto_approve", reason: "no matching rule → default auto" };
  }

  addRule(rule: ApprovalRule) {
    this.rules.unshift(rule);
  }
}
