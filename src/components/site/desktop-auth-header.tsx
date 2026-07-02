import { Link, useNavigate, useMatches } from "@tanstack/react-router";
import { Moon, Sun, Search, Bell, LogOut, User as UserIcon, Settings, ChevronRight, Home } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { UniversalSearch, useUniversalSearch } from "./universal-search";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";

const LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  profile: "Profile",
  quizzes: "Quizzes",
  flashcards: "Flashcards",
  notes: "Notes",
  bookmarks: "Bookmarks",
  achievements: "Achievements",
  badges: "Badges",
  certificates: "Certificates",
  leaderboard: "Leaderboard",
  analytics: "Analytics",
  compete: "Compete",
  challenges: "Challenges",
  gamification: "Rewards",
  mentor: "AI Mentor",
  admin: "Admin",
  ai: "AI",
  nova: "Raman Tutor",
  "quiz-studio": "Quiz Studio",
  "flashcards-studio": "Flashcards Studio",
  "mind-maps": "Mind Maps",
  infographics: "Infographics",
  "mock-tests": "Mock Tests",
  "doubt-solver": "Doubt Solver",
  "study-planner": "Study Planner",
  "smart-flashcards": "Smart Cards",
  "quiz-generator": "Quiz Generator",
  tutor: "Tutor",
};

function humanize(seg: string) {
  return LABELS[seg] ?? seg.replace(/[-_]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
}

function initials(name?: string | null, email?: string | null) {
  const src = (name || email || "U").trim();
  const parts = src.split(/[\s@._-]+/).filter(Boolean);
  return (parts[0]?.[0] ?? "U").toUpperCase() + (parts[1]?.[0]?.toUpperCase() ?? "");
}

export function DesktopAuthHeader() {
  const { theme, toggle } = useTheme();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const search = useUniversalSearch();

  const matches = useMatches();
  const last = matches[matches.length - 1];
  const pathname = last?.pathname ?? "/";
  const segments = pathname.split("/").filter(Boolean);
  const crumbs: { label: string; to: string }[] = [];
  let acc = "";
  for (const seg of segments) {
    acc += "/" + seg;
    crumbs.push({ label: humanize(seg), to: acc });
  }
  const workspaceTitle = crumbs[crumbs.length - 1]?.label ?? "Home";

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email ||
    "Account";
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined;

  return (
    <TooltipProvider delayDuration={200}>
      <header className="sticky top-0 z-40 h-14 bg-background/85 backdrop-blur-xl border-b border-border/70">
        <div className="h-full flex items-center gap-3 px-4 xl:px-6">
          {/* Workspace + breadcrumbs */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Link
              to="/"
              aria-label="Home"
              className="size-8 shrink-0 grid place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Home className="size-4" />
            </Link>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1 min-w-0 text-sm">
              {crumbs.length === 0 ? (
                <span className="font-semibold text-foreground truncate">{workspaceTitle}</span>
              ) : (
                crumbs.map((c, i) => (
                  <span key={c.to} className="flex items-center gap-1 min-w-0">
                    <ChevronRight className="size-3.5 opacity-50 shrink-0" />
                    {i === crumbs.length - 1 ? (
                      <span className="font-semibold text-foreground truncate max-w-[42ch]">
                        {c.label}
                      </span>
                    ) : (
                      <Link
                        to={c.to}
                        className="text-muted-foreground hover:text-foreground transition truncate max-w-[24ch] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm px-0.5"
                      >
                        {c.label}
                      </Link>
                    )}
                  </span>
                ))
              )}
            </nav>
          </div>

          {/* Right side actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => search.setOpen(true)}
              aria-label="Search"
              className="hidden md:flex items-center gap-2 pl-3 pr-2 h-9 rounded-lg border border-border/70 bg-muted/40 hover:bg-muted text-xs text-muted-foreground transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring min-w-[220px]"
            >
              <Search className="size-3.5" />
              <span className="flex-1 text-left">Search anything…</span>
              <kbd className="text-[10px] px-1.5 py-0.5 bg-background border border-border/60 rounded font-mono">
                ⌘K
              </kbd>
            </button>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label="Notifications"
                  className="relative size-9 grid place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Bell className="size-4" />
                  <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-brand" aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Notifications (coming soon)</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={toggle}
                  aria-label="Toggle theme"
                  className="size-9 grid place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Toggle theme</TooltipContent>
            </Tooltip>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  className="ml-1 flex items-center gap-2 h-9 pl-1 pr-2 rounded-lg hover:bg-muted transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt=""
                      className="size-7 rounded-full object-cover ring-1 ring-border"
                    />
                  ) : (
                    <span className="size-7 grid place-items-center rounded-full bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white text-[11px] font-bold">
                      {initials(displayName, user?.email)}
                    </span>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate">{displayName}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/profile" className="flex items-center gap-2 cursor-pointer">
                    <UserIcon className="size-4" /> Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/dashboard" className="flex items-center gap-2 cursor-pointer">
                    <Settings className="size-4" /> Dashboard
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    await signOut();
                    navigate({ to: "/" });
                  }}
                  className="flex items-center gap-2 cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="size-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <UniversalSearch open={search.open} onClose={() => search.setOpen(false)} />
    </TooltipProvider>
  );
}
