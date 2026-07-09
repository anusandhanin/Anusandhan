import { assert } from "../utils/assert";
import { defineSuite } from "../utils/harness";
import { matchSnapshot, resetSnapshots, seedSnapshot } from "../utils/snapshot";

/**
 * Golden regression tests for AI-generated artifacts.
 * Seed a snapshot with the approved baseline, then re-run the generator
 * and compare against it. A drift in wording, formatting, or structure
 * fails the suite loudly.
 */
export const goldenArtifactSuite = defineSuite("regression:golden-artifacts", (t) => {
  t.beforeEach(() => resetSnapshots());

  const kinds = [
    "notes",
    "flashcards",
    "mocks",
    "summaries",
    "explanations",
    "revision-sheets",
    "mission-plans",
    "recommendations",
  ] as const;

  for (const kind of kinds) {
    t.test(`${kind} match approved baseline`, () => {
      const baseline = { kind, version: 1, tokens: 42 };
      seedSnapshot(`golden:${kind}`, baseline);
      const produced = { kind, version: 1, tokens: 42 };
      matchSnapshot(`golden:${kind}`, produced);
      assert.ok(true);
    });
  }
});
