## Phase 5A — Desktop UI/UX Foundation

Transform Anusandhan's desktop (≥1024px) into a premium three-column workspace while leaving mobile, tablet, routes, backend, auth, and AI logic untouched.

This scope is large. To ship well, I'll break it into **4 sequential sub-phases**. Please confirm the order or pick a starting point.

---

### Sub-phase 5A.1 — Desktop Shell Foundation (ship first)
The shared chrome that every other screen sits inside. Highest leverage.

- New `DesktopShell` (lg+ only) wrapping `AppShell` children when a route opts in:
  - **Left rail (~320px)**: logo, workspace switcher, primary nav (Dashboard / Tutor / Study / Progress / Profile), Search Chats, Recent Chats, Study Collections, Favorites, gradient "New Chat" button. Collapsible to ~72px icon rail with smooth transition + persisted state in `localStorage`.
  - **Center**: `max-w-[1400px]` on standard, `2xl:max-w-[1600px]` on large; adaptive gutters; removes today's narrow `max-w-7xl` cap on desktop only.
  - **Right context panel (~340px)**: collapsible, per-route slot (`<DesktopContext>`) that each workspace fills. Empty by default; hidden entirely when a route provides no content.
- Breadcrumbs component above center column driven by route matches.
- Preserve mobile: everything gated on `hidden lg:grid` / `lg:block`; mobile top bar + bottom nav stay exactly as-is.
- Shared premium tokens: glass card utility, hover elevation, focus ring — added to `src/styles.css` as `@utility` classes so all workspaces inherit.

### Sub-phase 5A.2 — Raman Tutor Desktop
- Left: conversation history (already exists, promoted into shell rail).
- Center: chat + suggestions + sticky composer, widened.
- Right context: attachments, suggested resources, conversation outline. Drag-and-drop upload zone on center.

### Sub-phase 5A.3 — AI Notes + Quiz Studio + Flashcards Desktop
- **Notes**: library rail | editor (widened, formatting toolbar sticky) | properties panel (subject, tags, reading time, model, export, Raman recommends). Optional split view PDF ↔ notes.
- **Quiz Studio**: question column | navigator + timer + progress + score panel.
- **Flashcards**: grid + study modes, folders/decks/bookmarks rail, difficulty filters, review progress panel.

### Sub-phase 5A.4 — Progress Dashboard + Mind Maps/Infographics Polish
- Dashboard: streak, XP, study time, subject progress, recent activity, achievements, charts using existing Recharts.
- Mind Maps: canvas gets full center width, tool palette in right panel.
- Infographics: visual workspace widened, asset panel right.

---

### Technical notes
- New files: `src/components/site/desktop-shell.tsx`, `src/components/site/desktop-sidebar.tsx`, `src/components/site/desktop-context-panel.tsx`, `src/components/site/desktop-breadcrumbs.tsx`, `src/hooks/use-desktop-panels.ts` (persisted collapse state).
- `AppShell` gets a `desktopContext?: ReactNode` prop; on `lg+` it renders `DesktopShell`, on `<lg` it renders today's layout unchanged.
- No route changes, no schema changes, no server function changes.
- Tailwind v4 tokens only; no hardcoded colors.
- All animations via existing `transition-*` + `animate-in` utilities; no new deps.

### Acceptance
- Mobile (<1024px) pixel-identical to today.
- `lg+` shows three-column shell with collapsible left/right, breadcrumbs, wider center.
- No console errors, no route regressions.

---

**Which sub-phase should I ship this turn?** Recommended: **5A.1 (Desktop Shell Foundation)** — nothing else lands cleanly without it.
