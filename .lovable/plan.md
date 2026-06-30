## Mobile-First Redesign of Anusandhan

Scope: redesign the mobile UI/UX only. No backend, route, or feature changes. All existing pages, AI tools, gamification, auth, admin, and Supabase logic remain intact. Desktop layouts continue to work — mobile gets a dedicated shell.

### 1. New mobile shell (replaces crowded sidebar on small screens)

- `src/components/site/mobile-bottom-nav.tsx` — fixed bottom nav, glass blur, rounded-3xl floating pill, 5 tabs: Home (`/dashboard`), AI Tutor (`/ai/nova`), Study (`/ai/notes`-hub via a sheet), Progress (`/gamification`), Profile (`/profile`). Active indicator pill with spring animation, 48px+ tap targets, safe-area insets.
- `src/components/site/mobile-top-bar.tsx` — minimal sticky top bar: logo + page title (from route context) + notifications icon + avatar. Replaces the multi-row sidebar/header stack on mobile.
- `src/components/site/study-sheet.tsx` — bottom sheet opened from the "Study" tab listing all study tools (Notes, Quiz Studio, Flashcards, Mock Tests, Study Planner, Mind Maps, Infographics, Doubt Solver). This preserves access to every existing tool without crowding the bar.
- Update `src/components/site/app-shell.tsx`: on `md:` and below, hide the left sidebar + desktop header; render `MobileTopBar` + content + `MobileBottomNav`. Above `md:`, keep the current shell unchanged. Add bottom padding so content clears the floating nav.

### 2. Mobile dashboard

- Rework `src/routes/_authenticated/dashboard.tsx` mobile layout: greeting → streak strip → "Continue learning" hero card → 2×3 quick-actions grid (AI Tutor, Notes, Quiz, Flashcards, Study Planner, Mock Tests) → progress ring section → upcoming tasks → achievements row → recent activity. Vertical stack, 20px gaps, rounded-3xl glass cards, gradient accents. Desktop layout preserved via `md:` breakpoints.

### 3. New profile page

- `src/routes/_authenticated/profile.tsx` — avatar, name, level, XP bar, streak, subscription badge, stats grid, links to Certificates / Bookmarks / Downloads / Settings / Help, premium upgrade gradient card, logout button. Reuses existing auth + gamification data.

### 4. AI Tutor mobile polish

- Refine `src/routes/_authenticated/ai.nova.tsx` for mobile: sticky composer with attachment + voice (UI only) + send, larger chat bubbles, suggested-prompt chips above input on empty state, smooth auto-scroll, safe-area padding so it clears the bottom nav. Desktop workspace untouched.

### 5. Design tokens & typography

- Extend `src/styles.css` with mobile-tuned spacing utilities, a `.glass-card` utility, and slightly larger mobile heading scale. Keep existing tokens; only add.

### 6. Responsiveness pass

- Verify 320–430px via Playwright screenshots on Dashboard, AI Tutor, Profile, and one Study tool. Fix any overflow with `min-w-0` / `truncate` / grid patterns.

### Out of scope

- No new features, no AI logic changes, no route renames, no DB migrations, no removal of any existing page or tool.

### Files touched

New: `mobile-bottom-nav.tsx`, `mobile-top-bar.tsx`, `study-sheet.tsx`, `routes/_authenticated/profile.tsx`.
Modified: `app-shell.tsx`, `dashboard.tsx`, `ai.nova.tsx`, `styles.css`.

Proceed?