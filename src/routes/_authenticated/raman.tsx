import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { AppShell } from "@/components/site/app-shell";
import { EmbeddedProvider } from "@/lib/embedded-context";
import { useRamanContext } from "@/lib/raman-context";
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

type Tab = { to: string; label: string; icon: any; badge?: string; external?: boolean };

const TABS: Tab[] = [
  { to: "/raman", label: "Dashboard", icon: LayoutDashboard },
  { to: "/raman/tutor", label: "Tutor", icon: Sparkles },
  { to: "/raman/mentor", label: "Mentor ⭐", icon: Compass, badge: "Premium" },
  { to: "/raman/history", label: "History", icon: History },
  { to: "/raman/memory", label: "Memory", icon: Brain },
  { to: "/raman/uploads", label: "Uploads", icon: UploadCloud },
  { to: "/raman/planner", label: "Study Planner", icon: CalendarRange },
  { to: "/raman/insights", label: "AI Insights", icon: Lightbulb },
];

function RamanWorkspace() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isActive = (to: string) =>
    to === "/raman" ? pathname === "/raman" || pathname === "/raman/" : pathname.startsWith(to);

  return (
    <AppShell>
      <EmbeddedProvider>
        <div className="min-w-0 space-y-6">
          <nav className="flex gap-1 overflow-x-auto border-b border-border/60 pb-1 -mx-1 px-1">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = isActive(t.to);
              return (
                <Link
                  key={t.to}
                  to={t.to}
                  className={`inline-flex items-center gap-2 whitespace-nowrap rounded-t-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-primary/10 text-primary border-b-2 border-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50 border-b-2 border-transparent"
                  }`}
                >
                  <Icon className="size-4" />
                  {t.label}
                  {t.badge && (
                    <span className="ml-1 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                      {t.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
          <Outlet />
        </div>
      </EmbeddedProvider>
    </AppShell>
  );
}
