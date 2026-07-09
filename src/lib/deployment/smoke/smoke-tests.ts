import type { Probe } from "../types";
import { runProbes } from "../validation/runner";

export type SmokeTest = { id: string; name: string; run: () => Promise<boolean> | boolean };

export const DEFAULT_SMOKE_IDS = [
  "login","register","aiChat","notesGen","flashcards","mockTest","tutoring",
  "knowledgeSearch","workflowExec","eventPublish","queueProcess","dashboardLoad",
  "paymentFlow","notifications",
] as const;

export function smokeProbes(tests: SmokeTest[]): Probe[] {
  return tests.map((t) => ({
    id: `smoke.${t.id}`,
    name: t.name,
    run: async () => {
      const t0 = Date.now();
      const ok = await t.run();
      return { id: `smoke.${t.id}`, name: t.name, status: ok ? "pass" as const : "fail" as const, durationMs: Date.now() - t0 };
    },
  }));
}
export const runSmokeTests = (tests: SmokeTest[]) => runProbes("smoke", smokeProbes(tests));
