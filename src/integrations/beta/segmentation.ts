import type { SegmentRule } from "./types";

/**
 * Segmentation rule evaluator (P22.1).
 *
 * Deterministic AND/OR/NOT/comparison evaluator with dotted-path field
 * resolution. Pure function — safe on Workers, safe in tests.
 */

function readPath(subject: unknown, path: string): unknown {
  const parts = path.split(".");
  let current: unknown = subject;
  for (const key of parts) {
    if (current === null || current === undefined || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

function toNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

export function evaluateSegment(rule: SegmentRule, subject: unknown): boolean {
  switch (rule.op) {
    case "and":
      return rule.rules.every((r) => evaluateSegment(r, subject));
    case "or":
      return rule.rules.some((r) => evaluateSegment(r, subject));
    case "not":
      return !evaluateSegment(rule.rule, subject);
    case "eq":
      return readPath(subject, rule.field) === rule.value;
    case "neq":
      return readPath(subject, rule.field) !== rule.value;
    case "in": {
      const v = readPath(subject, rule.field);
      if (Array.isArray(v)) return v.some((x) => rule.values.includes(x));
      return rule.values.includes(v);
    }
    case "gt":
    case "gte":
    case "lt":
    case "lte": {
      const n = toNumber(readPath(subject, rule.field));
      if (n === undefined) return false;
      if (rule.op === "gt") return n > rule.value;
      if (rule.op === "gte") return n >= rule.value;
      if (rule.op === "lt") return n < rule.value;
      return n <= rule.value;
    }
    case "contains": {
      const v = readPath(subject, rule.field);
      if (Array.isArray(v)) return v.map(String).includes(rule.value);
      if (typeof v === "string") return v.includes(rule.value);
      return false;
    }
    case "exists": {
      const v = readPath(subject, rule.field);
      return v !== undefined && v !== null && v !== "";
    }
  }
}

export function evaluateSegmentMany<T>(rule: SegmentRule, subjects: T[]): T[] {
  return subjects.filter((s) => evaluateSegment(rule, s));
}
