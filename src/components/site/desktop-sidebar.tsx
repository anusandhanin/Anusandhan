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
    <aside
      className={cn(
        "hidden lg:flex flex-col shrink-0 h-[calc(100dvh-5.5rem)] sticky top-[72px] my-3 ml-3",
        "rounded-2xl border border-border/70 bg-card/70 backdrop-blur-xl shadow-sm",
        "transition-[width] duration-300 ease-out",
        collapsed ? "w-[72px]" : "w-[280px] xl:w-[300px]",
      )}
    >
      {/* Header */}
      <div className={cn("flex items-center gap-2 px-3 pt-3 pb-2", collapsed && "justify-center")}>
        <Link to="/" className="flex items-center gap-2 min-w-0">
          <div className="size-9 shrink-0 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-md">
            <Sparkles className="size-5" />
          </div>
          {!collapsed && (
            <span className="font-heading text-lg font-bold tracking-tight bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent truncate">
              Anusandhan
            </span>
          )}
        </Link>
        {!collapsed && (
          <button
            type="button"
            onClick={onToggle}
            aria-label="Collapse sidebar"
            className="ml-auto size-8 grid place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition"
          >
            <ChevronsLeft className="size-4" />
          </button>
        )}
      </div>

      {/* New chat CTA */}
      <div className={cn("px-3", collapsed ? "pb-2" : "pb-3")}>
        <Link
          to="/ai/nova"
          className={cn(
            "group flex items-center gap-2 rounded-xl px-3 h-10 text-sm font-semibold text-white",
            "bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600",
            "shadow-md hover:shadow-lg hover:-translate-y-0.5 transition",
            collapsed && "justify-center px-0",
          )}
          title="New chat"
        >
          <Plus className="size-4 shrink-0" />
          {!collapsed && <span>New Chat</span>}
        </Link>
      </div>

      {/* Search chats (visual entry — routes to tutor) */}
      {!collapsed && (
        <div className="px-3 pb-2">
          <Link
            to="/ai/nova"
            className="flex items-center gap-2 h-9 px-3 rounded-lg bg-muted/60 hover:bg-muted text-xs text-muted-foreground transition"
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
                return (
                  <Link
                    key={n.to}
                    to={n.to}
                    title={collapsed ? n.label : undefined}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl text-sm font-medium transition",
                      collapsed ? "h-10 justify-center mx-1" : "px-3 h-10 mx-1",
                      active
                        ? "bg-brand text-brand-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <n.icon className="size-4 shrink-0" />
                    {!collapsed && (
                      <>
                        <span className="flex-1 truncate">{n.label}</span>
                        {n.badge && (
                          <span
                            className={cn(
                              "text-[9px] px-1.5 py-0.5 rounded-full font-bold",
                              active
                                ? "bg-brand-foreground/20"
                                : "bg-brand-soft text-brand",
                            )}
                          >
                            {n.badge}
                          </span>
                        )}
                      </>
                    )}
                  </Link>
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
            <Link
              to="/admin"
              title={collapsed ? "Admin" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl text-sm font-medium transition mx-1",
                collapsed ? "h-10 justify-center" : "px-3 h-10",
                pathname.startsWith("/admin")
                  ? "bg-brand text-brand-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Shield className="size-4 shrink-0" />
              {!collapsed && <span>Admin Panel</span>}
            </Link>
          </div>
        )}
      </nav>

      {/* Footer */}
      {collapsed ? (
        <div className="p-2 border-t border-border/60">
          <button
            type="button"
            onClick={onToggle}
            aria-label="Expand sidebar"
            className="w-full h-10 grid place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition"
          >
            <ChevronsRight className="size-4" />
          </button>
        </div>
      ) : null}
    </aside>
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
