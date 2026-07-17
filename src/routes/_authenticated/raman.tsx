import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { memo } from "react";
import type { LucideIcon } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { EmbeddedProvider } from "@/lib/embedded-context";
import { useRamanContext } from "@/lib/raman-context";
import { SectionErrorBoundary } from "@/components/ui/section-error-boundary";
import {
  LayoutDashboard, Sparkles, Compass, History, Brain, UploadCloud,
  CalendarRange, Lightbulb, GraduationCap, BookOpen, Flame,
} from "lucide-react";


export const Route = createFileRoute("/_authenticated/raman")({
  head: () => ({
    meta: [
      { title: "Raman — Your AI Learning Companion" },
      { name: "description", content: "Raman knows your exam, chapter, weak topics, and progress. Continue learning without repeating context." },
    ],
  }),
  component: RamanWorkspace,
});

type Tab = { to: string; label: string; icon: LucideIcon; badge?: string; external?: boolean };

const TABS: Tab[] = [
  { to: "/raman", label: "Dashboard", icon: LayoutDashboard },
  { to: "/raman/tutor", label: "Tutor", icon: Sparkles },
  { to: "/raman/mentor", label: "Mentor ⭐", icon: Compass, badge: "Premium" },
  { to: "/raman/history", label: "History", icon: History },
  { to: "/raman/memory", label: "Memory", icon: Brain },
  { to: "/raman/uploads", label: "Uploads", icon: UploadCloud },
  { to: "/raman/planner", label: "Study Planner", icon: CalendarRange },
  { to: "/raman/insights", label: "Insights", icon: Lightbulb },
];

/**
 * Context strip is isolated so route changes (which rerender the tab bar)
 * don't rerender it, and vice versa — RamanContext updates don't rerender
 * every Tab link.
 */
const ContextStrip = memo(function ContextStrip() {
  const { exam, chapter, si } = useRamanContext();
  const streak = si?.performance?.streak?.current ?? 0;
  const hasContext = !!exam || !!chapter || streak > 0;
  if (!hasContext) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-full bg-canvas-bg-alt/60 px-4 py-2 text-xs">
      <span className="font-semibold text-canvas-ink/60 uppercase tracking-[0.14em]">Raman knows</span>
      {exam && (
        <span className="inline-flex items-center gap-1 rounded-full bg-a-blue/15 text-a-blue px-2 py-0.5 font-medium">
          <GraduationCap className="size-3" aria-hidden="true" /> {exam.short_name ?? exam.name}
        </span>
      )}
      {chapter?.label && (
        <span className="inline-flex items-center gap-1 rounded-full bg-canvas-bg px-2 py-0.5 font-medium text-canvas-ink/75">
          <BookOpen className="size-3" aria-hidden="true" /> {chapter.label}
        </span>
      )}
      {streak > 0 && (
        <span className="inline-flex items-center gap-1 rounded-full bg-a-orange/25 text-a-orange-ink px-2 py-0.5 font-medium">
          <Flame className="size-3" aria-hidden="true" /> {streak}-day streak
        </span>
      )}
    </div>
  );
});

const TabBar = memo(function TabBar({ pathname, onDashboard }: { pathname: string; onDashboard: boolean }) {
  const isActive = (to: string) =>
    to === "/raman" ? pathname === "/raman" || pathname === "/raman/" : pathname.startsWith(to);
  return (
    <nav
      aria-label="Raman sections"
      className={`flex gap-1 overflow-x-auto -mx-1 px-1 ${onDashboard ? "" : "pb-1 border-b border-canvas-hairline"}`}
    >
      {TABS.map((t) => {
        const Icon = t.icon;
        const active = isActive(t.to);
        return (
          <Link
            key={t.to}
            to={t.to}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition ${
              active
                ? "bg-canvas-ink text-canvas-bg"
                : "text-canvas-ink/70 hover:text-canvas-ink hover:bg-canvas-bg-alt/70"
            }`}
          >
            <Icon className="size-4" aria-hidden="true" />
            {t.label}
            {t.badge && (
              <span className="ml-1 rounded-full bg-a-yellow/40 px-1.5 py-0.5 text-[10px] font-semibold text-a-yellow-ink">
                {t.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
});


function RamanWorkspace() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const onDashboard = pathname === "/raman" || pathname === "/raman/";

  return (
    <AppShell>
      <EmbeddedProvider>
        <div className="min-w-0 space-y-4">
          {!onDashboard && <ContextStrip />}
          <TabBar pathname={pathname} onDashboard={onDashboard} />
          <SectionErrorBoundary label="Raman workspace">
            <Outlet />
          </SectionErrorBoundary>
        </div>
      </EmbeddedProvider>
    </AppShell>
  );
}

