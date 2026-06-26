import { Link, useLocation } from "@tanstack/react-router";
import { LayoutDashboard, BookOpenCheck, Layers, NotebookPen, Bookmark, Trophy, Shield } from "lucide-react";
import type { ReactNode } from "react";
import { SiteHeader } from "./header";
import { useAuth } from "@/lib/auth";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/quizzes", label: "Quizzes", icon: BookOpenCheck },
  { to: "/flashcards", label: "Flashcards", icon: Layers },
  { to: "/notes", label: "Notes", icon: NotebookPen },
  { to: "/bookmarks", label: "Bookmarks", icon: Bookmark },
  { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <div className="max-w-7xl mx-auto px-4 py-6 grid lg:grid-cols-[220px_1fr] gap-6">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <nav className="bg-card border border-border rounded-2xl p-2 flex lg:flex-col gap-1 overflow-x-auto">
            {nav.map((n) => {
              const active = pathname === n.to;
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition shrink-0 ${active ? "bg-brand text-brand-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
                >
                  <n.icon className="size-4" /> {n.label}
                </Link>
              );
            })}
            {isAdmin && (
              <Link
                to="/admin"
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition shrink-0 ${pathname.startsWith("/admin") ? "bg-brand text-brand-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
              >
                <Shield className="size-4" /> Admin
              </Link>
            )}
          </nav>
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
