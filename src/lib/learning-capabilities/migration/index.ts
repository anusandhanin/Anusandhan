/**
 * Migration infrastructure (V4).
 *
 * Encodes the migration matrix from `docs/v4/03-migration-plan.md` so
 * that redirects, feature flags, and rollback strategies can be applied
 * consistently. No route is deleted until every dependency has migrated.
 */

export type MigrationPhase =
  | "P0-foundation"
  | "P1-registry"
  | "P2-home"
  | "P3-search"
  | "P4-primary-surfaces"
  | "P5-raman-orchestration"
  | "P6-cleanup";

export interface MigrationRow {
  currentRoute: string;
  capabilityId: string;
  ownerSurface: string;
  futureEntryPoints: string[];
  phase: MigrationPhase;
  featureFlag: string;
  removalStrategy: string;
  rollbackStrategy: string;
}

const ROWS: MigrationRow[] = [];

export function registerMigration(row: MigrationRow): void {
  ROWS.push(row);
}

export function listMigrations(): readonly MigrationRow[] {
  return ROWS;
}

export function migrationForRoute(route: string): MigrationRow | undefined {
  return ROWS.find((r) => r.currentRoute === route);
}

export function migrationsForPhase(phase: MigrationPhase): MigrationRow[] {
  return ROWS.filter((r) => r.phase === phase);
}

/** Read a feature flag from `import.meta.env` or backend remote config. */
export type FlagResolver = (flag: string) => boolean;

let resolveFlag: FlagResolver = () => false;

export function installFlagResolver(fn: FlagResolver): void {
  resolveFlag = fn;
}

export function isMigrationLive(route: string): boolean {
  const row = migrationForRoute(route);
  if (!row) return false;
  return resolveFlag(row.featureFlag);
}

export function __resetMigration(): void {
  ROWS.length = 0;
  resolveFlag = () => false;
}
