// Anusandhan Signature AI Learning System (Phase 5)
// Placeholder intelligence layer wired to localStorage. All functions are
// deterministic stubs designed to be replaced by GPT-5.5 Responses API
// without changing any UI surface.

export type Placeholder<T> = T & { __placeholder: true };

const safeParse = <T,>(key: string, fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

export interface WeeklySummary {
  hoursStudied: number;
  testsTaken: number;
  notesCreated: number;
  flashcardsReviewed: number;
  xpEarned: number;
  improvement: number; // percentage vs last week
}

export interface MentorSnapshot {
  weekly: WeeklySummary;
  strongestSubject: string;
  weakestSubject: string;
  strongestChapter: string;
  weakestChapter: string;
  mostImprovedTopic: string;
  forgottenTopics: string[];
  consistency: number; // 0-100
  dailyRecommendation: string;
  weeklyGoals: string[];
  motivation: string;
  revisionPriority: string[];
  suggestedMockTest: string;
  suggestedFlashcards: string;
  suggestedNotes: string;
  suggestedMindMap: string;
  suggestedInfographic: string;
  suggestedQuiz: string;
}

const SUBJECTS = ["Physics", "Chemistry", "Mathematics", "Biology", "English", "Reasoning"];
const CHAPTERS = ["Kinematics", "Thermodynamics", "Organic Chemistry", "Algebra", "Cell Biology", "Vectors"];
const TOPICS = ["Newton's Laws", "Mole Concept", "Quadratic Equations", "Photosynthesis", "Probability", "Coordination Compounds"];

export function getMentorSnapshot(): MentorSnapshot {
  const attempts = safeParse<any[]>("anusandhan.mockAttempts", []);
  const tests = attempts.length;
  return {
    weekly: {
      hoursStudied: 12 + tests * 0.5,
      testsTaken: tests,
      notesCreated: safeParse<any[]>("anusandhan.aiNotes", []).length,
      flashcardsReviewed: 48,
      xpEarned: 1240 + tests * 25,
      improvement: 18,
    },
    strongestSubject: SUBJECTS[0],
    weakestSubject: SUBJECTS[2],
    strongestChapter: CHAPTERS[0],
    weakestChapter: CHAPTERS[2],
    mostImprovedTopic: TOPICS[3],
    forgottenTopics: [TOPICS[1], TOPICS[4]],
    consistency: 72,
    dailyRecommendation: "Spend 45 min on Organic Chemistry revision and take a 20-question quiz.",
    weeklyGoals: [
      "Complete 3 mock tests",
      "Review 100 flashcards",
      "Master Mole Concept",
      "Score 80%+ in next Physics quiz",
    ],
    motivation: "Discipline beats motivation. Your consistency is showing — keep the streak alive!",
    revisionPriority: [TOPICS[1], TOPICS[4], TOPICS[2]],
    suggestedMockTest: "JEE Main Full Mock — 90 min",
    suggestedFlashcards: "Organic Reactions — 40 cards",
    suggestedNotes: "Thermodynamics — Detailed Notes",
    suggestedMindMap: "Cell Biology — Classic Tree",
    suggestedInfographic: "Periodic Trends — Visual Sheet",
    suggestedQuiz: "Quadratic Equations — 15 MCQs",
  };
}

export interface RecoveryPack {
  notes: string;
  flashcards: string;
  mindMap: string;
  infographic: string;
  quiz: string;
  studyPlan: string;
  wrongCollection: string;
  formulaSheet: string;
  revisionSheet: string;
  memoryTricks: string[];
  importantFacts: string[];
  commonMistakes: string[];
  similarQuestions: string[];
}

export function buildRecoveryPack(testTitle = "Last Mock Test"): RecoveryPack {
  return {
    notes: `Personalized notes for ${testTitle}`,
    flashcards: "24 weak-topic flashcards generated",
    mindMap: "Concept mind map ready",
    infographic: "Visual summary ready",
    quiz: "Targeted 15-question quiz",
    studyPlan: "7-day recovery plan",
    wrongCollection: "All wrong questions grouped by topic",
    formulaSheet: "Key formulas extracted",
    revisionSheet: "1-page cheat sheet",
    memoryTricks: ["Mnemonic for trigonometric identities", "Acronym for periodic trends", "Story for Newton's laws"],
    importantFacts: ["SI unit conversions", "Avogadro's number", "Common derivatives"],
    commonMistakes: ["Sign errors in kinematics", "Mole/mass confusion", "Skipping units"],
    similarQuestions: ["Q similar to #4", "Q similar to #11", "Q similar to #18"],
  };
}

export interface RevisionPackOneClick {
  items: { kind: string; title: string; route: string; cta: string }[];
}

export function oneClickRevisionPack(topic = "Selected Chapter"): RevisionPackOneClick {
  return {
    items: [
      { kind: "Notes", title: `${topic} — Notes`, route: "/notes/workspace", cta: "Open Notes" },
      { kind: "Flashcards", title: `${topic} — Flashcards`, route: "/ai/flashcards-studio", cta: "Study Cards" },
      { kind: "Mind Map", title: `${topic} — Mind Map`, route: "/mind-maps", cta: "View Map" },
      { kind: "Infographic", title: `${topic} — Visual Sheet`, route: "/infographics", cta: "View Sheet" },
      { kind: "Quiz", title: `${topic} — Quick Quiz`, route: "/ai/quiz-studio", cta: "Take Quiz" },
      { kind: "Formula Sheet", title: `${topic} — Formulas`, route: "/notes/workspace", cta: "Open" },
      { kind: "Cheat Sheet", title: `${topic} — Cheat Sheet`, route: "/notes/workspace", cta: "Open" },
      { kind: "Revision Planner", title: `${topic} — 3-Day Plan`, route: "/ai/study-planner", cta: "Open Plan" },
      { kind: "Practice", title: `${topic} — Practice Set`, route: "/ai/quiz-studio", cta: "Practice" },
      { kind: "Mini Mock", title: `${topic} — 20Q Mock`, route: "/ai/mock-tests", cta: "Start" },
    ],
  };
}

export interface ExamReplayEvent {
  qIndex: number;
  topic: string;
  timeSec: number;
  status: "answered" | "skipped" | "changed" | "guessed" | "tooFast" | "tooSlow";
  confidence: number; // 0-100
}

export function buildExamReplay(): { events: ExamReplayEvent[]; focus: number; stress: number; strategy: string[] } {
  const events: ExamReplayEvent[] = Array.from({ length: 20 }, (_, i) => {
    const t = 20 + Math.round(Math.sin(i) * 30 + i * 5);
    const statuses = ["answered", "answered", "tooFast", "tooSlow", "changed", "skipped", "guessed"] as const;
    return {
      qIndex: i + 1,
      topic: TOPICS[i % TOPICS.length],
      timeSec: Math.max(8, t),
      status: statuses[i % statuses.length],
      confidence: 40 + ((i * 7) % 60),
    };
  });
  return {
    events,
    focus: 78,
    stress: 32,
    strategy: [
      "Attempt easy questions first (Q1-Q8)",
      "Skip and return to questions over 90s",
      "Avoid changing answers more than once",
      "Reserve last 10 min for review",
    ],
  };
}

export interface ReadinessScores {
  examReadiness: number;
  confidence: number;
  consistency: number;
  conceptMastery: number;
  revisionCompletion: number;
  learningEfficiency: number;
  focus: number;
  speed: number;
  accuracy: number;
  memoryStrength: number;
}

export function getReadinessScores(): ReadinessScores {
  return {
    examReadiness: 72,
    confidence: 68,
    consistency: 81,
    conceptMastery: 74,
    revisionCompletion: 60,
    learningEfficiency: 77,
    focus: 70,
    speed: 65,
    accuracy: 79,
    memoryStrength: 66,
  };
}

export interface JourneyMilestone {
  date: string;
  title: string;
  description: string;
  kind: "login" | "quiz" | "mock" | "streak" | "achievement" | "certificate" | "xp" | "subject" | "hours" | "revision" | "milestone";
}

export function getLearningJourney(): JourneyMilestone[] {
  const today = new Date();
  const d = (n: number) => new Date(today.getTime() - n * 86400000).toISOString().slice(0, 10);
  return [
    { date: d(60), title: "First Login", description: "Welcome to Anusandhan", kind: "login" },
    { date: d(58), title: "First Quiz", description: "Completed your first quiz", kind: "quiz" },
    { date: d(45), title: "First Mock Test", description: "Took JEE Mini Mock", kind: "mock" },
    { date: d(30), title: "7-Day Streak", description: "Studied 7 days in a row", kind: "streak" },
    { date: d(25), title: "Achievement Unlocked", description: "Speed Master badge earned", kind: "achievement" },
    { date: d(20), title: "Level 5 Reached", description: "1500 XP milestone", kind: "xp" },
    { date: d(15), title: "Certificate Earned", description: "Mechanics Mastery", kind: "certificate" },
    { date: d(10), title: "100 Hours Studied", description: "Major milestone", kind: "hours" },
    { date: d(5), title: "Revision Marathon", description: "All weak topics reviewed", kind: "revision" },
    { date: d(0), title: "Today", description: "Keep the momentum going", kind: "milestone" },
  ];
}

export interface StudyDNA {
  learningStyle: string;
  preferredStudyTime: string;
  fastestSubject: string;
  slowestSubject: string;
  visualLearnerScore: number;
  revisionFrequency: string;
  consistencyPattern: string;
  strongConcepts: string[];
  weakConcepts: string[];
  preferences: string[];
}

export function getStudyDNA(): StudyDNA {
  return {
    learningStyle: "Visual + Practice-driven",
    preferredStudyTime: "Evenings (6 PM – 9 PM)",
    fastestSubject: "Physics",
    slowestSubject: "Organic Chemistry",
    visualLearnerScore: 82,
    revisionFrequency: "Every 3 days",
    consistencyPattern: "5 strong days, 2 light days",
    strongConcepts: ["Kinematics", "Algebra", "Cell Biology"],
    weakConcepts: ["Organic Reactions", "Probability", "Coordination Compounds"],
    preferences: ["Short bursts", "Mind maps", "Spaced repetition", "Mock tests on weekends"],
  };
}

export interface MotivationData {
  dailyQuote: string;
  weeklyGoal: string;
  currentStreak: number;
  nextMilestone: string;
  recentAchievement: string;
  xpNeeded: number;
  suggestedChallenge: string;
  studyReminder: string;
  encouragement: string[];
}

export function getMotivation(): MotivationData {
  return {
    dailyQuote: '"Success is the sum of small efforts repeated day in and day out." — Robert Collier',
    weeklyGoal: "Complete 3 mock tests + 100 flashcards",
    currentStreak: 7,
    nextMilestone: "Level 6 (in 320 XP)",
    recentAchievement: "Accuracy Master",
    xpNeeded: 320,
    suggestedChallenge: "Score 85%+ in next Math quiz",
    studyReminder: "You usually study at 7 PM — set up today's session now.",
    encouragement: [
      "You improved 18% this week. Keep going!",
      "Your consistency puts you in the top 20% of learners.",
      "Two weak topics away from a perfect streak.",
    ],
  };
}

export interface CareerRoadmap {
  career: string;
  exams: string[];
  skills: string[];
  studyPlan: string;
  colleges: string[];
  scholarships: string[];
}

export function getCareerSuggestions(): CareerRoadmap[] {
  return [
    {
      career: "Engineer (IIT/NIT)",
      exams: ["JEE Main", "JEE Advanced", "BITSAT"],
      skills: ["Calculus", "Mechanics", "Programming basics"],
      studyPlan: "12-month structured prep with weekly mocks",
      colleges: ["IIT Bombay", "IIT Delhi", "NIT Trichy"],
      scholarships: ["KVPY", "NTSE", "INSPIRE"],
    },
    {
      career: "Doctor",
      exams: ["NEET UG", "AIIMS"],
      skills: ["Biology fundamentals", "Memorization", "Diagram practice"],
      studyPlan: "Daily Biology + alternate Physics/Chem",
      colleges: ["AIIMS Delhi", "JIPMER", "MAMC"],
      scholarships: ["Central Sector", "PM Scholarship"],
    },
    {
      career: "Civil Services",
      exams: ["UPSC CSE", "State PCS"],
      skills: ["Essay writing", "Current affairs", "Analytical reasoning"],
      studyPlan: "GS foundation + optional + answer writing",
      colleges: ["LBSNAA"],
      scholarships: ["Various state schemes"],
    },
  ];
}

export interface ParentReport {
  studyHours: number;
  quizAverage: number;
  mockAverage: number;
  weeklyProgress: number;
  attendance: number;
  achievements: number;
  revisionCompletion: number;
  strengths: string[];
  weaknesses: string[];
}

export function getParentReport(): ParentReport {
  return {
    studyHours: 28,
    quizAverage: 76,
    mockAverage: 68,
    weeklyProgress: 18,
    attendance: 92,
    achievements: 6,
    revisionCompletion: 74,
    strengths: ["Physics", "Algebra", "Consistency"],
    weaknesses: ["Organic Chemistry", "Time management"],
  };
}

export interface TeacherInsight {
  studentProgress: number;
  weakTopics: string[];
  classAverage: number;
  performance: { subject: string; score: number }[];
  assignments: { title: string; status: string }[];
  recommendations: string[];
}

export function getTeacherInsight(): TeacherInsight {
  return {
    studentProgress: 72,
    weakTopics: ["Organic Reactions", "Probability"],
    classAverage: 68,
    performance: SUBJECTS.slice(0, 4).map((s, i) => ({ subject: s, score: 60 + i * 7 })),
    assignments: [
      { title: "Mechanics Worksheet", status: "Completed" },
      { title: "Mole Concept Practice", status: "Pending" },
      { title: "Algebra DPP-3", status: "Completed" },
    ],
    recommendations: [
      "Assign extra Organic Chemistry practice",
      "Schedule a remedial session on probability",
      "Encourage one extra mock test per week",
    ],
  };
}
