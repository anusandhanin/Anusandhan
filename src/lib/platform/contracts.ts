/**
 * Contract versioning — semver + compatibility, deprecation, migration.
 */
export type ContractKind =
  | "workflow"
  | "event"
  | "knowledge_graph"
  | "evaluation"
  | "provider"
  | "orchestrator"
  | (string & {});

export type ContractVersion = {
  kind: ContractKind;
  name: string;
  version: string; // semver
  deprecated?: boolean;
  deprecation_message?: string;
  replaced_by?: string;
};

const registry = new Map<string, ContractVersion>();

function key(k: ContractKind, name: string, version: string) {
  return `${k}:${name}@${version}`;
}

export function registerContract(v: ContractVersion) {
  registry.set(key(v.kind, v.name, v.version), v);
}
export function getContract(kind: ContractKind, name: string, version: string) {
  return registry.get(key(kind, name, version));
}
export function listContracts(kind?: ContractKind): ContractVersion[] {
  return [...registry.values()].filter((c) => !kind || c.kind === kind);
}

function parts(v: string) {
  return v.split(".").map((n) => parseInt(n, 10) || 0);
}

/** semver-compatible if same major and provided >= minimum. */
export function isCompatible(minimum: string, provided: string): boolean {
  const [maM] = parts(minimum);
  const [maP, miP, paP] = parts(provided);
  const [, miM, paM] = parts(minimum);
  if (maP !== maM) return false;
  if (miP < miM) return false;
  if (miP === miM && paP < paM) return false;
  return true;
}

export type MigrationFn = (input: unknown) => unknown | Promise<unknown>;
const migrations = new Map<string, MigrationFn>();

export function registerMigration(fromVersion: string, toVersion: string, fn: MigrationFn) {
  migrations.set(`${fromVersion}->${toVersion}`, fn);
}
export function getMigration(fromVersion: string, toVersion: string) {
  return migrations.get(`${fromVersion}->${toVersion}`);
}

export function deprecationWarning(contract: ContractVersion): string | undefined {
  if (!contract.deprecated) return undefined;
  const suffix = contract.replaced_by ? ` Use ${contract.replaced_by}.` : "";
  return `[deprecated] ${contract.kind}:${contract.name}@${contract.version} — ${contract.deprecation_message ?? "deprecated"}.${suffix}`;
}
