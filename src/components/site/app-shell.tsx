import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard, BookOpenCheck, Layers, NotebookPen, Bookmark, Trophy, Shield,
  Sparkles, Wand2, CalendarRange, Brain, Medal, Award, Flame, FileText, Network, Image as ImageIcon,
  GraduationCap, BarChart3, Swords, Compass, Map as MapIcon,
  AlertTriangle, GitCompare, Clock, LineChart, Library, FileQuestion,
} from "lucide-react";

import type { ReactNode } from "react";
import { SiteHeader } from "./header";
import { useAuth } from "@/lib/auth";
import { DesktopShell } from "./desktop-shell";
import { DesktopAuthHeader } from "./desktop-auth-header";
import { useOnboardingGate } from "@/hooks/use-onboarding-gate";

const sections: { label: string; items: { to: string; label: string; icon: any; badge?: string }[] }[] = [
  {
    label: "Learn",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/study-hub", label: "Study Hub", icon: Compass, badge: "New" },
      { to: "/exam-studio", label: "Exam Studio", icon: GraduationCap, badge: "New" },
      { to: "/pyqs", label: "PYQ Engine", icon: FileQuestion, badge: "New" },
      { to: "/library", label: "Library", icon: Library, badge: "New" },
      { to: "/learning-map", label: "Learning Map", icon: MapIcon, badge: "New" },
      { to: "/mistake-book", label: "Mistake Book", icon: AlertTriangle, badge: "New" },
      { to: "/comparator", label: "Concept Comparator", icon: GitCompare, badge: "New" },
      { to: "/timeline", label: "Learning Timeline", icon: Clock, badge: "New" },
      { to: "/weekly-report", label: "Weekly Report", icon: LineChart, badge: "New" },
      { to: "/quizzes", label: "Quizzes", icon: BookOpenCheck },
      { to: "/flashcards", label: "Flashcards", icon: Layers },
      { to: "/notes", label: "Notes", icon: NotebookPen },
      { to: "/bookmarks", label: "Bookmarks", icon: Bookmark },
    ],

  },
  {
    label: "Study Tools",
    items: [
      { to: "/raman", label: "🧠 Raman", icon: Sparkles, badge: "Workspace" },
      { to: "/mentor", label: "Mentor ⭐", icon: Compass, badge: "Premium" },
      { to: "/ai/notes", label: "Notes Generator", icon: FileText, badge: "New" },
      { to: "/ai/quiz-studio", label: "Quiz Studio", icon: Wand2, badge: "New" },
      { to: "/ai/mock-tests", label: "Mock Test Studio", icon: GraduationCap, badge: "New" },
      { to: "/ai/flashcards-studio", label: "Flashcards Studio", icon: Layers, badge: "New" },
      { to: "/ai/mind-maps", label: "Mind Maps Studio", icon: Network, badge: "New" },
      { to: "/ai/infographics", label: "Infographics Studio", icon: ImageIcon, badge: "New" },
      { to: "/ai/doubt-solver", label: "Doubt Solver", icon: Sparkles, badge: "New" },
      { to: "/ai/tutor", label: "Tutor (legacy)", icon: Sparkles },
      { to: "/ai/quiz-generator", label: "Quiz Generator (legacy)", icon: Wand2 },
      { to: "/planner", label: "Planner", icon: Brain, badge: "New" },
      { to: "/ai/study-planner", label: "Study Planner", icon: CalendarRange },
      { to: "/ai/smart-flashcards", label: "Smart Cards", icon: Brain, badge: "New" },
    ],
  },
  {
    label: "Progress",
    items: [
      { to: "/compete", label: "Competitive Hub", icon: Swords, badge: "New" },
      { to: "/performance", label: "Performance Intelligence", icon: BarChart3, badge: "New" },
      { to: "/analytics", label: "Performance Analytics", icon: BarChart3 },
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
import { ErrorBoundary } from "./error-boundary";
import { Suspense, useEffect, useState } from "react";
import { LoadingState } from "@/components/ui/state";
import { FeedbackLauncher } from "./feedback-launcher";
import { useIsEmbedded } from "@/lib/embedded-context";
import { ContextualIntelligencePanel, useContextPanelTitle } from "@/components/context-panel/contextual-intelligence-panel";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { PanelRightOpen } from "lucide-react";
import { FloatingRamanAssistant } from "@/components/raman-everywhere";
import { publishContext } from "@/lib/raman-everywhere";
import { RC8Provider } from "@/lib/rc8";


export function AppShell({
  children,
  desktopContext,
  desktopContextTitle,
}: {
  children: ReactNode;
  /** Optional right-side context panel content shown on desktop (lg+). */
  desktopContext?: ReactNode;
  /** Optional title for the desktop context panel header. */
  desktopContextTitle?: string;
}) {
  const embedded = useIsEmbedded();
  const { isAdmin } = useAuth();
  const { pathname } = useLocation();

  const { user } = useAuth();
  useOnboardingGate();


  useEffect(() => {
    const surface =
      pathname.startsWith("/classroom") ? "classroom"
      : pathname.startsWith("/reader") || pathname.startsWith("/read") ? "reader"
      : pathname.startsWith("/exam-hub") ? "exam-hub"
      : pathname.startsWith("/mock") ? "mock"
      : pathname.startsWith("/pyq") ? "pyqs"
      : pathname.startsWith("/raman") ? "raman"
      : pathname === "/" || pathname.startsWith("/dashboard") ? "home"
      : "other";
    publishContext({ surface, pathname });

    console.info("[P0][AppShell] mount", {
      href: window.location.href,
      pathname,
      userId: user?.id ?? null,
    });

    return () => {
      console.info("[P0][AppShell] unmount", {
        href: window.location.href,
        pathname,
        userId: user?.id ?? null,
      });
    };
  }, [pathname, user?.id]);

  const wrapped = (node: ReactNode) => (
    <ErrorBoundary boundary="app_shell_children">
      <Suspense fallback={<LoadingState />}>{node}</Suspense>
    </ErrorBoundary>
  );

  if (embedded) {
    // Embedded mode — parent workspace owns the chrome. Render only the
    // feature content wrapped in the same error/suspense boundary so
    // failures inside the embedded surface don't blow up the parent.
    return <div className="min-w-0">{wrapped(children)}</div>;
  }

  // Auto-inject the Contextual Intelligence Panel on every authenticated
  // page unless the caller explicitly passes its own desktopContext.
  const panelContent = desktopContext ?? <ContextualIntelligencePanel />;
  const panelTitleFromRoute = useContextPanelTitle();
  const panelTitle = desktopContextTitle ?? panelTitleFromRoute;
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);

  return (
    <RC8Provider>
    <div className="min-h-dvh bg-surface overflow-x-hidden">


      {/* ─────────────── Desktop (lg+) — premium three-column workspace ─────────────── */}
      <div className="hidden lg:block print:hidden">
        {user ? <DesktopAuthHeader /> : <SiteHeader />}
      </div>
      <div className="hidden lg:block print:hidden">
        <DesktopShell
          contextPanel={user ? panelContent : desktopContext}
          contextTitle={panelTitle}
          hideBreadcrumbs={!!user}
        >
          {wrapped(children)}
        </DesktopShell>
      </div>


      {/* ─────────────── Mobile / tablet (<lg) — preserved exactly ─────────────── */}
      <div className="lg:hidden print:hidden">
        <MobileTopBar />
      </div>
      <div className="lg:hidden max-w-7xl mx-auto px-4 py-4 grid gap-6 pb-28">
        {/* Legacy sidebar retained for reference / print layouts — hidden on all runtime viewports.
            Mobile navigation is provided by MobileTopBar + MobileBottomNav. */}
        <aside className="hidden print:hidden">
          <nav className="bg-card border border-border rounded-2xl p-3 space-y-4">
            {sections.map((s) => (
              <div key={s.label}>
                <div className="px-2 mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{s.label}</div>
                <div className="flex flex-col gap-1">
                  {s.items.map((n) => {
                    const active = pathname === n.to || pathname.startsWith(n.to + "/");
                    return (
                      <Link
                        key={n.to}
                        to={n.to}
                        className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition ${active ? "bg-brand text-brand-foreground" : "hover:bg-muted text-muted-foreground hover:text-foreground"}`}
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
        <main className="min-w-0">{wrapped(children)}</main>
      </div>
      <div className="lg:hidden print:hidden">
        <MobileBottomNav />
      </div>

      {/* Mobile / tablet — Contextual Intelligence Panel behind a slide-out drawer */}
      {user ? (
        <div className="lg:hidden print:hidden">
          <Sheet open={mobilePanelOpen} onOpenChange={setMobilePanelOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Open context panel"
                className="fixed bottom-24 right-4 z-40 grid size-12 place-items-center rounded-full bg-brand text-brand-foreground shadow-lg hover:bg-brand/90 transition"
              >
                <PanelRightOpen className="size-5" />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[88vw] sm:w-[380px] p-0 flex flex-col">
              <SheetHeader className="px-4 py-3 border-b border-border/60">
                <SheetTitle className="text-sm">{panelTitle}</SheetTitle>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto p-3">
                <ContextualIntelligencePanel />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      ) : null}

      {/* Print layout — full content, no chrome */}
      <div className="hidden print:block">
        <main>{children}</main>
      </div>

      <AIDebugPanel />
      <FeedbackLauncher />
      {user ? <FloatingRamanAssistant /> : null}
    </div>
    </RC8Provider>
  );
}
