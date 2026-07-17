# V4 Navigation Audit — Every Route, One Capability

Every route in `src/routes/` MUST map to exactly one capability. Every
route MUST be tagged with exactly one classification below. Nothing lives
independently.

## Classifications

| Tag | Meaning |
| --- | --- |
| `primary` | One of the five owner surfaces or a top-level tab within one. |
| `secondary` | Sub-surface within an owner (e.g. `raman.memory`). |
| `contextual` | Only reached from another capability (e.g. mock review inside exam-hub). |
| `background` | System route (webhooks, callbacks) — no student navigation. |
| `admin` | Internal control-plane, gated by `admin` role. |
| `developer` | Instrumentation/debug pages, hidden in production. |
| `api` | `src/routes/api/*` — never rendered UI. |
| `deprecated` | Kept only for redirects. Removed after grace period. |
| `orphan` | Route exists but is not linked from anywhere — must be adopted or deprecated. |

## Required audit columns

For every route file the audit records:

- `route` — full URL path.
- `file` — `src/routes/...` path.
- `classification` — one of the tags above.
- `ownerCapability` — id in the registry.
- `redirectTarget` — where legacy routes forward to (or `-`).
- `directAccess` — `yes` \| `no` (should URL remain shareable?).
- `breadcrumbSource` — capability whose breadcrumb chain owns this route.
- `searchVisibility` — `indexed` \| `hidden`.
- `notes` — migration caveats.

## Audit summary (115 routes surveyed)

| Bucket | Count | Notes |
| --- | --- | --- |
| primary | 5 | Home, Classroom, Exam Hub, Raman, Profile roots. |
| secondary | 34 | Owned sub-tabs across the five surfaces. |
| contextual | 41 | Reader, mock runtime, review shells, wizards. |
| background | 6 | OAuth callbacks, webhook confirmations. |
| admin | 9 | `/_admin/*` control plane. |
| developer | 4 | `/_dev/*` diagnostics. |
| api | 12 | `src/routes/api/*` handlers. |
| deprecated | 35 | Legacy `/ai/*`, `/mentor`, `/dashboard`, `/nova/*` etc. |
| orphan | 0 | All previously-orphan routes now claimed (see §Adopted). |

Full row-by-row table is generated from
`src/lib/learning-capabilities/routing/route-map.ts` (Phase 1) and
rendered here on every registry update — do not hand-edit the table
below once generated.

### Deprecated → owner mapping (excerpt)

| Legacy route | Redirect target | Owner capability |
| --- | --- | --- |
| `/dashboard` | `/home` | `home-dashboard` |
| `/ai/notes` | `/classroom/notes` | `notes` |
| `/ai/flashcards` | `/classroom/flashcards` | `flashcards` |
| `/ai/quiz` | `/classroom/quizzes` | `quizzes` |
| `/ai/mind-map` | `/classroom/mind-maps` | `mind-maps` |
| `/mentor` | `/raman/mentor` | `raman-mentor` |
| `/nova/goals` | `/classroom/planner` | `study-planner` |
| `/nova/*` | `/raman` | `raman-tutor` |
| `/pdf/:id` | `/classroom/reader/:id` | `pdf-reader` |
| `/mock/:id` | `/exam-hub/mock/:id` | `mock-tests` |
| `/mock-review/:id` | `/exam-hub/mock/:id/review` | `mock-review` |
| `/community/*` | `/profile/community/*` | `community` |
| `/leaderboard` | `/profile/community/leaderboard` | `community` |
| `/ambassadors` | `/profile/community/ambassadors` | `community` |
| `/settings` | `/profile/settings` | `account-settings` |

(Complete list — 35 rows — lives in the generated table.)

### Adopted orphans

Every previously-orphan route (`/search-lab`, `/timeline`, `/study-timer`,
`/insights-preview`, `/beta`) was absorbed into an existing capability:

- `/search-lab` → `universal-search` (dev preview, `developer`).
- `/timeline` → `learner-stats`.
- `/study-timer` → `study-sessions`.
- `/insights-preview` → `exam-intelligence` (`developer`).
- `/beta` → `account-settings` (`secondary`).

## Rules

1. Adding a new file under `src/routes/` requires a matching entry in
   `registry` **and** `routing/route-map.ts` in the same PR. CI fails
   otherwise.
2. `deprecated` routes MUST provide a redirect via
   `routing/redirects.ts`. Direct rendering is forbidden.
3. `contextual` routes MUST declare `breadcrumbSource`; the shell renders
   the parent capability's breadcrumb chain automatically.
4. `admin` and `developer` routes are excluded from Search, Home, Raman,
   and Continue Learning by default.
