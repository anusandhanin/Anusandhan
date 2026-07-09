# Raman Platform Contracts

Canonical, versioned interface layer for every public API in the Anusandhan
platform. Fully additive — existing consumers keep working unchanged.

## Modules

| File | Purpose |
| ---- | ------- |
| `types.ts` | Shared types: `ContractDefinition`, `SemVer`, `MigrationStep`, etc. |
| `version.ts` | SemVer parsing, comparison, classification. |
| `registry.ts` | `ContractRegistry` — register, look up, enumerate contracts. |
| `compatibility.ts` | `detectBreakingChanges`, `compareContracts`, `isCompatible`. |
| `migration.ts` | `MigrationRegistry` with `upgrade`, `downgrade`, `preview`, `rollback`. |
| `deprecation.ts` | Deprecation warnings, replacement metadata, listeners. |
| `validator.ts` | Contract shape validation and implementation checks. |
| `errors.ts` | Typed contract errors. |
| `contracts/*` | Frozen v1.0.0 contract definitions for every platform surface. |

## Contracts frozen at v1.0.0

`ai-provider`, `knowledge-graph`, `knowledge-graph-api`, `evaluation`,
`workflow-engine`, `workflow-pipeline`, `event-bus`, `workflow-events`,
`ai-orchestrator`, `evaluation-orchestrator`, `worker-registry`,
`dashboard-api`, `platform`.

## Semantic versioning

- **PATCH** — bug fixes, internal changes, no API surface change.
- **MINOR** — additive: new optional methods, fields, or capabilities.
- **MAJOR** — removals, renames, signature or behaviour changes.

`classifyChange(from, to)` determines the level from the version strings.
`detectBreakingChanges(prev, next)` deterministically detects every kind
of breaking change from the frozen schema.

## Registry usage

```ts
import { getContract, latestVersion } from "@/lib/contracts";

const kg = getContract("knowledge-graph");         // latest
const kg1 = getContract("knowledge-graph", "1.0.0"); // pinned
const version = latestVersion("ai-provider");
```

## Migrations

```ts
import { migrationRegistry } from "@/lib/contracts";

migrationRegistry.register("knowledge-graph", {
  from: "1.0.0",
  to: "1.1.0",
  description: "Add optional confidence field to KGNode",
  upgrade: (node) => ({ ...node, confidence: 1 }),
  downgrade: ({ confidence, ...rest }) => rest,
});

const plan = migrationRegistry.preview("knowledge-graph", "1.0.0", "1.1.0");
const upgraded = await migrationRegistry.upgrade("knowledge-graph", "1.0.0", "1.1.0", node);
```

Every migration is reversible when a `downgrade` handler is provided. The
registry throws `MigrationPathNotFoundError` if no chain of steps connects
`from` to `to`.

## Deprecation

Attach `deprecated` metadata to a method or field in a contract definition
and use `collectDeprecations(definition)` to enumerate warnings, or
`onDeprecation(fn)` to subscribe to runtime emissions.

## Rules

1. Never introduce a breaking change silently — bump `MAJOR` and register a
   migration.
2. Every contract must be registered before it is used.
3. Every version must be documented in its contract file.
4. Every migration must be reversible when possible.
5. Compatibility checks must be deterministic — do not depend on runtime state.
