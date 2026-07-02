// Onboarding shape shared by wizard + gate. Extensible on purpose — the
// Learning Engine (Phase C) will layer inferred fields on top of this seed.

export type LearningStyle = "visual" | "reading" | "practice" | "mixed";
export type PreferredTime =
  | "early_morning"
  | "morning"
  | "afternoon"
  | "evening"
  | "night";
export type PrimaryGoal =
  | "exam_prep"
  | "college"
  | "skill"
  | "revision"
  | "curiosity";
export type LearnerLevel = "school" | "college" | "other";

export type AcademicProfile = {
  age?: number;
  country?: string;
  institution?: string;
  level?: LearnerLevel;
  class_or_degree?: string;
  course?: string;
  board_or_university?: string;
  exam?: string;
  target_year?: number;
};

export type LearningPreferences = {
  language?: string;
  daily_study_hours?: number;
  preferred_time?: PreferredTime;
  learning_style?: LearningStyle;
  primary_goal?: PrimaryGoal;
};

export type LearnerProfile = {
  academic?: AcademicProfile;
  preferences?: LearningPreferences;
  meta?: { version: number; updated_at: string };
};

export const LANGUAGES = [
  "English",
  "Hindi",
  "Hinglish",
  "Bengali",
  "Tamil",
  "Telugu",
  "Marathi",
  "Gujarati",
  "Kannada",
  "Malayalam",
  "Punjabi",
  "Urdu",
  "Other",
];

export const EXAMS = [
  "JEE (Main/Advanced)",
  "NEET",
  "UPSC",
  "GATE",
  "SSC",
  "CAT",
  "CLAT",
  "CUET",
  "Board Exams",
  "College Semesters",
  "None / Just learning",
];

export const COUNTRIES = [
  "India",
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "UAE",
  "Singapore",
  "Nepal",
  "Bangladesh",
  "Sri Lanka",
  "Other",
];

export const LEARNING_STYLES: { id: LearningStyle; label: string; desc: string; emoji: string }[] = [
  { id: "visual", label: "Visual", desc: "Mind maps, diagrams, infographics", emoji: "🎨" },
  { id: "reading", label: "Reading", desc: "Detailed notes and long-form explanations", emoji: "📖" },
  { id: "practice", label: "Practice", desc: "Quizzes, mocks, flashcards, doing > reading", emoji: "🎯" },
  { id: "mixed", label: "Mixed", desc: "A little of everything — Raman picks the best fit", emoji: "✨" },
];

export const PREFERRED_TIMES: { id: PreferredTime; label: string; emoji: string }[] = [
  { id: "early_morning", label: "Early morning", emoji: "🌅" },
  { id: "morning", label: "Morning", emoji: "☀️" },
  { id: "afternoon", label: "Afternoon", emoji: "🌤" },
  { id: "evening", label: "Evening", emoji: "🌆" },
  { id: "night", label: "Night owl", emoji: "🌙" },
];

export const PRIMARY_GOALS: { id: PrimaryGoal; label: string; desc: string; emoji: string }[] = [
  { id: "exam_prep", label: "Exam preparation", desc: "Targeting a competitive or board exam", emoji: "🏆" },
  { id: "college", label: "College coursework", desc: "Semesters, assignments, viva prep", emoji: "🎓" },
  { id: "skill", label: "Skill development", desc: "Learning something new for growth", emoji: "🚀" },
  { id: "revision", label: "Revision", desc: "Refreshing what I already know", emoji: "🔁" },
  { id: "curiosity", label: "Just curious", desc: "Exploring topics for fun", emoji: "💡" },
];

export const PERSONALIZATION_UNLOCKS = [
  { emoji: "🎯", label: "Daily Study Mission" },
  { emoji: "🧭", label: "AI Mentor" },
  { emoji: "🔥", label: "Daily Challenges" },
  { emoji: "📊", label: "Quiz Difficulty" },
  { emoji: "🔁", label: "Revision Schedule" },
  { emoji: "🃏", label: "Flashcards" },
  { emoji: "📅", label: "Study Planner" },
  { emoji: "✨", label: "Recommendations" },
  { emoji: "💬", label: "Tutor Responses" },
];

export const ONBOARDING_TOTAL_STEPS = 4;
