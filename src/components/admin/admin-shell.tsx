import { type ReactNode, useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  FileText,
  GraduationCap,
  Brain,
  Cpu,
  BarChart3,
  Heart,
  Settings,
  Bell,
  Search,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = { to: string; label: string; icon: React.ComponentType<{ className?: string }> };

const NAV: NavItem[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/content", label: "Content", icon: FileText },
  { to: "/admin/exams", label: "Exams", icon: GraduationCap },
  { to: "/admin/ai", label: "AI", icon: Brain },
  { to: "/admin/platform", label: "Platform", icon: Cpu },
  { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/admin/community", label: "Community", icon: Heart },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminShell({
  children,
  title,
  description,
  actions,
  onOpenPalette,
}: {
  children: ReactNode;
  title?: string;
  description?: string;
  actions?: ReactNode;
  onOpenPalette?: () => void;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border/60 bg-background/95 px-4 backdrop-blur">
        <button
          type="button"
          className="grid size-9 place-items-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted lg:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
        <Link to="/admin" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid size-7 place-items-center rounded-md bg-foreground text-background text-xs font-bold">A</span>
          <span className="hidden sm:inline">Anusandhan</span>
          <span className="rounded-md border border-border/60 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Admin
          </span>
        </Link>
        <button
          type="button"
          onClick={onOpenPalette}
          className="ml-auto flex h-9 min-w-0 flex-1 max-w-xl items-center gap-2 rounded-md border border-border/60 bg-muted/40 px-3 text-left text-sm text-muted-foreground hover:bg-muted"
        >
          <Search className="size-4 shrink-0" />
          <span className="truncate">Search users, exams, audit, feature flags…</span>
          <kbd className="ml-auto hidden sm:inline-flex h-5 items-center rounded border border-border/60 bg-background px-1.5 font-mono text-[10px] text-muted-foreground">
            ⌘K
          </kbd>
        </button>
        <Link
          to="/admin/analytics/notifications"
          className="grid size-9 place-items-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted"
          aria-label="Notifications"
        >
          <Bell className="size-4" />
        </Link>
        <Link
          to="/admin/settings/mfa"
          className="hidden sm:grid size-9 place-items-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted"
          aria-label="Settings"
        >
          <Settings className="size-4" />
        </Link>
      </header>

      <div className="flex">
        <aside
          className={cn(
            "fixed inset-y-14 left-0 z-30 w-60 shrink-0 overflow-y-auto border-r border-border/60 bg-background transition-transform lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] lg:translate-x-0",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <nav className="px-3 py-4">
            <ul className="space-y-0.5">
              {NAV.map((item) => {
                const active =
                  item.to === "/admin"
                    ? pathname === "/admin"
                    : pathname === item.to || pathname.startsWith(item.to + "/");
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className={cn(
                        "flex items-center gap-2.5 rounded-md px-2 py-2 text-sm transition-colors",
                        active
                          ? "bg-muted font-medium text-foreground"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                      )}
                    >
                      <item.icon className="size-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        {mobileOpen && (
          <button
            type="button"
            aria-label="Close navigation"
            className="fixed inset-0 top-14 z-20 bg-background/60 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        <main className="min-w-0 flex-1">
          {(title || actions) && (
            <div className="border-b border-border/60 bg-background/50">
              <div className="mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-3 px-6 py-5">
                <div className="min-w-0">
                  {title && (
                    <h1 className="truncate text-xl font-semibold tracking-tight">{title}</h1>
                  )}
                  {description && (
                    <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
                  )}
                </div>
                {actions && <div className="flex items-center gap-2">{actions}</div>}
              </div>
            </div>
          )}
          <div className="mx-auto max-w-[1400px] px-6 py-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
