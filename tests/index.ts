/**
 * Central manifest of every canonical suite in the Raman testing framework.
 * A CI runner (vitest / node --test / custom) imports this list and invokes
 * `runAll(suites)` from ./utils/harness.
 */

import { runAll, type TestSuite, type SuiteReport } from "./utils/harness";

import { versionUtilsSuite } from "./unit/version.spec";
import {
  contractCompatibilitySuite,
  contractRegistrySuite,
  migrationSuite,
} from "./contracts/contracts.spec";
import { knowledgeGraphIntegritySuite } from "./knowledge-graph/integrity.spec";
import { workflowReplaySuite } from "./workflow/replay.spec";
import { evaluationDecisionSuite } from "./evaluation/decisions.spec";
import { eventBusSuite } from "./event-bus/event-bus.spec";
import { artifactLifecycleSuite } from "./e2e/artifact-lifecycle.spec";
import { performanceBaselinesSuite } from "./performance/baselines.spec";
import { concurrentLoadSuite } from "./load/concurrent.spec";
import { chaosRecoverySuite } from "./chaos/recovery.spec";
import { authorizationSuite } from "./security/authz.spec";
import { goldenArtifactSuite } from "./golden/artifacts.spec";
import { observabilitySuite } from "./observability/platform.spec";

export const allSuites: TestSuite[] = [
  versionUtilsSuite,
  contractRegistrySuite,
  contractCompatibilitySuite,
  migrationSuite,
  knowledgeGraphIntegritySuite,
  workflowReplaySuite,
  evaluationDecisionSuite,
  eventBusSuite,
  artifactLifecycleSuite,
  performanceBaselinesSuite,
  concurrentLoadSuite,
  chaosRecoverySuite,
  authorizationSuite,
  goldenArtifactSuite,
  observabilitySuite,
];

export async function runPlatformTests(): Promise<SuiteReport[]> {
  return runAll(allSuites);
}

export function summarize(reports: SuiteReport[]) {
  const total = reports.reduce(
    (acc, r) => {
      acc.passed += r.passed;
      acc.failed += r.failed;
      acc.skipped += r.skipped;
      acc.durationMs += r.durationMs;
      return acc;
    },
    { passed: 0, failed: 0, skipped: 0, durationMs: 0 },
  );
  return { ...total, suites: reports.length };
}
