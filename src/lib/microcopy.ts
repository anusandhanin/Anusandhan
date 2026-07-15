/**
 * V7 — Unified microcopy library.
 *
 * Learning-forward strings for buttons, empty states, loaders and
 * section headers. Purely additive: components opt in by importing
 * `COPY.*` instead of hardcoding literals. Consolidating strings here
 * lets the platform speak with one voice across Classroom, Notes,
 * Flashcards, Quizzes, Raman, Exam Hub and Profile.
 */

export const COPY = {
  cta: {
    startQuiz: "Test Your Understanding",
    openNotes: "Open Study Notes",
    reviewFlashcards: "Review Flashcards",
    continueLearning: "Continue Learning",
    askRaman: "Ask Raman",
    startMock: "Attempt Mock Test",
    startRevision: "Begin Revision",
    focusMode: "Enter Focus Mode",
    exitFocus: "Exit Focus Mode",
  },
  labels: {
    notes: "Study Notes",
    progress: "Learning Progress",
    history: "Learning Journey",
    streak: "Study Streak",
    xp: "Experience",
    identity: "Student Identity",
    passport: "Academic Passport",
    session: "Study Session",
  },
  empty: {
    notes: {
      title: "Your notebook is waiting",
      body: "Capture your first insight from today's chapter — it will live here forever.",
      cta: "Create your first note",
    },
    flashcards: {
      title: "Turn learning into memory",
      body: "Flashcards convert today's chapters into long-term recall. Start with one deck.",
      cta: "Generate a deck",
    },
    quizzes: {
      title: "Ready to test what you know?",
      body: "A short quiz reveals what has stuck and what needs another pass.",
      cta: "Take a quick quiz",
    },
    mocks: {
      title: "Simulate exam day",
      body: "Your first mock stamps your Academic Passport and reveals your readiness.",
      cta: "Start your first mock",
    },
    achievements: {
      title: "Your wall of achievements is ready",
      body: "Every streak, mock and mastered concept will earn its place here.",
      cta: "See today's mission",
    },
    revision: {
      title: "Nothing due — great work",
      body: "Come back tomorrow for spaced repetition, or revise a topic of your choice.",
      cta: "Choose a topic",
    },
    graph: {
      title: "Your knowledge graph is forming",
      body: "Read a chapter or capture a note and the first concept nodes will appear.",
      cta: "Open Classroom",
    },
    generic: {
      title: "Nothing here yet",
      body: "This space will fill as your learning grows.",
      cta: "Continue Learning",
    },
  },
  loading: {
    identity: "Loading your identity…",
    passport: "Turning your passport pages…",
    notes: "Opening your notebook…",
    graph: "Mapping your knowledge…",
    session: "Preparing your study session…",
    quiz: "Preparing your questions…",
  },
  achievements: {
    levelUp: (level: number) => `Level ${level} unlocked`,
    streakMilestone: (days: number) => `${days}-day streak earned`,
    firstMock: "First mock stamped on your passport",
    courseComplete: "Course completed — congratulations",
  },
  /**
   * V8 — Canonical vocabulary. Import `COPY.terms.*` instead of hardcoding
   * concept names in headers, nav labels, empty states, and toasts.
   */
  terms: {
    raman: "Raman",
    mentor: "Raman Mentor",
    tutor: "Raman Tutor",
    classroom: "Classroom",
    examHub: "Exam Hub",
    journey: "Learning Journey",
    passport: "Academic Passport",
    locker: "Student Locker",
    notes: "Study Notes",
    progress: "Learning Progress",
    xp: "XP",
    streak: "Study Streak",
    mock: "Mock Test",
    pyq: "Previous Year Question",
    revision: "Revision",
    flashcards: "Flashcards",
    quiz: "Quiz",
    workspace: "Learning Workspace",
    identity: "Student Identity",
    session: "Study Session",
    attempt: "Attempt",
    performance: "Performance",
    accuracy: "Accuracy",
    readiness: "Readiness",
    percentile: "Percentile",
    analytics: "Analytics",
    library: "Mock Library",
    studio: "Mock Test Studio",
    quest: "Raman Quest",
    room: "Room",
    mastery: "Mastery",
    medal: "Medal",
  },
  quest: {
    tryAgain: "Try again",
    almostThere: "Almost there",
    oneMoreHint: "One more hint?",
    greatImprovement: "Great improvement",
    fasterEachTime: "You're getting faster",
    onwards: "Onwards",
    letsBegin: "Let's begin",
  },

} as const;

export type CopyKey = typeof COPY;
