import { type ReactNode, useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  FileText,
  GraduationCap,
  Sparkles,
  Brain,
  ShieldCheck,
  ScrollText,
  UserCog,
  Flag,
  Settings,
  Bell,
  Search,
  Activity,
  Database,
  Cpu,
  Boxes,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = { to: string; label: string; icon: React.ComponentType<{ className?: string }> };
type NavGroup = { label: string; items: NavItem[] };

const NAV: NavGroup[] = [
  {
    label: "Operate",
    items: [
      { to: "/admin", label: "Overview", icon: LayoutDashboard },
      { to: "/admin/observability", label: "System Health", icon: Activity },
      { to: "/admin/runtime", label: "Runtime", icon: Cpu },
    ],
  },
  {
    label: "People",
    items: [
      { to: "/admin/roles", label: "Roles & Admins", icon: UserCog },
      { to: "/admin/sessions", label: "Sessions", icon: ShieldCheck },
      { to: "/admin/referrals", label: "Referrals", icon: Users },
      { to: "/admin/beta", label: "Beta", icon: Users },
    ],
  },
  {
    label: "Content",
    items: [
      { to: "/admin/content", label: "Content", icon: FileText },
      { to: "/admin/pipeline", label: "Pipeline", icon: Boxes },
      { to: "/admin/pyq-ops", label: "PYQ Ops", icon: GraduationCap },
      { to: "/admin/pyq-review", label: "PYQ Review", icon: GraduationCap },
      { to: "/admin/studio", label: "Studio", icon: Sparkles },
      { to: "/admin/ocr", label: "OCR Queue", icon: FileText },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { to: "/admin/ai-health", label: "AI Health", icon: Brain },
      { to: "/admin/retrieval", label: "Retrieval", icon: Database },
      { to: "/admin/storage", label: "Storage", icon: Database },
      { to: "/admin/feedback", label: "Feedback", icon: FileText },
      { to: "/admin/diagnostics", label: "Diagnostics", icon: Activity },
    ],
  },
  {
    label: "Security",
    items: [
      { to: "/admin/auth", label: "Auth Security", icon: ShieldCheck },
      { to: "/admin/notifications", label: "Notifications", icon: Bell },
      { to: "/admin/overview", label: "Audit Overview", icon: ScrollText },
      { to: "/admin/enroll-mfa", label: "MFA", icon: ShieldCheck },
    ],
  },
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
    <div className="min-h-screen bg-background text-foreground">
      {/* Top bar */}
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
          to="/admin/notifications"
          className="grid size-9 place-items-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted"
          aria-label="Notifications"
        >
          <Bell className="size-4" />
        </Link>
        <Link
          to="/admin/enroll-mfa"
          className="hidden sm:grid size-9 place-items-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted"
          aria-label="Settings"
        >
          <Settings className="size-4" />
        </Link>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside
          className={cn(
            "fixed inset-y-14 left-0 z-30 w-64 shrink-0 overflow-y-auto border-r border-border/60 bg-background transition-transform lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] lg:translate-x-0",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <nav className="px-3 py-4">
            {NAV.map((group) => (
              <div key={group.label} className="mb-5">
                <div className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                  {group.label}
                </div>
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const active =
                      item.to === "/admin"
                        ? pathname === "/admin"
                        : pathname === item.to || pathname.startsWith(item.to + "/");
                    return (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          className={cn(
                            "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors",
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
              </div>
            ))}
            <div className="mt-6 border-t border-border/60 pt-4">
              <Link
                to="/admin/roles"
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              >
                <Flag className="size-4" /> Feature flags
              </Link>
            </div>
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

        {/* Main */}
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
