// Universal Command Center registry.
// Static navigation + quick actions. Dynamic entries (weak topics, mission,
// recent items) are composed at render time in the palette component.

export type CommandGroupKey =
  | "suggested"
  | "context"
  | "actions"
  | "learning"
  | "concept"
  | "exam"
  | "student"
  | "raman"
  | "navigation"
  | "memory"
  | "recent";

export type CommandEntry = {
  id: string;
  label: string;
  hint?: string;
  keywords?: string[];
  group: CommandGroupKey;
  to?: string; // route
  search?: Record<string, string>;
  action?: string; // custom action key resolved in palette
  icon?: string; // lucide icon name
};

// Navigation targets — kept in one place so future modules plug in trivially.
export const NAV_ENTRIES: CommandEntry[] = [
  { id: "nav.dashboard", label: "Dashboard", group: "navigation", to: "/dashboard", icon: "LayoutDashboard", keywords: ["home", "today"] },
 { id: "nav.performance", label: "Performance", group: "navigation", to: "/performance", icon: "BarChart3", keywords: ["stats", "analytics"] },
  { id: "nav.progress", label: "Progress & Achievements", group: "navigation", to: "/progress", icon: "Trophy", keywords: ["xp", "level", "streak", "badges", "achievements", "heatmap"] },
  { id: "nav.planner", label: "Planner", group: "navigation", to: "/planner", icon: "Calendar", keywords: ["schedule", "plan"] },
  { id: "nav.pyqs", label: "PYQs", group: "navigation", to: "/pyqs", icon: "FileText", keywords: ["previous", "year", "questions"] },
  { id: "nav.notes", label: "Notes Studio", group: "learning", to: "/notes/workspace", icon: "NotebookPen", keywords: ["note", "writing"] },
  { id: "nav.quizzes", label: "Quizzes", group: "learning", to: "/quizzes", icon: "ListChecks" },
  { id: "nav.quizStudio", label: "Quiz Studio", group: "learning", to: "/ai/quiz-studio", icon: "Wand2" },
  { id: "nav.flashcards", label: "Flashcards", group: "learning", to: "/flashcards", icon: "Layers" },
  { id: "nav.flashcardsStudio", label: "Flashcards Studio", group: "learning", to: "/ai/flashcards-studio", icon: "Sparkles" },
  { id: "nav.mindmaps", label: "Mind Maps", group: "learning", to: "/mind-maps", icon: "Network" },
  { id: "nav.mocks", label: "Mock Tests", group: "learning", to: "/ai/mock-tests", icon: "Timer" },
  { id: "nav.library", label: "Library", group: "learning", to: "/library", icon: "Library" },
  { id: "nav.mistakes", label: "Mistake Book", group: "student", to: "/mistake-book", icon: "AlertCircle" },
  { id: "nav.bookmarks", label: "Bookmarks", group: "student", to: "/bookmarks", icon: "Bookmark" },
  { id: "nav.learningMap", label: "Learning Map", group: "student", to: "/learning-map", icon: "Map" },
  { id: "nav.timeline", label: "Study History", group: "student", to: "/timeline", icon: "History", keywords: ["history", "past"] },
  { id: "nav.journey", label: "Learning Journey", group: "student", to: "/journey", icon: "Sparkles", keywords: ["journal", "memory", "reflection", "milestones"] },
 { id: "nav.adminStudio", label: "Admin Studio", group: "student", to: "/admin/content/draft", icon: "ShieldCheck", keywords: ["admin", "operations", "platform"] },
  { id: "nav.contentOps", label: "Content Operations", group: "student", to: "/admin/content", icon: "Layers", keywords: ["cms", "editorial", "content", "review", "assets"] },
  { id: "nav.adminNotifications", label: "Exam Updates (Admin)", group: "student", to: "/admin/analytics/notifications", icon: "Bell", keywords: ["notifications", "publish", "vacancies", "admin"] },
  { id: "nav.career", label: "Career Intelligence", group: "navigation", to: "/career", icon: "Bell", keywords: ["notifications", "vacancy", "admit", "result", "cutoff", "counselling", "exam"] },
  { id: "nav.weekly", label: "Weekly Report", group: "student", to: "/weekly-report", icon: "TrendingUp" },
  { id: "nav.compete", label: "Compete", group: "student", to: "/compete", icon: "Trophy" },
  { id: "nav.achievements", label: "Achievements", group: "student", to: "/achievements", icon: "Award" },
  { id: "nav.examStudio", label: "Exam Studio", group: "exam", to: "/exam-studio", icon: "GraduationCap" },
  { id: "nav.raman", label: "Raman Workspace", group: "raman", to: "/raman", icon: "Bot", keywords: ["chat", "ai", "tutor", "help", "workspace"] },
  { id: "nav.askRaman", label: "Ask Raman", group: "raman", to: "/ask-raman", icon: "MessageCircleQuestion", keywords: ["doubt", "question", "solve", "help", "chat"] },
  { id: "nav.profile", label: "Profile", group: "navigation", to: "/profile", icon: "User" },
  { id: "nav.notifPrefs", label: "Notification Preferences", group: "navigation", to: "/settings/notifications", icon: "Bell", keywords: ["settings", "reminders", "email", "push", "quiet"] },
  { id: "nav.changelog", label: "What's new", group: "navigation", to: "/changelog", icon: "Sparkles", keywords: ["release", "updates", "changelog"] },
  { id: "nav.adminFeedback", label: "Feedback Inbox (Admin)", group: "student", to: "/admin/analytics/feedback", icon: "MessageSquare", keywords: ["admin", "bugs", "reports", "feature", "requests"] },
];

// Quick actions — execute immediately.
export const ACTION_ENTRIES: CommandEntry[] = [
  { id: "act.startMission", label: "Start today's mission", group: "actions", action: "start-mission", icon: "Rocket", keywords: ["today", "mission", "focus"] },
  { id: "act.resumeFocus", label: "Resume Focus Mode", group: "actions", action: "resume-focus", icon: "Focus", keywords: ["continue", "focus"] },
  { id: "act.newNote", label: "Create note", group: "actions", to: "/notes/workspace", icon: "Plus" },
  { id: "act.newQuiz", label: "Generate quiz", group: "actions", to: "/ai/quiz-generator", icon: "Wand2" },
  { id: "act.newFlashcards", label: "Generate flashcards", group: "actions", to: "/ai/flashcards-studio", icon: "Layers" },
  { id: "act.newMindmap", label: "Generate mind map", group: "actions", to: "/mind-maps", icon: "Network" },
  { id: "act.startMock", label: "Start mock test", group: "actions", to: "/ai/mock-tests", icon: "Timer" },
  { id: "act.startPyq", label: "Start PYQ session", group: "actions", to: "/pyqs", icon: "FileText" },
  { id: "act.openRevision", label: "Open revision queue", group: "actions", to: "/performance", search: { tab: "revision" }, icon: "RefreshCw" },
];

export const ALL_STATIC_ENTRIES: CommandEntry[] = [...ACTION_ENTRIES, ...NAV_ENTRIES];

// Very light NL intent map — real matching relies on cmdk's fuzzy filter over
// label + keywords. This just injects extra keywords for common phrasing.
export function expandQueryKeywords(q: string): string {
  const s = q.toLowerCase();
  const extras: string[] = [];
  if (/(weak|struggl|bad at)/.test(s)) extras.push("weak topics performance");
  if (/(strong|good at|best)/.test(s)) extras.push("strong topics performance");
  if (/(revis|review)/.test(s)) extras.push("revision");
  if (/(mission|today|next)/.test(s)) extras.push("mission focus");
  if (/(continue|resume|last)/.test(s)) extras.push("resume focus mission");
  if (/(explain|why|how|what)/.test(s)) extras.push("ask raman");
  if (/(mistake|wrong)/.test(s)) extras.push("mistake book");
  return extras.length ? `${q} ${extras.join(" ")}` : q;
}

const RECENT_KEY = "anusandhan.command.recent.v1";
const PIN_KEY = "anusandhan.command.pinned.v1";

export function readRecent(): string[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function pushRecent(id: string) {
  if (typeof window === "undefined") return;
  const list = readRecent().filter((x) => x !== id);
  list.unshift(id);
  localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 8)));
}

export function readPinned(): string[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(PIN_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function togglePinned(id: string) {
  if (typeof window === "undefined") return;
  const list = readPinned();
  const next = list.includes(id) ? list.filter((x) => x !== id) : [id, ...list].slice(0, 8);
  localStorage.setItem(PIN_KEY, JSON.stringify(next));
}
