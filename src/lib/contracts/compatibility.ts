import type {
  BreakingChange,
  ChangeLevel,
  CompatibilityReport,
  ContractDefinition,
  FieldSchema,
  MethodSchema,
  SemVer,
} from "./types";
import { classifyChange, compareVersions } from "./version";

function indexBy<T extends { name: string }>(items: T[]): Map<string, T> {
  const map = new Map<string, T>();
  for (const item of items) map.set(item.name, item);
  return map;
}

function methodSignature(m: MethodSchema): string {
  const params = m.parameters
    .map((p) => `${p.name}${p.required ? "" : "?"}:${p.type}`)
    .join(",");
  return `(${params}) => ${m.returnType}`;
}

function diffFields(
  previous: FieldSchema[],
  next: FieldSchema[],
  pathPrefix: string,
): { breaking: BreakingChange[]; additions: string[]; removals: string[] } {
  const prev = indexBy(previous);
  const nxt = indexBy(next);
  const breaking: BreakingChange[] = [];
  const additions: string[] = [];
  const removals: string[] = [];

  for (const [name, field] of prev) {
    const other = nxt.get(name);
    if (!other) {
      removals.push(`${pathPrefix}.${name}`);
      breaking.push({
        kind: "field-removed",
        path: `${pathPrefix}.${name}`,
        before: field.type,
        message: `Field "${name}" was removed`,
      });
      continue;
    }
    if (other.type !== field.type) {
      breaking.push({
        kind: "type-changed",
        path: `${pathPrefix}.${name}`,
        before: field.type,
        after: other.type,
        message: `Field "${name}" changed type from ${field.type} to ${other.type}`,
      });
    }
    if (other.required && !field.required) {
      breaking.push({
        kind: "field-required",
        path: `${pathPrefix}.${name}`,
        message: `Field "${name}" became required`,
      });
    }
  }
  for (const [name] of nxt) {
    if (!prev.has(name)) additions.push(`${pathPrefix}.${name}`);
  }
  return { breaking, additions, removals };
}

/**
 * Deterministic diff between two contract definitions.
 * Detects removed methods, renamed/reshaped signatures, field changes.
 */
export function detectBreakingChanges(
  previous: ContractDefinition,
  next: ContractDefinition,
): BreakingChange[] {
  const breaking: BreakingChange[] = [];
  const prev = indexBy(previous.schema.methods);
  const nxt = indexBy(next.schema.methods);

  for (const [name, method] of prev) {
    const other = nxt.get(name);
    if (!other) {
      breaking.push({
        kind: "method-removed",
        path: `${previous.name}.${name}`,
        before: methodSignature(method),
        message: `Method "${name}" was removed`,
      });
      continue;
    }
    const before = methodSignature(method);
    const after = methodSignature(other);
    if (before !== after) {
      if (method.returnType !== other.returnType) {
        breaking.push({
          kind: "return-changed",
          path: `${previous.name}.${name}`,
          before: method.returnType,
          after: other.returnType,
          message: `Return type of "${name}" changed`,
        });
      }
      const paramDiff = diffFields(
        method.parameters,
        other.parameters,
        `${previous.name}.${name}.params`,
      );
      breaking.push(...paramDiff.breaking);
      if (
        paramDiff.breaking.length === 0 &&
        method.parameters.length !== other.parameters.length
      ) {
        breaking.push({
          kind: "parameter-changed",
          path: `${previous.name}.${name}`,
          before,
          after,
          message: `Parameter list of "${name}" changed`,
        });
      }
    }
  }
  return breaking;
}

export function compareContracts(
  previous: ContractDefinition,
  next: ContractDefinition,
): CompatibilityReport {
  const breaking = detectBreakingChanges(previous, next);
  const prevMethods = indexBy(previous.schema.methods);
  const nextMethods = indexBy(next.schema.methods);
  const additions: string[] = [];
  const removals: string[] = [];

  for (const name of nextMethods.keys()) {
    if (!prevMethods.has(name)) additions.push(`${next.name}.${name}`);
  }
  for (const name of prevMethods.keys()) {
    if (!nextMethods.has(name)) removals.push(`${previous.name}.${name}`);
  }

  const declared = classifyChange(previous.version, next.version);
  const actual: ChangeLevel =
    breaking.length > 0 ? "major" : additions.length > 0 ? "minor" : "patch";

  return {
    compatible: breaking.length === 0,
    level: actual,
    breaking,
    additions,
    removals,
    requiresMigration: actual === "major" || declared === "major",
  };
}

export function isCompatible(from: SemVer, to: SemVer): boolean {
  return classifyChange(from, to) !== "major";
}

export function requiresMigration(from: SemVer, to: SemVer): boolean {
  return compareVersions(from, to) !== 0 && classifyChange(from, to) === "major";
}
