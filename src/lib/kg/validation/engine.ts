import type { KGEntity } from "../types";
import type { KnowledgeGraph } from "../graph/knowledge-graph";
import { nowIso, stableId } from "../util";
import { defaultRulePacks, graphRules } from "./rules";
import type {
  QualityScores, RulePack, ValidationContext, ValidationIssue,
  ValidationLevel, ValidationReport, ValidationRule, ValidationStatus,
} from "./types";

export type ValidationListener = (event:
  | { type: "ValidationStarted"; runId: string; level: ValidationLevel; target: string }
  | { type: "ValidationPassed"; report: ValidationReport }
  | { type: "ValidationWarning"; report: ValidationReport }
  | { type: "ValidationFailed"; report: ValidationReport }
  | { type: "KnowledgeApproved"; entityId: string; actor: string }
  | { type: "KnowledgeRejected"; entityId: string; actor: string; reason?: string }
  | { type: "KnowledgePublished"; entityId: string }
) => void;

export interface ValidationEngineOptions {
  packs?: RulePack[];
  graph: KnowledgeGraph;
}

export class ValidationEngine {
  private packs: RulePack[];
  private graph: KnowledgeGraph;
  private statuses = new Map<string, ValidationStatus>();
  private approvals = new Map<string, { actor: string; at: string }>();
  private listeners = new Set<ValidationListener>();
  private reports = new Map<string, ValidationReport>();

  constructor(opts: ValidationEngineOptions) {
    this.graph = opts.graph;
    this.packs = opts.packs ?? [defaultRulePacks.general];
  }

  on(l: ValidationListener) { this.listeners.add(l); return () => this.listeners.delete(l); }
  private emit(...args: Parameters<ValidationListener>) { for (const l of this.listeners) l(...args); }

  registerPack(pack: RulePack) { this.packs.push(pack); }
  status(entityId: string): ValidationStatus { return this.statuses.get(entityId) ?? "NEW"; }
  report(runId: string) { return this.reports.get(runId); }

  async validateEntity(entity: KGEntity, packIds?: string[]): Promise<ValidationReport> {
    return this.run([entity], "Object", entity.id, packIds);
  }

  async validateAll(packIds?: string[]): Promise<ValidationReport> {
    return this.run(this.graph.allEntities(), "Graph", "graph", packIds);
  }

  async validateByFilter(pred: (e: KGEntity) => boolean, level: ValidationLevel, target: string, packIds?: string[]) {
    return this.run(this.graph.allEntities().filter(pred), level, target, packIds);
  }

  private collectRules(packIds?: string[]): ValidationRule[] {
    const packs = packIds ? this.packs.filter((p) => packIds.includes(p.id)) : this.packs;
    const rules = packs.flatMap((p) => p.rules);
    return [...rules, ...graphRules(this.graph)];
  }

  private async run(entities: KGEntity[], level: ValidationLevel, target: string, packIds?: string[]): Promise<ValidationReport> {
    const runId = stableId("validation-run", target, nowIso(), String(Math.random()));
    const startedAt = nowIso();
    this.emit({ type: "ValidationStarted", runId, level, target });

    const rules = this.collectRules(packIds);
    const ctx: ValidationContext = { runId, level, now: startedAt };
    const issues: ValidationIssue[] = [];
    let passed = 0;
    let failed = 0;

    for (const entity of entities) {
      this.statuses.set(entity.id, "VALIDATING");
      for (const rule of rules) {
        if (rule.appliesTo && !rule.appliesTo.includes(entity.type)) continue;
        if (rule.when && !rule.when(entity)) continue;
        try {
          const result = await rule.validate(entity, ctx);
          if (result.length === 0) passed++;
          else { failed++; issues.push(...result); }
        } catch (err) {
          failed++;
          issues.push({
            id: stableId("issue", rule.id, entity.id, "exception"),
            entityId: entity.id,
            category: rule.category,
            ruleId: rule.id,
            severity: "error",
            message: `rule threw: ${(err as Error).message}`,
          });
        }
      }
    }

    const duplicates = detectDuplicates(entities).map((d) => ({
      canonicalId: d.canonical.id,
      duplicateIds: d.duplicates.map((x) => x.id),
    }));
    for (const d of duplicates) {
      issues.push({
        id: stableId("issue", "duplicate.cluster", d.canonicalId),
        entityId: d.canonicalId,
        category: "duplicate",
        ruleId: "duplicate.cluster",
        severity: "warn",
        message: `${d.duplicateIds.length} duplicate(s) detected`,
        suggestion: "merge duplicates into canonical entity",
        details: { duplicateIds: d.duplicateIds },
      });
    }

    const conflicts = detectConflicts(entities);
    for (const c of conflicts) {
      issues.push({
        id: stableId("issue", "conflict.formula", ...c.entityIds),
        category: "conflict",
        ruleId: "conflict.formula",
        severity: "warn",
        message: c.reason,
        details: { entityIds: c.entityIds },
      });
    }

    const warnings = issues.filter((i) => i.severity === "warn").length;
    const errors = issues.filter((i) => i.severity === "error").length;
    const status: ValidationStatus = errors > 0 ? "FAILED" : warnings > 0 ? "WARNING" : "PASSED";
    const scores = computeScores(entities, issues);
    const finishedAt = nowIso();

    for (const e of entities) {
      const eIssues = issues.filter((i) => i.entityId === e.id);
      const eErr = eIssues.some((i) => i.severity === "error");
      const eWarn = eIssues.some((i) => i.severity === "warn");
      this.statuses.set(e.id, eErr ? "FAILED" : eWarn ? "REQUIRES_REVIEW" : "PASSED");
    }

    const report: ValidationReport = {
      id: stableId("validation-report", runId),
      runId,
      level,
      target,
      status,
      startedAt,
      finishedAt,
      durationMs: new Date(finishedAt).getTime() - new Date(startedAt).getTime(),
      entitiesChecked: entities.length,
      passedChecks: passed,
      failedChecks: failed,
      warnings,
      issues,
      scores,
      recommendations: recommend(entities, issues),
      duplicates,
      conflicts,
    };
    this.reports.set(runId, report);
    this.emit({
      type: status === "FAILED" ? "ValidationFailed" : status === "WARNING" ? "ValidationWarning" : "ValidationPassed",
      report,
    });
    return report;
  }

  approve(entityId: string, actor: string) {
    this.statuses.set(entityId, "APPROVED");
    this.approvals.set(entityId, { actor, at: nowIso() });
    this.emit({ type: "KnowledgeApproved", entityId, actor });
  }

  reject(entityId: string, actor: string, reason?: string) {
    this.statuses.set(entityId, "REJECTED");
    this.emit({ type: "KnowledgeRejected", entityId, actor, reason });
  }

  publish(entityId: string) {
    this.statuses.set(entityId, "PUBLISHED");
    this.emit({ type: "KnowledgePublished", entityId });
  }
}

function detectDuplicates(entities: KGEntity[]): { canonical: KGEntity; duplicates: KGEntity[] }[] {
  const byKey = new Map<string, KGEntity[]>();
  for (const e of entities) {
    const key = `${e.type}::${e.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}`;
    (byKey.get(key) ?? byKey.set(key, []).get(key)!).push(e);
  }
  const out: { canonical: KGEntity; duplicates: KGEntity[] }[] = [];
  for (const group of byKey.values()) {
    if (group.length < 2) continue;
    const sorted = [...group].sort(
      (a, b) => b.qualityScore + b.confidenceScore - (a.qualityScore + a.confidenceScore),
    );
    out.push({ canonical: sorted[0], duplicates: sorted.slice(1) });
  }
  return out;
}

function detectConflicts(entities: KGEntity[]): { entityIds: string[]; reason: string }[] {
  const conflicts: { entityIds: string[]; reason: string }[] = [];
  const byTitle = new Map<string, KGEntity[]>();
  for (const e of entities) {
    if (e.type !== "Formula" && e.type !== "Definition") continue;
    const key = `${e.type}|${(e.metadata?.topic ?? e.metadata?.subject ?? "").toLowerCase()}|${e.title.toLowerCase()}`;
    (byTitle.get(key) ?? byTitle.set(key, []).get(key)!).push(e);
  }
  for (const group of byTitle.values()) {
    if (group.length < 2) continue;
    const bodies = new Set(group.map((g) => (g.description ?? "").trim()));
    if (bodies.size > 1) {
      conflicts.push({
        entityIds: group.map((g) => g.id),
        reason: `${group[0].type} "${group[0].title}" has ${bodies.size} conflicting bodies`,
      });
    }
  }
  return conflicts;
}

function computeScores(entities: KGEntity[], issues: ValidationIssue[]): QualityScores {
  const n = Math.max(1, entities.length);
  const byCat = (cat: ValidationIssue["category"]) =>
    issues.filter((i) => i.category === cat && i.severity !== "info").length;
  const score = (bad: number) => Math.max(0, 1 - bad / n);
  const structural = score(byCat("structural") + byCat("schema"));
  const coverage = score(byCat("coverage") + byCat("relationship"));
  const semantic = score(byCat("semantic") + byCat("ai"));
  const consistency = score(byCat("duplicate") + byCat("conflict"));
  const reference = score(byCat("reference"));
  const embedding = score(byCat("embedding"));
  const overall = (structural + coverage + semantic + consistency + reference + embedding) / 6;
  return { structural, coverage, semantic, consistency, reference, embedding, overall };
}

function recommend(entities: KGEntity[], issues: ValidationIssue[]): string[] {
  const recs = new Set<string>();
  if (issues.some((i) => i.category === "embedding")) recs.add("Regenerate missing embeddings");
  if (issues.some((i) => i.category === "reference")) recs.add("Attach citations to formulas/definitions/PYQs");
  if (issues.some((i) => i.category === "duplicate")) recs.add("Merge duplicate entities into canonical nodes");
  if (issues.some((i) => i.category === "conflict")) recs.add("Reconcile conflicting formulas/definitions");
  if (issues.some((i) => i.category === "relationship")) recs.add("Link orphan nodes to their curriculum parents");
  const flashcards = entities.filter((e) => e.type === "Flashcard").length;
  const concepts = entities.filter((e) => e.type === "Concept").length;
  if (concepts > 0 && flashcards < concepts * 0.5) recs.add("Generate additional flashcards to improve coverage");
  return [...recs];
}
