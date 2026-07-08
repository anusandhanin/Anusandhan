
# Anusandhan V3 — First-Pass Redesign

Scope confirmed: rebuild the public homepage, restructure the top navigation, add a `/classroom` shell that adopts the Study Hub experience, add an `/exam-hub` shell with an exam detail template, split Raman out as its own `/raman` route, and add a lightweight react-three-fiber hero scene. All existing routes keep working via redirects. No changes to backend, auth, RLS, workers, or the hardening work from Phases 1–3.

---

## Design language

- **Palette** (added as tokens in `src/styles.css`, mapped through `@theme inline`):
  - `--brand-sky` `oklch(0.78 0.13 235)` (Sky Blue, primary)
  - `--brand-royal` `oklch(0.48 0.20 268)` (Royal Blue, secondary)
  - `--brand-violet` `oklch(0.62 0.22 300)` (Purple, accent)
  - `--surface` pure white / near-black text via existing tokens
  - Soft gradient: `linear-gradient(135deg, sky → royal → violet)` reserved for hero + section accents only
- **Type**: keep Outfit (display) + Inter (body) already loaded in `__root.tsx`. Add Source Serif for hero pull-quotes (already loaded).
- **Motion**: prefers-reduced-motion respected everywhere; springs via existing `animate-*` utilities + a small `useScrollReveal` hook (IntersectionObserver, no new deps beyond r3f).
- **Chrome**: rounded-3xl, soft shadow tokens, glass only on floating widgets over the 3D hero.

---

## Routes

### New / restructured

```
src/routes/
  index.tsx                    ← REWRITTEN (new homepage story)
  classroom.tsx                ← NEW layout (Outlet)
  classroom.index.tsx          ← NEW landing (learning-stage grid)
  exam-hub.tsx                 ← NEW layout (Outlet)
  exam-hub.index.tsx           ← NEW landing (exam explorer)
  exam-hub.$examId.tsx         ← NEW detail template
  raman.tsx                    ← NEW public marketing page (Premium badge)
  study-hub.tsx                ← REPLACED with permanent redirect → /classroom
  _authenticated/
    classroom.tsx              ← NEW authenticated Classroom workspace
                                  (wraps existing study-hub.index content)
    study-hub.index.tsx        ← keep, add redirect to /_authenticated/classroom
    study-hub.$topic.tsx       ← keep working, link canonicalized to /classroom
```

Old paths (`/study-hub`, `/study-hub/*`, `/ai/nova`) keep serving via `<Navigate>` redirects so bookmarks and existing links never break. Auth gating, deep links, and route context stay identical.

### Not touched this pass

Every existing feature route (`/dashboard`, `/quizzes`, `/ai/*`, `/pyqs`, `/admin/*`, etc.) is untouched. They inherit the new nav + tokens automatically.

---

## Components (new)

```
src/components/site/
  top-nav-v3.tsx              ← replaces public SiteHeader; new IA
  auth-nav-v3.tsx             ← replaces DesktopAuthHeader for the new IA
  mobile-nav-v3.tsx           ← updated top bar + bottom nav for new IA
  footer-v3.tsx               ← lighter, calmer footer
src/components/home/
  hero.tsx                    ← left copy + right <HeroScene/> + CTAs
  hero-scene.tsx              ← r3f Canvas, lazy + Suspense fallback
  hero-objects.tsx            ← low-poly Book/Laptop/Card/Cap/MindMap meshes
  product-demo.tsx            ← auto-playing muted <video> slot with poster
  journey-timeline.tsx        ← Upload → Learn → … → Exam Ready
  stage-section.tsx           ← alternating Learn/Understand/Practice/Master/Revise/Resources
  stats-strip.tsx             ← animated counters (useInView)
  testimonials.tsx            ← minimal quote cards
  final-cta.tsx
src/components/classroom/
  stage-grid.tsx              ← Learn/Understand/Practice/Master/Revise/Resources cards
src/components/exam-hub/
  exam-explorer.tsx           ← categorized grid (Central/State/Univ/Professional)
  exam-detail.tsx             ← overview / syllabus / pattern / dates / PYQs tabs
src/components/three/
  floating.tsx                ← shared gentle-float behavior
  lazy-canvas.tsx             ← dynamic import + reduced-motion fallback
```

Every component uses only design tokens (no hard-coded colors) and stays under ~200 LOC.

---

## Dependencies to add

- `three`
- `@react-three/fiber`
- `@react-three/drei`

Installed once via `bun add`. The r3f Canvas is dynamically imported behind a Suspense boundary with a static SVG fallback so the homepage FCP is unaffected and mobile / reduced-motion users skip WebGL entirely.

---

## Homepage story (single narrative)

1. **Hero** — "Learn Better. Score Higher." + CTAs + r3f floating study workspace on the right.
2. **Product demo** — muted looping video slot (poster ships now, `.mp4` slot wired for you to drop in).
3. **Journey timeline** — horizontal 7-step ribbon (Upload → Learn → Understand → Practice → Master → Revise → Exam Ready).
4. **Stages** — six alternating sections (Learn, Understand, Practice, Master, Revise, Resources) using `stage-section.tsx`.
5. **Stats strip** — 4 animated counters.
6. **Testimonials** — 3 minimal cards.
7. **Final CTA** — single centered CTA.
8. **Footer** — calmer footer-v3.

Meta / OG updated on `index.tsx` head() to the new positioning.

---

## Navigation IA

Public: **Home · Classroom · Exam Hub · Raman Mentor · Pricing · About**
Authenticated: **Home · Classroom · Exam Hub · Raman Mentor · Profile**

`Raman Mentor` shows a small Premium chip. The existing sidebar (`app-shell.tsx` + `desktop-sidebar.tsx`) keeps its per-feature links inside Classroom / Exam Hub sub-shells — it's still the working-navigation for logged-in feature pages, just relabeled and regrouped under the six learning stages.

`Pricing` route is scaffolded as a "Coming soon" page; you haven't asked for pricing content this pass.

---

## Classroom shell (this pass)

`/classroom` (public marketing) explains the six stages and links into the authenticated experience.
`/_authenticated/classroom` renders the six-stage grid (`stage-grid.tsx`) that deep-links into the existing tools:

- **Learn** → `/ai/notes`, `/ai/mind-maps`, `/ai/infographics`
- **Understand** → `/mentor` (Raman, non-premium)
- **Practice** → `/ai/quiz-studio`, `/ai/doubt-solver`
- **Master** → `/ai/mock-tests`, `/performance`
- **Revise** → `/ai/flashcards-studio`, `/ai/smart-flashcards`
- **Resources** → `/library`, `/bookmarks`, `/notes`

No underlying tool is moved or renamed — just re-presented.

---

## Exam Hub shell (this pass)

- `/exam-hub` — Exam Explorer landing with four categories and a placeholder set of common exams (UPSC, JEE, NEET, GATE, CAT, SSC, State PSCs). Static array in `src/lib/exam-catalog.ts` — no DB migration.
- `/exam-hub/$examId` — Exam detail template with tabbed sections (Overview · Pattern · Syllabus · Dates · PYQs · Strategy · Start Preparing). The "Start Preparing" CTA links straight into `/_authenticated/classroom` prefilled via search params.

Deep exam intelligence (AI readiness score, cutoff trends, notifications) is scaffolded as empty states with clear "coming soon" markers so we don't ship half-done data.

---

## Raman route

`/raman` — public marketing page for Raman Mentor with the premium badge. The interactive Raman experience keeps living at `/_authenticated/mentor` — the new page just markets it and links in.

---

## Redirects (no broken links)

Small redirect components using `<Navigate>` from `@tanstack/react-router`:

- `/study-hub` → `/classroom`
- `/_authenticated/study-hub` → `/_authenticated/classroom`

`/study-hub/$topic` continues to work as-is; its internal links now point at `/classroom`-flavored URLs but the route file stays until we migrate topic pages in a later pass.

---

## What I will NOT do this pass

- No changes to backend, RLS, workers, cron, or Phase 1–3 migrations.
- No changes to `_authenticated/dashboard`, `/ai/*` tool pages, `/admin/*`, or any quiz/flashcard/PDF logic.
- No new Supabase tables, no seeded exam data.
- No pricing content, no signed-out paywall.
- No moving of existing tool files.
- No full rewrite of every route — that's a future pass once you approve this direction.

---

## Verification

After implementation I will:

1. Run typecheck (auto by harness) and fix until clean.
2. Drive Playwright against `/`, `/classroom`, `/exam-hub`, `/exam-hub/upsc-cse`, `/raman`, and confirm the old `/study-hub` redirects. Screenshot the new homepage at 1280 and 390 px widths and view the frames.
3. Confirm the r3f Canvas lazy-loads (no WebGL work when `prefers-reduced-motion: reduce`).

---

## Estimated size

~15 new files, ~5 edited files (`__root.tsx` meta, `app-shell.tsx`/`desktop-shell.tsx` for new nav IA, `styles.css` for new tokens, one small `package.json` install). Zero destructive changes.
