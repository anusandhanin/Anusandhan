import { Link, useLocation } from "@tanstack/react-router";
import { Home, Sparkles, BookOpenCheck, TrendingUp, User } from "lucide-react";
import { useState } from "react";
import { StudySheet } from "./study-sheet";

type LinkTab = { kind: "link"; to: string; label: string; icon: any };
type ActionTab = { kind: "action"; id: "study"; label: string; icon: any };
type Tab = LinkTab | ActionTab;

const tabs: Tab[] = [
  { kind: "link",   to: "/dashboard",     label: "Home",     icon: Home },
  { kind: "link",   to: "/ai/nova",       label: "Tutor",    icon: Sparkles },
  { kind: "action", id: "study",          label: "Study",    icon: BookOpenCheck },
  { kind: "link",   to: "/gamification",  label: "Progress", icon: TrendingUp },
  { kind: "link",   to: "/profile",       label: "Profile",  icon: User },
];

const studyPrefixes = [
  "/ai/notes", "/ai/quiz", "/ai/flashcards", "/ai/mock", "/ai/study-planner",
  "/ai/mind-maps", "/ai/infographics", "/ai/doubt-solver",
  "/quizzes", "/flashcards", "/notes",
];

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const [studyOpen, setStudyOpen] = useState(false);

  const isLinkActive = (to: string) => pathname === to || pathname.startsWith(to + "/");
  const isStudyActive = studyPrefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));

  const itemClass = (active: boolean) =>
    `relative flex flex-col items-center justify-center gap-0.5 min-w-[56px] h-12 rounded-2xl px-2 transition-all duration-300 ease-out will-change-transform ${
      active
        ? "bg-gradient-to-br from-blue-500 to-violet-600 text-white shadow-lg shadow-indigo-500/40 scale-[1.08] -translate-y-0.5"
        : "text-muted-foreground active:scale-90"
    }`;

  return (
    <>
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 pb-[env(safe-area-inset-bottom)] pointer-events-none"
        aria-label="Primary"
      >
        <div className="mx-auto max-w-md px-3 pb-3 pt-2">
          <div className="pointer-events-auto rounded-[28px] border border-white/40 dark:border-white/10 bg-white/70 dark:bg-zinc-900/70 backdrop-blur-2xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] px-1.5 py-1.5 flex items-center justify-between">
            {tabs.map((t) => {
              const Icon = t.icon;
              if (t.kind === "action") {
                const active = isStudyActive;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setStudyOpen(true)}
                    className={itemClass(active)}
                    aria-label={t.label}
                  >
                    <Icon className="size-[18px]" strokeWidth={active ? 2.4 : 2} />
                    <span className="text-[10px] font-semibold leading-none">{t.label}</span>
                  </button>
                );
              }
              const active = isLinkActive(t.to);
              return (
                <Link key={t.to} to={t.to} className={itemClass(active)} aria-label={t.label}>
                  <Icon className="size-[18px]" strokeWidth={active ? 2.4 : 2} />
                  <span className="text-[10px] font-semibold leading-none">{t.label}</span>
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
