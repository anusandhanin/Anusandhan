/**
 * Migration helpers — track legacy modules that have not yet adopted
 * the Learning Operating System contracts.
 */

import type { Finding } from "./types";
import { finding } from "./util";

export interface LegacyModule {
  id: string;
  path: string;
  reasons: string[];        // why it's still legacy
  targetLayer: "LCR" | "ULKL" | "ALJE" | "LEF" | "LIE";
  effort: "low" | "medium" | "high";
}

const registry: LegacyModule[] = [];

export function registerLegacyModule(m: LegacyModule) {
  registry.push(m);
}

export function listLegacyModules(): LegacyModule[] {
  return [...registry];
}

export function legacyFindings(): Finding[] {
  return registry.map((m) =>
    finding(`migration.pending.${m.id}`, "architecture", "info",
      `Legacy module '${m.id}' pending migration to ${m.targetLayer}`,
      { subject: m.id, details: { effort: m.effort, reasons: m.reasons, path: m.path } }),
  );
}
