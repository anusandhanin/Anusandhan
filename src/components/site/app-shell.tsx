import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard, BookOpenCheck, Layers, NotebookPen, Bookmark, Trophy, Shield,
  Sparkles, Wand2, CalendarRange, Brain, Medal, Award, Flame, FileText, Network, Image as ImageIcon,
  GraduationCap, BarChart3, Swords, Compass,
} from "lucide-react";
import type { ReactNode } from "react";
import { SiteHeader } from "./header";
import { useAuth } from "@/lib/auth";

const sections: { label: string; items: { to: string; label: string; icon: any; badge?: string }[] }[] = [
  {
    label: "Learn",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/quizzes", label: "Quizzes", icon: BookOpenCheck },
      { to: "/flashcards", label: "Flashcards", icon: Layers },
      { to: "/notes", label: "Notes", icon: NotebookPen },
      { to: "/bookmarks", label: "Bookmarks", icon: Bookmark },
    ],
  },
  {
    label: "AI Tools",
    items: [
      { to: "/mentor", label: "Raman AI Mentor", icon: Compass, badge: "Flagship" },
      { to: "/ai/nova", label: "Raman AI Tutor", icon: Sparkles, badge: "New" },
      { to: "/ai/notes", label: "AI Notes Generator", icon: FileText, badge: "New" },
      { to: "/ai/quiz-studio", label: "AI Quiz Studio", icon: Wand2, badge: "New" },
      { to: "/ai/mock-tests", label: "AI Mock Test Studio", icon: GraduationCap, badge: "New" },
      { to: "/ai/flashcards-studio", label: "AI Flashcards Studio", icon: Layers, badge: "New" },
      { to: "/ai/mind-maps", label: "AI Mind Maps Studio", icon: Network, badge: "New" },
      { to: "/ai/infographics", label: "AI Infographics Studio", icon: ImageIcon, badge: "New" },
      { to: "/ai/doubt-solver", label: "AI Doubt Solver", icon: Sparkles, badge: "New" },
      { to: "/ai/tutor", label: "AI Tutor (legacy)", icon: Sparkles },
      { to: "/ai/quiz-generator", label: "Quiz Generator (legacy)", icon: Wand2 },
      { to: "/ai/study-planner", label: "Study Planner", icon: CalendarRange, badge: "New" },
      { to: "/ai/smart-flashcards", label: "Smart Cards", icon: Brain, badge: "New" },
    ],
  },
  {
    label: "Progress",
    items: [
      { to: "/compete", label: "Competitive Hub", icon: Swords, badge: "New" },
      { to: "/analytics", label: "Performance Analytics", icon: BarChart3, badge: "New" },
      { to: "/gamification", label: "XP & Rewards", icon: Sparkles, badge: "New" },
      { to: "/challenges", label: "Daily Challenges", icon: Flame },
      { to: "/achievements", label: "Achievements", icon: Medal },
      { to: "/badges", label: "Badges & XP", icon: Award },
      { to: "/certificates", label: "Certificates", icon: Trophy },
      { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
    ],
  },
];

import { MobileTopBar } from "./mobile-top-bar";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { AIDebugPanel } from "@/components/ai/ai-debug-panel";

export function AppShell({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen bg-surface overflow-x-hidden">
      {/* Desktop header (lg+) */}
      <div className="hidden lg:block print:hidden">
        <SiteHeader />
      </div>
      {/* Mobile / tablet top bar */}
      <div className="print:hidden">
        <MobileTopBar />
      </div>

      <div className="max-w-7xl mx-auto px-4 py-4 lg:py-6 grid lg:grid-cols-[240px_1fr] gap-6 pb-28 lg:pb-6">
        {/* Sidebar — desktop only */}
        <aside className="hidden lg:block lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto print:hidden">
          <nav className="bg-card border border-border rounded-2xl p-3 space-y-4">
            {sections.map((s) => (
              <div key={s.label}>
                <div className="px-2 mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{s.label}</div>
                <div className="flex lg:flex-col gap-1 overflow-x-auto">
                  {s.items.map((n) => {
                    const active = pathname === n.to || pathname.startsWith(n.to + "/");
                    return (
                      <Link
                        key={n.to}
                        to={n.to}
                        className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition shrink-0 ${active ? "bg-brand text-brand-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
                      >
                        <n.icon className="size-4" />
                        <span className="flex-1">{n.label}</span>
                        {n.badge && (
                          <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${active ? "bg-brand-foreground/20" : "bg-brand-soft text-brand"}`}>
                            {n.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
            {isAdmin && (
              <div>
                <div className="px-2 mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Admin</div>
                <Link
                  to="/admin"
                  className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition ${pathname.startsWith("/admin") ? "bg-brand text-brand-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
                >
                  <Shield className="size-4" /> Admin Panel
                </Link>
              </div>
            )}
          </nav>
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
      <div className="print:hidden">
        <MobileBottomNav />
      </div>
      <AIDebugPanel />
    </div>
  );
}
