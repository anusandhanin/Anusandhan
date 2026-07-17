# V4 Capability Registry — Canonical Source of Truth

Every learning capability in Anusandhan is described by one row in this
registry. Nothing may reach Home, Search, Raman, Continue Learning, or
Recommendations unless it is registered here. A route without a capability
is a bug.

## Owner Surfaces (exactly five)

`home` · `classroom` · `exam-hub` · `raman` · `profile`

Every capability picks exactly one. Launch surfaces are unlimited.

## Capability record — required fields

Each capability must document all of the following before it is wired.
Fields marked `⚠︎` are load-bearing for Discovery/Search/Raman.

| Field | Description |
| --- | --- |
| `id` ⚠︎ | Stable slug, kebab-case. Never renamed. Foreign key everywhere. |
| `name` | Display name shown to students. |
| `description` | 1–2 sentence purpose statement. |
| `primaryPurpose` | Single verb-led sentence: "Turn a chapter into flashcards." |
| `ownerSurface` ⚠︎ | One of the five owner surfaces. |
| `launchSurfaces` | Surfaces where entry chips/CTAs may appear. |
| `entryRoutes` | All `createFileRoute` paths that mount this capability today. |
| `databaseTables` | Tables read/written (public schema only). |
| `apis` | Server functions / API routes called. |
| `aiAgents` | Named Raman/Lovable AI agents used (or `none`). |
| `inputs` | Artifacts consumed (chapter, PDF, notes, quiz-attempt…). |
| `outputs` | Artifacts produced (flashcard-deck, mock-attempt, mind-map…). |
| `relatedCapabilities` | Sibling capabilities Raman may chain to. |
| `searchKeywords` ⚠︎ | Terms, aliases, hindi/english variants. |
| `audience` | `user` \| `admin` \| `internal`. |
| `currentDiscoverability` | `primary` \| `secondary` \| `hidden` \| `orphan`. |
| `mergeTarget` | Capability id absorbing this one (or `self`). |
| `deprecation` | `active` \| `deprecating` \| `removed`. |
| `featureFlag` | Flag key gating rollout (or `always-on`). |
| `analyticsEvents` | Emitted event names. |
| `permissions` | Roles / entitlements required (`free`, `premium`, `admin`). |

## Registry (39 capabilities)

Full field tables live in `src/lib/learning-capabilities/registry/records/`
once Phase 1 lands (documentation-only until then). The list below is the
canonical inventory grouped by owner surface. `→` marks a merge target.

### Home (`home`)
- `home-dashboard` — Today's hero, adaptive next step.
- `universal-search` — Search across every capability + artifact.
- `continue-learning` — Resume by last capability + artifact.
- `daily-mission` — One-mission-per-day surface.
- `notifications-inbox` — Exam alerts + system messages.

### Classroom (`classroom`)
- `chapter-reader` — Structured chapter/lesson reading.
- `pdf-reader` — Uploaded PDF reading + annotation.
- `notes` (merges `ai-notes`, `study-notes`) — Notebook artifacts.
- `flashcards` (merges `ai-flashcards`, `smart-flashcards`) — Spaced review.
- `quizzes` (merges `ai-quizzes`, `quick-quiz`) — Formative practice.
- `mind-maps` — Concept diagramming.
- `whiteboard` — Freeform working canvas.
- `concept-pages` — One node in the learning graph.
- `mistake-book` — Ranked misconceptions.
- `revision` — Spaced revision queue.
- `revision-calendar` — Time-based revision scheduling.
- `study-planner` (merges `nova-goals`, `study-plans`) — Weekly plan.
- `study-sessions` — Continuous session shell (RC6).
- `resources` — Reference library per chapter.
- `assignments` — Teacher/self-assigned tasks.

### Exam Hub (`exam-hub`)
- `exam-selector` — Primary/secondary exam picker.
- `exam-intelligence` — PYQ weights, cutoffs, notifications.
- `mock-tests` — Full-length + sectional runtime.
- `mock-review` — Attempt review + weakness map.
- `pyq-explorer` — Previous year question browser.
- `pyq-practice` — Timed PYQ practice.
- `exam-roadmap` — Phase-based prep milestones.
- `readiness-forecast` — Predicted readiness band.
- `current-affairs` — Time-boxed news + weekly digest.

### Raman (`raman`)
- `raman-tutor` — Grounded Q&A over a chapter/PDF.
- `raman-mentor` (premium) — Long-horizon coaching.
- `raman-memory` — Cross-session memory panel.
- `raman-uploads` — Ingesting user artifacts for Raman.
- `raman-command-center` — Workspace for multi-agent tasks.

### Profile (`profile`)
- `learner-stats` — XP, streaks, mastery.
- `achievements` — Badges + milestones.
- `community` (merges `communities`, `leaderboards`, `ambassador`) — Social layer.
- `referrals` — Invite + reward tracking.
- `billing` — Premium plan management.
- `account-settings` — Profile, privacy, notifications.
- `admin-console` — Internal-only control plane.

## Enforcement

- CI check (`scripts/check-capability-registry.ts`, Phase 1) fails the
  build when a route file exists without a matching `entryRoutes` entry.
- Search, Discovery, Recommendations, and Raman resolvers import from
  `src/lib/learning-capabilities/registry` — direct route strings are a
  lint error under `no-restricted-syntax`.
- Deprecating a capability requires setting `deprecation: "deprecating"`
  and populating `mergeTarget` before any route is removed.
