# Raman Platform Testing Framework

Canonical, additive testing infrastructure for the entire Anusandhan platform.
Zero runtime dependencies — suites are portable and can be driven by any
runner (vitest, `node --test`, or the built-in harness in
`tests/utils/harness.ts`).

## Layout

```
tests/
  utils/         harness, assertions, factories, deterministic clock/rng, snapshots
  mocks/         deterministic mock providers (AI, KG, evaluation, workflow, platform)
  fakes/         in-memory fakes (db, queue, storage, registry)
  unit/          pure functions, utilities, schemas
  contracts/     contract registry, compatibility, migration
  knowledge-graph/  integrity, traversal, versioning
  workflow/      replay, resume, cancellation
  evaluation/    decisions, aggregation
  event-bus/     ordering, dedup, dead-letter
  providers/     canonical provider contract suite (reused per implementation)
  orchestrator/  AI/Evaluation orchestration flows
  platform/      config, health, metrics
  e2e/           full artifact lifecycles
  observability/ metrics, tracing, health
  performance/   micro-benchmarks with hard thresholds
  load/          concurrent workload simulations
  chaos/         injected failure scenarios
  security/      authz, tenant isolation, input validation
  golden/        immutable regression baselines for AI outputs
  fixtures/      shared canonical inputs
  snapshots/     in-process snapshot store contents
  index.ts       manifest and CLI-friendly runner
```

## Running

Every spec exports a `TestSuite` from `defineSuite(...)`. Run them all:

```ts
import { runPlatformTests, summarize } from "./tests";

const reports = await runPlatformTests();
console.log(summarize(reports));
```

To integrate with vitest later, each spec file already exports its suite
object — a thin `it.each(suite.tests)` shim adapts it without changes.

## Guarantees

- **Deterministic** — `FakeClock`, `SeededRandom`, `IdSequencer`, and
  `deterministicUuid` replace all non-deterministic APIs.
- **Isolated** — every suite uses fresh mocks/fakes with `.reset()` in
  `beforeEach`.
- **Reproducible** — no external network / filesystem calls.
- **Contract-parity** — `providerContractSuite(label, factory)` runs the
  same behavioural checks against every implementation of an interface.
- **Regression-proof** — golden snapshots detect drift in AI outputs
  (notes, flashcards, mocks, summaries, explanations, revision sheets,
  mission plans, recommendations).
