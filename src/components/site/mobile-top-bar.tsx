import { Link, useLocation } from "@tanstack/react-router";
import { Bell, Search, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useUniversalSearch, UniversalSearch } from "./universal-search";

const TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/profile": "Profile",
  "/gamification": "Progress",
  "/ai/nova": "Raman AI",
  "/ai/tutor": "AI Tutor",
  "/ai/notes": "AI Notes",
  "/ai/quiz-studio": "Quiz Studio",
  "/ai/flashcards-studio": "Flashcards",
  "/ai/mock-tests": "Mock Tests",
  "/ai/study-planner": "Study Planner",
  "/ai/mind-maps": "Mind Maps",
  "/ai/infographics": "Infographics",
  "/ai/doubt-solver": "Doubt Solver",
  "/mentor": "Raman Mentor",
  "/quizzes": "Quizzes",
  "/flashcards": "Flashcards",
  "/notes": "Notes",
  "/bookmarks": "Bookmarks",
  "/certificates": "Certificates",
  "/leaderboard": "Leaderboard",
  "/achievements": "Achievements",
  "/badges": "Badges",
  "/challenges": "Challenges",
  "/compete": "Compete",
  "/analytics": "Analytics",
  "/admin": "Admin",
};

function titleFor(pathname: string): string {
  if (TITLES[pathname]) return TITLES[pathname];
  const match = Object.keys(TITLES)
    .filter((k) => pathname.startsWith(k + "/"))
    .sort((a, b) => b.length - a.length)[0];
  return match ? TITLES[match] : "Anusandhan";
}

export function MobileTopBar() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const search = useUniversalSearch();
  const initial = (user?.user_metadata?.full_name?.[0] || user?.email?.[0] || "U").toUpperCase();
  const title = titleFor(pathname);

  return (
    <>
      <header className="lg:hidden sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border/60 pt-[env(safe-area-inset-top)]">
        <div className="px-2 h-14 grid grid-cols-[minmax(96px,1fr)_auto_minmax(96px,1fr)] items-center gap-2">
          {/* Left slot: logo (always routes home) */}
          <div className="flex items-center justify-start">
            <Link
              to="/dashboard"
              className="h-11 px-1 grid place-items-center rounded-2xl active:scale-95 transition"
              aria-label="Anusandhan dashboard"
            >
              <div className="size-9 rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 grid place-items-center text-white shadow-md shadow-indigo-500/30">
                <Sparkles className="size-[18px]" />
              </div>
            </Link>
          </div>
          {/* Center slot: optically centered title */}
          <h1 className="min-w-0 truncate text-center font-heading text-base font-bold px-1">
            {title}
          </h1>
          {/* Right slot: actions */}
          <div className="flex items-center justify-end gap-0.5">
            <button
              onClick={() => search.setOpen(true)}
              className="size-11 grid place-items-center rounded-full hover:bg-muted active:scale-95 transition"
              aria-label="Search"
            >
              <Search className="size-[18px]" />
            </button>
            <button
              className="size-11 grid place-items-center rounded-full hover:bg-muted active:scale-95 transition relative"
              aria-label="Notifications"
            >
              <Bell className="size-[18px]" />
            </button>
            <Link
              to="/profile"
              className="size-11 grid place-items-center rounded-full active:scale-95 transition"
              aria-label="Profile"
            >
              <span className="size-9 rounded-full bg-gradient-to-br from-blue-500 to-violet-600 text-white grid place-items-center font-bold text-sm shadow-md shadow-indigo-500/30">
                {initial}
              </span>
            </Link>
          </div>
        </div>
      </header>
      <UniversalSearch open={search.open} onClose={() => search.setOpen(false)} />
    </>
  );
}
