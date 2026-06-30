import { Link, useLocation } from "@tanstack/react-router";
import { Home, Sparkles, BookOpenCheck, TrendingUp, User, GraduationCap } from "lucide-react";
import { useState } from "react";
import { StudySheet } from "./study-sheet";

const tabs = [
  { to: "/dashboard", label: "Home", icon: Home },
  { to: "/ai/nova", label: "Tutor", icon: Sparkles },
  { to: "__study__", label: "Study", icon: BookOpenCheck },
  { to: "/gamification", label: "Progress", icon: TrendingUp },
  { to: "/profile", label: "Profile", icon: User },
] as const;

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const [studyOpen, setStudyOpen] = useState(false);

  const isActive = (to: string) => {
    if (to === "__study__") {
      return (
        pathname.startsWith("/ai/notes") ||
        pathname.startsWith("/ai/quiz") ||
        pathname.startsWith("/ai/flashcards") ||
        pathname.startsWith("/ai/mock") ||
        pathname.startsWith("/ai/study-planner") ||
        pathname.startsWith("/ai/mind-maps") ||
        pathname.startsWith("/ai/infographics") ||
        pathname.startsWith("/ai/doubt-solver") ||
        pathname.startsWith("/quizzes") ||
        pathname.startsWith("/flashcards") ||
        pathname.startsWith("/notes")
      );
    }
    return pathname === to || pathname.startsWith(to + "/");
  };

  return (
    <>
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 pb-[env(safe-area-inset-bottom)] pointer-events-none"
        aria-label="Primary"
      >
        <div className="mx-auto max-w-md px-3 pb-3 pt-2 pointer-events-none">
          <div className="pointer-events-auto rounded-[28px] border border-white/40 dark:border-white/10 bg-white/70 dark:bg-zinc-900/70 backdrop-blur-2xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] px-1.5 py-1.5 flex items-center justify-between">
            {tabs.map((t) => {
              const active = isActive(t.to);
              const Icon = t.icon;
              const className = `relative flex flex-col items-center justify-center gap-0.5 min-w-[56px] h-12 rounded-2xl px-2 transition-all duration-300 ${
                active
                  ? "bg-gradient-to-br from-blue-500 to-violet-600 text-white shadow-md shadow-indigo-500/30 scale-[1.04]"
                  : "text-muted-foreground active:scale-95"
              }`;
              const inner = (
                <>
                  <Icon className="size-[18px]" strokeWidth={active ? 2.4 : 2} />
                  <span className={`text-[10px] font-semibold leading-none ${active ? "" : "opacity-80"}`}>
                    {t.label}
                  </span>
                </>
              );
              if (t.to === "__study__") {
                return (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => setStudyOpen(true)}
                    className={className}
                    aria-label="Open study tools"
                  >
                    {inner}
                  </button>
                );
              }
              return (
                <Link key={t.to} to={t.to} className={className} aria-label={t.label}>
                  {inner}
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
      <StudySheet open={studyOpen} onClose={() => setStudyOpen(false)} />
    </>
  );
}

// helper to silence unused import warnings if tree-shaking complains
void GraduationCap;
