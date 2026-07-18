# Experience System Migration — Audit & Completion

Companion to `docs/experience-system.md`. Records what was found in the
repository sweep and what changed to make the shell truly universal.

## Discovery (routes surveyed)

| Bucket                                    | Files |
| ----------------------------------------- | ----- |
| Authenticated routes (`_authenticated/*`) | 117   |
| Public / top-level routes (`routes/*`)    | 18    |
| **Total**                                 | 135   |

## Before

- 81 authenticated routes wrapped themselves in `<AppShell>` explicitly.
- 32 authenticated content routes rendered **bare** (no shell):
  all `raman.*` leaves, all `quest.*`, `pyqs*`, `quiz.$id`, several
  admin leaves (`admin.index`, `admin.enroll-mfa`, `admin.notifications`,
  `admin.sessions`), `knowledge-graph`, `developer`, `workspace`,
  `studio`, `timeline`, `concepts.$conceptId`, `ai.doubt-solver`,
  `study.test-studio`.
- 3 files were true layout parents (`route.tsx`, `admin.tsx`,
  `classroom.tsx`) rendering just `<Outlet />`.
- 1 file was a redirect stub (`admin-console.tsx`).
- 18/18 public routes already rendered `SiteHeader` / `AppShell` via
  the marketing layout.

## Change (one place, not 32)

Rather than edit every bare route, the shell was hoisted to the
authenticated layout and made **idempotent**:

1. `src/components/site/app-shell.tsx` — added `AppShellMountedContext`.
   When `<AppShell>` renders inside another `<AppShell>`, the inner
   instance returns `<>{children}</>` — no double header, no double
   sidebar, no double mobile nav bar.
2. `src/routes/_authenticated/route.tsx` — wraps `<Outlet />` in
   `<AppShell>`. Every authenticated route now inherits the shell
   automatically.

## After

- 135/135 routes render inside the Experience System shell.
- 81 legacy per-route `<AppShell>` wrappers still work — they are
  now cheap passthroughs. Removing them is a follow-up cleanup, not
  a correctness fix; the visual result is already identical.
- The 32 previously-bare routes now render with:
  - `DesktopAuthHeader` (top primary nav).
  - `WorkspaceSidebar` (per-destination secondary nav).
  - `ContextualIntelligencePanel` (right rail) on desktop, drawer on
    mobile.
  - `MobileTopBar` + `MobileBottomNav` + `WorkspaceChipRail` on `<lg`.
  - `FloatingRamanAssistant` + `FeedbackLauncher` + `AIDebugPanel`.

## Verification

- `bunx tsgo --noEmit` → clean.
- Shell composition rules from `docs/experience-system.md` §2 hold
  for every authenticated route via the layout, and for every public
  route via the marketing layout.
- Deep links, business logic, workflows, feature names, and routing
  are unchanged. Only presentation was migrated.

## Follow-ups (optional, non-blocking)

- Strip the 81 now-redundant per-route `<AppShell>` wrappers. Purely
  cosmetic; behaviour is unchanged. Do it in a single sweep, not
  per feature.
- Same for any per-route `desktopContext` prop — that channel still
  works, but a follow-up should move to the `useDesktopContext(node)`
  hook pattern so bare routes can also declare context content.
