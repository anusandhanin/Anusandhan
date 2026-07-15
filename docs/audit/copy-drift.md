# Terminology & Copy Drift

Wave 1 scan across `src/**/*.{ts,tsx}` for canonical concept names.

## Occurrence counts

| Term | Count | Verdict |
| --- | --- | --- |
| Raman | 766 | ✅ Canonical AI mentor name — dominant. |
| Classroom | 101 | ✅ Consistent. |
| XP | 77 | ✅ Consistent shorthand. |
| Mentor | 65 | ⚠️ Overloaded — sometimes a Raman surface (`raman.mentor`), sometimes a route (`mentor.tsx`), sometimes generic. Needs disambiguation. |
| Streak | 62 | ✅ Consistent. |
| Exam Hub | 59 | ✅ Consistent. |
| Learning Journey | 16 | ✅ Consistent with `COPY.labels.history`. |
| Study Notes | 6 | ⚠️ Under-used vs plain "Notes". |
| Academic Passport | 4 | ✅ Reserved for identity/profile surfaces. |
| Nova | 4 | 🔴 Legacy — historical name before Raman. See DX cleanup below. |
| Student Locker | 2 | ⚠️ Very rare — either promote to canonical vocabulary or remove. |

## Findings

1. **"Notes" vs "Study Notes":** the platform microcopy (`COPY.labels.notes = "Study Notes"`) treats "Study Notes" as canonical, but only 6 occurrences use it. The dominant `notes.tsx` UI uses bare "Notes". Wave 3 sweep: adopt "Study Notes" consistently in headers, empty states, and nav labels; keep "notes" lowercase in body copy is fine.

2. **"Mentor" ambiguity:** appears in three unrelated contexts —
   - Raman Mentor route (`raman.mentor`, `raman.mentor-console`, `raman.mentor-dashboard`, `raman.mentor-review`)
   - Standalone `mentor.tsx` route
   - Generic phrase "your mentor" in copy
   Wave 3D: standardize UI labels — Raman surfaces say **"Raman Mentor"**, the standalone `mentor.tsx` should either alias to a Raman route or be renamed to something distinctive.

3. **"Nova":** 4 files still reference the old AI name. All are internal (API route, event bus channel, one workspace helper) — not user-visible. Wave 4 DX pass: alias to Raman channel names, keep back-compat.

4. **"Student Locker":** used in only 2 files. Either
   - promote to canonical microcopy alongside "Academic Passport" (they refer to different things — passport = identity, locker = personal artefacts), or
   - remove and consolidate under Academic Passport.
   Decision needed in Wave 3A; recommend **promote** — it's a distinctive metaphor.

5. **"Learning Progress" vs "Progress":** `COPY.labels.progress = "Learning Progress"` should be adopted in every dashboard header, not the bare "Progress".

## Recommended additions to `src/lib/microcopy.ts`

Introduce a `COPY.terms` group so all surfaces import the same nouns:

```ts
terms: {
  raman: "Raman",
  mentor: "Raman Mentor",
  classroom: "Classroom",
  examHub: "Exam Hub",
  journey: "Learning Journey",
  passport: "Academic Passport",
  locker: "Student Locker",
  notes: "Study Notes",
  progress: "Learning Progress",
  xp: "XP",
  streak: "Study Streak",
}
```

Wave 3 sweep replaces string literals with `COPY.terms.*`.
