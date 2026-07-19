/**
 * Canonical React Query key registry.
 *
 * All query keys should flow through this file so that:
 *   - Consumers get compile-time safety
 *   - Invalidation helpers can find every affected key
 *   - Duplicates surface at the type level rather than at runtime
 *
 * See docs/react-query-architecture.md for usage.
 */

export const queryKeys = {
  // ---- Identity / session (SESSION cache) ----
  user: {
    xp: (uid?: string) => ["user-xp", uid] as const,
    streak: (uid?: string) => ["user-streak", uid] as const,
    profileRow: (uid?: string) => ["profile-row", uid] as const,
    profileOnboarding: (uid?: string) => ["profile-onboarding", uid] as const,
    profileOnboardingFull: (uid?: string) => ["profile-onboarding-full", uid] as const,
    notificationPrefs: (uid?: string) => ["notification-preferences", uid] as const,
  },

  entitlement: (key: string, uid?: string) => ["entitlement", key, uid] as const,

  // ---- Exam context (SESSION) ----
  exam: {
    prefs: () => ["exam-context", "prefs"] as const,
    profile: (uid?: string) => ["exam-profile", uid] as const,
    exams: () => ["exams"] as const,
    categories: () => ["exam-categories"] as const,
  },

  // ---- Notes ----
  notes: {
    all: (uid?: string) => ["ai-notes", uid] as const,
    root: () => ["ai-notes"] as const, // for invalidation across users
    folders: (uid?: string) => ["ai-folders", uid] as const,
    note: (id?: string) => ["hub-note", id] as const,
  },

  // ---- Raman ----
  raman: {
    uploads: (uid?: string) => ["raman-uploads", uid] as const,
    memory: (uid?: string) => ["raman-memory", uid] as const,
    knowledge: (uid?: string) => ["raman-knowledge", uid] as const,
    nextBestAction: (uid?: string) => ["raman-next-best-action", uid] as const,
    studentIntelligence: (uid?: string) => ["student-intelligence", uid] as const,
  },

  // ---- Reader ----
  reader: {
    highlights: (docId?: string) => ["reader-highlights", docId] as const,
    bookmarks: (docId?: string) => ["reader-bookmarks", docId] as const,
    annotations: (docId?: string) => ["reader-annotations", docId] as const,
  },

  // ---- Tutor / Nova ----
  tutor: {
    sessions: (uid?: string) => ["tutor-sessions", uid] as const,
    messages: (sid?: string) => ["tutor-messages", sid] as const,
  },
  nova: {
    sessions: (uid?: string) => ["nova-sessions", uid] as const,
    messages: (sid?: string) => ["nova-messages", sid] as const,
  },

  // ---- Study plan ----
  studyPlan: {
    plans: (uid?: string) => ["sp-plans", uid] as const,
    items: (planId?: string) => ["sp-items", planId] as const,
  },

  // ---- Studio ----
  studio: {
    quizzes: (uid?: string) => ["studio-quizzes", uid] as const,
  },

  // ---- Community / Referrals ----
  referrals: {
    dashboard: (uid?: string) => ["referrals", "dashboard", uid] as const,
  },

  // ---- Admin ----
  admin: {
    roles: () => ["admin", "roles"] as const,
  },

  // ---- Agents ----
  agents: {
    jobs: (uid?: string) => ["agent-jobs", uid] as const,
  },
} as const;

export type QueryKey = ReturnType<
  | typeof queryKeys.user.xp
  | typeof queryKeys.user.streak
  | typeof queryKeys.user.profileRow
  | typeof queryKeys.notes.all
  | typeof queryKeys.raman.uploads
  | typeof queryKeys.raman.memory
>;
