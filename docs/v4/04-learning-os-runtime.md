# V4 Phase 1 — Learning OS Runtime

Status: shipped as **dormant infrastructure**. No route, component, or
feature depends on it yet. The running app is untouched.

Location: `src/lib/learning-os/`

## Why runtime before adapters

Adapters are trivial once the runtime is correct. Building the runtime
first prevents adapter code from encoding accidental assumptions about
"how Notes should work" or "how Flashcards navigate." The runtime says
what a capability is; the adapters say what an existing feature is.

## Modules

| Module            | File               | Responsibility                                             |
| ----------------- | ------------------ | ---------------------------------------------------------- |
| Types             | `types.ts`         | Canonical contracts (Capability, Artifact, Session, Graph) |
| CapabilityRuntime | `runtime.ts`       | Register / launch / resume / discover / recommend          |
| Session Runtime   | `session.ts`       | start · pause · resume · complete · cancel + snapshot      |
| Artifact Runtime  | `artifact.ts`      | Uniform LearningArtifact store, sinks, telemetry           |
| Learning Graph    | `graph.ts`         | Student → Capability → Artifact → Concept → Mastery        |
| Discovery         | `discovery.ts`     | Lanes: continue / recommended / recent / revision / …      |
| Recommendation    | `recommendation.ts`| Next-best-action with universal signals                    |
| Workflow          | `workflow.ts`      | Chained capability journeys (Read → Notes → Quiz …)        |
| Search            | `search.ts`        | Capabilities · Artifacts · Concepts — never routes         |
| Navigation        | `navigation.ts`    | Declarative launch surfaces / context actions              |
| Raman bridge      | `raman.ts`         | Intent → Plan → Runtime execution                          |
| Resume            | `resume.ts`        | Universal "continue where you left off"                    |
| Telemetry         | `telemetry.ts`     | Uniform event stream, pluggable sinks                      |

## Guarantees

- **Contract-only**. Nothing knows about Notes, Flashcards, Quiz, etc.
- **Additive**. The pre-V4 stack keeps running unchanged.
- **Feature-flagged**. Capabilities may declare `featureFlags`; until
  every flag resolves true (via `localStorage["learning-os:flag:<flag>"]`),
  the capability registers but is hidden from discovery and recommendation.
- **Deterministic**. All scoring is pure; no I/O in the runtime.

## What comes next

- **Phase 2 — Adapters** (`src/lib/learning-os/adapters/`): thin wrappers
  that register existing features (Notes, Flashcards, Quiz, Mock, Reader,
  Revision, Planner, Mentor, …) into the runtime. No business logic, no
  new UI, no duplication.
- **Phase 3** — Wire Classroom / Exam Hub / Raman / Home / Profile to
  read from `runtime.discover()`, `nextBestActions()`, and
  `navigation.ownedBy(surface)`.
- **Phase 4** — Replace legacy `navigate("/…")` call sites with
  `runtime.launch("<capability>", { context })`. Legacy routes stay
  behind redirects.
- **Phase 5** — Activate the Discovery Engine on Home / Search /
  Continue Learning / Recommendations / Quest / Raman.
- **Phase 6** — Remove duplicates: duplicate routes, launchers,
  registries, orphan navigation. Redirects stay.

## Learning Graph

The graph is the intelligence backbone tying Raman, Search,
Recommendations, Continue Learning, Analytics, and Quest together:

```text
Student → Capability → Artifact → Concept → Mastery → Recommendation → Next Capability
```

Nodes and edges are populated as a side-effect of runtime operations:
`runtime.register` adds capability nodes; `artifacts.create` adds
artifact + concept nodes and `produces` / `covers` edges;
`graph.setMastery` records student mastery per concept. Consumers read
via `graph.neighbors()`, `graph.incoming()`, and `graph.pathTo()`.
