// Client-side gamification engine (localStorage + Cloud KV mirror).
// Does NOT touch existing DB-driven XP — overlays additional activity tracking.
import { kvSetAuto } from "@/lib/persistence/cloud-kv";

export type ActivityKind =
  | "quiz_complete" | "note_create" | "flashcard_study" | "mindmap_create"
  | "infographic_create" | "planner_task" | "daily_login" | "daily_challenge";

export const XP_AWARDS: Record<ActivityKind, number> = {
  quiz_complete: 50,
  note_create: 30,
  flashcard_study: 15,
  mindmap_create: 40,
  infographic_create: 40,
  planner_task: 20,
  daily_login: 10,
  daily_challenge: 60,
};

export type AchievementKey =
  | "first_quiz" | "first_notes" | "first_flashcards" | "first_mindmap"
  | "first_infographic" | "streak_7" | "streak_30" | "quiz_100"
  | "quiz_master" | "study_champion" | "ai_explorer" | "fast_learner"
  | "perfect_score" | "early_bird" | "night_owl" | "marathon"
  | "consistency_king" | "subject_expert" | "knowledge_collector" | "top_performer";

export type Achievement = {
  key: AchievementKey;
  name: string;
  desc: string;
  icon: string;
  tier: "bronze" | "silver" | "gold" | "platinum";
  goal: number;
  metric: string;
};

export const ACHIEVEMENTS: Achievement[] = [
  { key: "first_quiz", name: "First Quiz", desc: "Complete your first quiz", icon: "🎯", tier: "bronze", goal: 1, metric: "quizzes" },
  { key: "first_notes", name: "First Notes", desc: "Generate your first note", icon: "📝", tier: "bronze", goal: 1, metric: "notes" },
  { key: "first_flashcards", name: "First Flashcards", desc: "Study your first deck", icon: "🃏", tier: "bronze", goal: 1, metric: "flashcards" },
  { key: "first_mindmap", name: "First Mind Map", desc: "Build your first mind map", icon: "🧠", tier: "bronze", goal: 1, metric: "mindmaps" },
  { key: "first_infographic", name: "First Infographic", desc: "Design your first infographic", icon: "📊", tier: "bronze", goal: 1, metric: "infographics" },
  { key: "streak_7", name: "7-Day Streak", desc: "Study 7 days in a row", icon: "🔥", tier: "silver", goal: 7, metric: "streak" },
  { key: "streak_30", name: "30-Day Streak", desc: "Study 30 days in a row", icon: "🔥", tier: "gold", goal: 30, metric: "streak" },
  { key: "quiz_100", name: "100 Quizzes", desc: "Complete 100 quizzes", icon: "💯", tier: "gold", goal: 100, metric: "quizzes" },
  { key: "quiz_master", name: "Quiz Master", desc: "Score 90%+ on 10 quizzes", icon: "👑", tier: "gold", goal: 10, metric: "high_scores" },
  { key: "study_champion", name: "Study Champion", desc: "Log 50 study hours", icon: "🏆", tier: "gold", goal: 50, metric: "hours" },
  { key: "ai_explorer", name: "AI Explorer", desc: "Use 5 AI tools", icon: "🤖", tier: "silver", goal: 5, metric: "ai_tools" },
  { key: "fast_learner", name: "Fast Learner", desc: "Earn 500 XP in one day", icon: "⚡", tier: "silver", goal: 500, metric: "day_xp" },
  { key: "perfect_score", name: "Perfect Score", desc: "Get 100% on any quiz", icon: "✨", tier: "gold", goal: 1, metric: "perfects" },
  { key: "early_bird", name: "Early Bird", desc: "Study before 7am", icon: "🌅", tier: "silver", goal: 1, metric: "early" },
  { key: "night_owl", name: "Night Owl", desc: "Study after 11pm", icon: "🦉", tier: "silver", goal: 1, metric: "late" },
  { key: "marathon", name: "Marathon Session", desc: "Study 3 hours straight", icon: "🏃", tier: "gold", goal: 1, metric: "marathon" },
  { key: "consistency_king", name: "Consistency King", desc: "Study every day for 14 days", icon: "📅", tier: "gold", goal: 14, metric: "streak" },
  { key: "subject_expert", name: "Subject Expert", desc: "Master one subject", icon: "🎓", tier: "platinum", goal: 1, metric: "mastered" },
  { key: "knowledge_collector", name: "Knowledge Collector", desc: "Create 50 notes", icon: "📚", tier: "gold", goal: 50, metric: "notes" },
  { key: "top_performer", name: "Top Performer", desc: "Reach top 10 leaderboard", icon: "🥇", tier: "platinum", goal: 1, metric: "rank_top10" },
];

export const TIER_STYLES: Record<Achievement["tier"], { ring: string; bg: string; text: string }> = {
  bronze: { ring: "ring-orange-300", bg: "from-orange-100 to-amber-50", text: "text-orange-700" },
  silver: { ring: "ring-slate-300", bg: "from-slate-100 to-zinc-50", text: "text-slate-700" },
  gold: { ring: "ring-amber-400", bg: "from-amber-100 to-yellow-50", text: "text-amber-700" },
  platinum: { ring: "ring-violet-400", bg: "from-violet-100 to-fuchsia-50", text: "text-violet-700" },
};

// Level curve: ~100 levels, progressively more XP per level
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(50 * Math.pow(level - 1, 2) + 50 * (level - 1));
}
export function levelForXp(xp: number): number {
  for (let l = 1; l <= 100; l++) {
    if (xpForLevel(l + 1) > xp) return l;
  }
  return 100;
}

export type GameState = {
  xp: number;
  totals: Record<string, number>;
  lastLogin: string | null;
  streak: number;
  longestStreak: number;
  history: { d: string; xp: number }[];
  daysStudied: string[];
  unlocked: AchievementKey[];
  freezeUsed: boolean;
  challengesDone: Record<string, string[]>; // dateKey -> challengeIds
};

const LS = "anusandhan.gamification.v1";

const empty: GameState = {
  xp: 0, totals: {}, lastLogin: null, streak: 0, longestStreak: 0,
  history: [], daysStudied: [], unlocked: [], freezeUsed: false, challengesDone: {},
};

export function loadGame(): GameState {
  if (typeof window === "undefined") return empty;
  try { return { ...empty, ...JSON.parse(localStorage.getItem(LS) || "{}") }; }
  catch { return empty; }
}
export function saveGame(s: GameState) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS, JSON.stringify(s));
  kvSetAuto("gamification", "state", s);
}

const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);

export function recordLogin(s: GameState): { s: GameState; gained: number } {
  const today = dayKey();
  if (s.lastLogin === today) return { s, gained: 0 };
  const yesterday = dayKey(new Date(Date.now() - 86400_000));
  const streak = s.lastLogin === yesterday ? s.streak + 1 : 1;
  const next: GameState = {
    ...s,
    xp: s.xp + XP_AWARDS.daily_login,
    lastLogin: today,
    streak,
    longestStreak: Math.max(s.longestStreak, streak),
    daysStudied: Array.from(new Set([...s.daysStudied, today])),
    history: [...s.history.slice(-365), { d: today, xp: s.xp + XP_AWARDS.daily_login }],
  };
  return { s: next, gained: XP_AWARDS.daily_login };
}

export function recordActivity(s: GameState, kind: ActivityKind, metric?: string): { s: GameState; gained: number } {
  const gained = XP_AWARDS[kind];
  const today = dayKey();
  const totals = { ...s.totals };
  if (metric) totals[metric] = (totals[metric] || 0) + 1;
  return {
    s: {
      ...s,
      xp: s.xp + gained,
      totals,
      daysStudied: Array.from(new Set([...s.daysStudied, today])),
      history: [...s.history.slice(-365), { d: today, xp: s.xp + gained }],
    },
    gained,
  };
}

export function checkAchievements(s: GameState): { s: GameState; newly: Achievement[] } {
  const newly: Achievement[] = [];
  const unlocked = new Set(s.unlocked);
  for (const a of ACHIEVEMENTS) {
    if (unlocked.has(a.key)) continue;
    let cur = 0;
    if (a.metric === "streak") cur = s.streak;
    else cur = s.totals[a.metric] || 0;
    if (cur >= a.goal) {
      unlocked.add(a.key);
      newly.push(a);
    }
  }
  return { s: { ...s, unlocked: Array.from(unlocked) }, newly };
}

export type Challenge = { id: string; title: string; xp: number; goal: number; metric: string; icon: string };

export const DAILY_CHALLENGES: Challenge[] = [
  { id: "d_quiz", title: "Complete 1 quiz", xp: 50, goal: 1, metric: "quizzes", icon: "🎯" },
  { id: "d_note", title: "Create 1 note", xp: 30, goal: 1, metric: "notes", icon: "📝" },
  { id: "d_flash", title: "Review 20 flashcards", xp: 40, goal: 20, metric: "flash_reviewed", icon: "🃏" },
  { id: "d_time", title: "Study 30 minutes", xp: 60, goal: 30, metric: "minutes", icon: "⏱" },
  { id: "d_mind", title: "Create 1 mind map", xp: 40, goal: 1, metric: "mindmaps", icon: "🧠" },
  { id: "d_info", title: "Create 1 infographic", xp: 40, goal: 1, metric: "infographics", icon: "📊" },
  { id: "d_plan", title: "Finish 1 planner task", xp: 30, goal: 1, metric: "planner_tasks", icon: "✅" },
  { id: "d_bonus", title: "Earn 100 bonus XP", xp: 50, goal: 100, metric: "day_xp", icon: "✨" },
];

export const WEEKLY_CHALLENGES: Challenge[] = [
  { id: "w_quiz10", title: "Complete 10 quizzes", xp: 300, goal: 10, metric: "week_quizzes", icon: "🎯" },
  { id: "w_xp1k", title: "Earn 1,000 XP", xp: 400, goal: 1000, metric: "week_xp", icon: "⚡" },
  { id: "w_sub5", title: "Study 5 subjects", xp: 250, goal: 5, metric: "week_subjects", icon: "📚" },
  { id: "w_rev", title: "Finish revision goals", xp: 350, goal: 1, metric: "week_revision", icon: "🏁" },
];
