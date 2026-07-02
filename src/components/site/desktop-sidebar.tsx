import { Link, useLocation } from "@tanstack/react-router";
import {
  Sparkles,
  LayoutDashboard,
  BookOpenCheck,
  Layers,
  NotebookPen,
  Trophy,
  Compass,
  Wand2,
  Network,
  Image as ImageIcon,
  FileText,
  GraduationCap,
  BarChart3,
  Swords,
  Flame,
  Award,
  User as UserIcon,
  Shield,
  Search,
  Plus,
  Star,
  History,
  FolderKanban,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";

type NavItem = { to: string; label: string; icon: any; badge?: string };
type NavSection = { label: string; items: NavItem[] };

const SECTIONS: NavSection[] = [
  {
    label: "Workspace",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/ai/nova", label: "Raman Tutor", icon: Sparkles, badge: "AI" },
      { to: "/mentor", label: "AI Mentor", icon: Compass },
      { to: "/profile", label: "Profile", icon: UserIcon },
    ],
  },
  {
    label: "Study",
    items: [
      { to: "/ai/notes", label: "AI Notes", icon: FileText },
      { to: "/ai/quiz-studio", label: "Quiz Studio", icon: Wand2 },
      { to: "/ai/flashcards-studio", label: "Flashcards", icon: Layers },
      { to: "/ai/mind-maps", label: "Mind Maps", icon: Network },
      { to: "/ai/infographics", label: "Infographics", icon: ImageIcon },
      { to: "/ai/mock-tests", label: "Mock Tests", icon: GraduationCap },
      { to: "/quizzes", label: "Quizzes", icon: BookOpenCheck },
      { to: "/notes", label: "Notes", icon: NotebookPen },
    ],
  },
  {
    label: "Progress",
    items: [
      { to: "/analytics", label: "Analytics", icon: BarChart3 },
      { to: "/compete", label: "Compete", icon: Swords },
      { to: "/challenges", label: "Challenges", icon: Flame },
      { to: "/achievements", label: "Achievements", icon: Award },
      { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
    ],
  },
];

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
        collapsed ? "w-[68px]" : "w-[264px] xl:w-[288px]",
      )}
    >
      {/* Header */}
      <div className={cn("flex items-center gap-2 px-3 pt-3 pb-2", collapsed && "justify-center px-2")}>
        {!collapsed ? (
          <>
            <Link to="/" className="flex items-center gap-2 min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg">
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

      {/* New chat CTA */}
      <div className={cn("px-3", collapsed ? "pb-2 px-2" : "pb-3")}>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                to="/ai/nova"
                aria-label="New chat"
                className="flex items-center justify-center h-10 rounded-xl text-white bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 shadow-md hover:shadow-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Plus className="size-4" />
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right">New chat</TooltipContent>
          </Tooltip>
        ) : (
          <Link
            to="/ai/nova"
            className="group flex items-center gap-2 rounded-xl px-3 h-10 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="size-4 shrink-0" />
            <span>New Chat</span>
          </Link>
        )}
      </div>

      {/* Search chats (visual entry — routes to tutor) */}
      {!collapsed && (
        <div className="px-3 pb-2">
          <Link
            to="/ai/nova"
            className="flex items-center gap-2 h-9 px-3 rounded-lg bg-muted/60 hover:bg-muted text-xs text-muted-foreground transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Search className="size-3.5" />
            <span>Search chats…</span>
            <kbd className="ml-auto text-[10px] px-1 py-0.5 bg-background rounded font-mono">
              ⌘K
            </kbd>
          </Link>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto scrollbar-hide px-2 pb-2">
        {SECTIONS.map((section) => (
          <div key={section.label} className="mb-3">
            {!collapsed && (
              <div className="px-3 mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                {section.label}
              </div>
            )}
            <div className="flex flex-col gap-0.5">
              {section.items.map((n) => {
                const active = pathname === n.to || pathname.startsWith(n.to + "/");
                const link = (
                  <Link
                    key={n.to}
                    to={n.to}
                    aria-label={n.label}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-xl text-sm font-medium transition mx-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
                    <n.icon className={cn("size-4 shrink-0", active && "text-brand")} />
                    {!collapsed && (
                      <>
                        <span className="flex-1 truncate">{n.label}</span>
                        {n.badge && (
                          <span
                            className={cn(
                              "text-[9px] px-1.5 py-0.5 rounded-full font-bold",
                              active ? "bg-brand text-brand-foreground" : "bg-brand-soft text-brand",
                            )}
                          >
                            {n.badge}
                          </span>
                        )}
                      </>
                    )}
                  </Link>
                );
                return collapsed ? (
                  <Tooltip key={n.to}>
                    <TooltipTrigger asChild>{link}</TooltipTrigger>
                    <TooltipContent side="right" className="flex items-center gap-2">
                      {n.label}
                      {n.badge && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-brand-soft text-brand font-bold">
                          {n.badge}
                        </span>
                      )}
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  link
                );
              })}
            </div>
          </div>
        ))}

        {!collapsed && (
          <div className="mt-2 space-y-2 px-1">
            <SidebarStub
              icon={<History className="size-3.5" />}
              label="Recent chats"
              hint="Your latest Raman conversations appear here."
            />
            <SidebarStub
              icon={<FolderKanban className="size-3.5" />}
              label="Study collections"
              hint="Organize notes, quizzes, and decks by subject."
            />
            <SidebarStub
              icon={<Star className="size-3.5" />}
              label="Favorites"
              hint="Pin chats and notes for quick access."
            />
          </div>
        )}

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
                    <span aria-hidden className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-[3px] rounded-r-full bg-brand" />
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
      </nav>

      {/* Footer */}
      {collapsed ? (
        <div className="p-2 border-t border-border/60">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onToggle}
                aria-label="Expand sidebar"
                className="w-full h-10 grid place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronsRight className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">Expand sidebar</TooltipContent>
          </Tooltip>
        </div>
      ) : null}
    </aside>
    </TooltipProvider>
  );
}

function SidebarStub({
  icon,
  label,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border/70 bg-gradient-to-br from-muted/40 to-transparent px-3 py-2">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
        {icon}
        <span className="uppercase tracking-wider">{label}</span>
      </div>
      <p className="mt-0.5 text-[11px] text-muted-foreground/80 leading-snug">{hint}</p>
    </div>
  );
}
