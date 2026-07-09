/**
 * Additive-stack smoke tests (P11).
 *
 * Runnable with `bun test src/lib/__tests__/additive-stack.test.ts`.
 * No external test config required — uses bun's built-in runner.
 *
 * Verifies that the P2–P10 additive layers wire together end-to-end:
 *  - signal wiring installs
 *  - runStudyFlow emits reader → LI → session → mission events
 *  - observability captures them and groups by correlation id
 *  - kg-integration touches concepts/chapters/edges
 *  - diagnostics reports overall health = ok and probe succeeds
 */
// bun's built-in test runner supplies these at runtime; declare a minimal
// module shim so tsgo (with `types: ["vite/client"]`) can still typecheck.
declare module "bun:test" {
  export const describe: (name: string, fn: () => void) => void;
  export const it: (name: string, fn: () => void | Promise<void>) => void;
  export const beforeAll: (fn: () => void | Promise<void>) => void;
  export const expect: (value: unknown) => {
    toBe(v: unknown): void;
    toEqual(v: unknown): void;
    toContain(v: unknown): void;
    toBeDefined(): void;
    toBeTruthy(): void;
    toBeGreaterThan(v: number): void;
  };
}
import { describe, expect, it, beforeAll } from "bun:test";

import { initializeSignalWiring } from "@/lib/signal-wiring";
import { initializeEventObservability, resetObservability, getTrace } from "@/lib/observability/event-observability";
import {
  initializeKnowledgeGraphIntegration,
  resetKnowledgeGraphIntegration,
  getKnowledgeGraphSnapshot,
} from "@/lib/kg-integration";
import { runStudyFlow } from "@/lib/e2e-flow";
import { getDiagnosticsSnapshot, runDiagnosticsProbe } from "@/lib/diagnostics";

beforeAll(() => {
  initializeSignalWiring();
  initializeEventObservability();
  initializeKnowledgeGraphIntegration();
});

describe("additive stack", () => {
  it("runs an end-to-end study flow and captures a trace", async () => {
    resetObservability();
    resetKnowledgeGraphIntegration();

    const result = await runStudyFlow({
      user_id: "test_user_p11",
      chapter_id: "chap_p11",
      concept_id: "concept_p11",
      surface: "home",
      minutes: 1,
    });

    expect(result.correlation_id).toBeTruthy();
    expect(result.steps.length).toBeGreaterThan(0);
    expect(result.steps.every((s) => s.ok)).toBe(true);
    expect(result.observed_event_categories).toContain("reader");

    const trace = getTrace(result.correlation_id);
    expect(trace).toBeDefined();
    expect(trace!.events.length).toBeGreaterThan(0);
  });

  it("populates the knowledge graph from bus events", async () => {
    resetKnowledgeGraphIntegration();

    await runStudyFlow({
      user_id: "test_user_p11_kg",
      chapter_id: "chap_kg",
      concept_id: "concept_kg",
      surface: "reader",
      minutes: 1,
    });

    const snap = getKnowledgeGraphSnapshot();
    expect(snap.chapter_count).toBeGreaterThan(0);
    expect(snap.concept_count).toBeGreaterThan(0);
    expect(snap.edge_count).toBeGreaterThan(0);
    expect(snap.total_touches).toBeGreaterThan(0);
  });

  it("reports overall_ok in the diagnostics snapshot", () => {
    const snap = getDiagnosticsSnapshot();
    expect(snap.overall_ok).toBe(true);
    const names = snap.subsystems.map((s) => s.name);
    expect(names).toContain("signal-wiring");
    expect(names).toContain("event-observability");
    expect(names).toContain("kg-integration");
  });

  it("passes the synthetic diagnostics probe", async () => {
    const probe = await runDiagnosticsProbe({ user_id: "probe_p11" });
    expect(probe.ok).toBe(true);
    expect(probe.errors).toEqual([]);
    expect(probe.flow.steps.every((s) => s.ok)).toBe(true);
  });
});
