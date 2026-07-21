import { Link, useLocation } from "@tanstack/react-router";
import {
  Sparkles,
  Home,
  BookOpen,
  Target,
  Brain,
  User as UserIcon,
  Shield,
  Search,
  ChevronsLeft,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { StudentIdentity } from "@/components/identity/student-identity";
import { LearningCompass } from "@/components/intelligence/learning-compass";

type NavItem = { to: string; label: string; icon: any; match?: string[] };

// V3 Phase 1 — five primary destinations only.
const PRIMARY: NavItem[] = [
  {
    to: "/dashboard",
    label: "Home",
    icon: Home,
    match: ["/dashboard", "/analytics", "/weekly-report", "/progress", "/timeline", "/journey", "/onboarding"],
  },
  {
    to: "/classroom",
    label: "Classroom",
    icon: BookOpen,
    match: [
      "/study-hub", "/classroom", "/concept",
      "/notes/workspace", "/ai/pdf", "/infographics", "/mind-maps",
      "/ai/tutor", "/ask-raman", "/ai/doubt-solver", "/learning", "/ai/learning",
      "/ai/quiz-generator", "/ai/quiz-studio", "/quizzes", "/quiz",
      "/ai/smart-flashcards", "/ai/flashcards-studio", "/flashcards",
      "/ai/revision-studio", "/revision-pack",
      "/learning-map", "/mistake-book", "/performance",
      "/library", "/notes", "/bookmarks",
      "/ai/study-planner", "/planner",
    ],
  },
  {
    to: "/exam-hub",
    label: "Exam Hub",
    icon: Target,
    match: [
      "/exam-hub", "/exam-studio", "/pyqs", "/ai/mock-tests",
      "/comparator", "/compete", "/career", "/leaderboard",
    ],
  },
  {
    to: "/mentor",
    label: "Raman",
    icon: Brain,
    match: ["/mentor", "/raman", "/ai/nova", "/ai/tutor", "/ask-raman", "/ai/doubt-solver"],
  },
  {
    to: "/profile",
    label: "Profile",
    icon: UserIcon,
    match: [
      "/profile", "/achievements", "/badges", "/certificates",
      "/gamification", "/challenges", "/changelog", "/settings",
    ],
  },
];

// Phase 4 removed the temporary "All features" bridge — every legacy
// tool is now reachable via Classroom, Exam Hub, Raman, or Profile.

function matches(pathname: string, item: NavItem): boolean {
  const patterns = item.match ?? [item.to];
  return patterns.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export function DesktopSidebar({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  const { isAdmin } = useAuth();
  const { pathname } = useLocation();
  

  return (
    <TooltipProvider delayDuration={150}>
      <aside
        className={cn(
          "hidden lg:flex flex-col shrink-0 h-[calc(100dvh-4.5rem)] sticky top-[64px] my-2 ml-3",
          "rounded-2xl border border-border/70 bg-card/70 backdrop-blur-xl shadow-sm",
          "transition-[width] duration-300 ease-out",
          collapsed ? "w-[68px]" : "w-[248px] xl:w-[272px]",
        )}
      >
        {/* Header */}
        <div className={cn("flex items-center gap-2 px-3 pt-3 pb-2", collapsed && "justify-center px-2")}>
          {!collapsed ? (
            <>
              <Link
                to="/"
                className="flex items-center gap-2 min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
              >
                <div className="size-8 shrink-0 rounded-lg bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-md">
                  <Sparkles className="size-4" />
                </div>
                <span className="font-heading text-base font-bold tracking-tight bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent truncate">
                  Anusandhan
                </span>
              </Link>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={onToggle}
                    aria-label="Collapse sidebar"
                    className="ml-auto size-8 grid place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ChevronsLeft className="size-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">Collapse sidebar</TooltipContent>
              </Tooltip>
            </>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onToggle}
                  aria-label="Expand sidebar"
                  className="size-9 grid place-items-center rounded-lg bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white shadow-md hover:shadow-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Sparkles className="size-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">Expand sidebar</TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* Search */}
        {!collapsed && (
          <div className="px-3 pb-2 pt-1">
            <Link
              to="/ai/nova"
              className="flex items-center gap-2 h-9 px-3 rounded-lg bg-muted/60 hover:bg-muted text-xs text-muted-foreground transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Search className="size-3.5" />
              <span>Search…</span>
              <kbd className="ml-auto text-[10px] px-1 py-0.5 bg-background rounded font-mono">
                ⌘K
              </kbd>
            </Link>
          </div>
        )}

        {/* Primary — 5 destinations */}
        <nav className="flex-1 flex flex-col overflow-y-auto scrollbar-hide px-2 pb-2 pt-1">
          <div className="flex flex-col gap-1">
            {PRIMARY.map((n) => {
              const active = matches(pathname, n);
              const link = (
                <Link
                  key={n.to}
                  to={n.to}
                  aria-label={n.label}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-xl text-sm font-semibold transition mx-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    collapsed ? "h-11 justify-center" : "px-3 h-11",
                    active
                      ? "bg-brand-soft text-brand"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {active && (
                    <span
                      aria-hidden
                      className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-[3px] rounded-r-full bg-brand"
                    />
                  )}
                  <n.icon className={cn("size-[18px] shrink-0", active && "text-brand")} />
                  {!collapsed && <span className="flex-1 truncate">{n.label}</span>}
                </Link>
              );
              return collapsed ? (
                <Tooltip key={n.to}>
                  <TooltipTrigger asChild>{link}</TooltipTrigger>
                  <TooltipContent side="right">{n.label}</TooltipContent>
                </Tooltip>
              ) : (
                link
              );
            })}
          </div>


          {isAdmin && (
            <div className="mt-4">
              {!collapsed && (
                <div className="px-3 mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Admin
                </div>
              )}
              {(() => {
                const active = pathname.startsWith("/admin");
                const el = (
                  <Link
                    to="/admin"
                    aria-label="Admin Panel"
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex items-center gap-3 rounded-xl text-sm font-medium transition mx-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      collapsed ? "h-10 justify-center" : "px-3 h-10",
                      active
                        ? "bg-brand-soft text-brand"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {active && (
                      <span
                        aria-hidden
                        className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-[3px] rounded-r-full bg-brand"
                      />
                    )}
                    <Shield className="size-4 shrink-0" />
                    {!collapsed && <span>Admin Panel</span>}
                  </Link>
                );
                return collapsed ? (
                  <Tooltip>
                    <TooltipTrigger asChild>{el}</TooltipTrigger>
                    <TooltipContent side="right">Admin Panel</TooltipContent>
                  </Tooltip>
                ) : (
                  el
                );
              })()}
            </div>
          )}

          {/* Persistent learning compass — shared intelligence engine */}
          {!collapsed && (
            <div className="px-2 pt-2">
              <LearningCompass variant="sidebar" />
            </div>
          )}

          {/* Persistent student identity — same cached data as Profile */}
          <div className={cn("mt-auto px-2 pb-3 pt-2", collapsed && "flex justify-center")}>
            <StudentIdentity variant={collapsed ? "mini" : "sidebar"} />
          </div>
        </nav>
      </aside>
    </TooltipProvider>
  );
}
