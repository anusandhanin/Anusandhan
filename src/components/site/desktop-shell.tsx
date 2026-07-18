import { useEffect, type ReactNode } from "react";
import { DesktopSidebar } from "./desktop-sidebar";
import { DesktopContextPanel } from "./desktop-context-panel";
import { DesktopBreadcrumbs } from "./desktop-breadcrumbs";
import { GlobalQuickActions } from "./global-quick-actions";
import { WorkspaceSidebar } from "./workspace-sidebar";
import { useDesktopPanels } from "@/hooks/use-desktop-panels";

/**
 * Desktop workspace shell.
 *
 * Layout: Sidebar → Main (Breadcrumb → optional ActionBar → children) → Right Context Panel.
 * Max content width: ~1500-1600px so the workspace uses available real estate.
 *
 * Right panel responsive behaviour:
 *  - ≥1440px (2xl): expanded by default.
 *  - 1024-1440px (lg-xl): collapsed to a 52px icon rail by default;
 *    user can expand and the choice is persisted.
 *  - <1024px: handled by AppShell via a slide-out drawer, not here.
 */
export function DesktopShell({
  children,
  contextPanel,
  contextTitle,
  hideBreadcrumbs,
  actionBar,
}: {
  children: ReactNode;
  contextPanel?: ReactNode;
  contextTitle?: string;
  hideBreadcrumbs?: boolean;
  actionBar?: ReactNode;
}) {
  const { leftCollapsed, toggleLeft, rightCollapsed, setRightCollapsed, toggleRight } = useDesktopPanels();

  // First-run heuristic: collapse the right panel on narrower desktops
  // (1024–1440), leave it expanded on wide screens. Only runs when the
  // user hasn't set a preference yet.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const hasPref = window.localStorage.getItem("desktop:right:collapsed");
      if (hasPref != null) return;
      if (window.innerWidth < 1440) setRightCollapsed(true);
    } catch {
      /* noop */
    }
  }, [setRightCollapsed]);

  return (
    <div className="hidden lg:flex min-h-[calc(100dvh-3.5rem)] w-full">
      <DesktopSidebar collapsed={leftCollapsed} onToggle={toggleLeft} />
      <WorkspaceSidebar />

      <main className="flex-1 min-w-0 py-4 px-4 xl:px-6">
        <div className="mx-auto w-full max-w-[1500px] 2xl:max-w-[1600px]">
          {!hideBreadcrumbs && <DesktopBreadcrumbs />}
          {actionBar ? (
            <div className="mb-4 flex items-center gap-2">{actionBar}</div>
          ) : null}
          {children}
        </div>
      </main>

      {contextPanel ? (
        <DesktopContextPanel
          title={contextTitle}
          collapsed={rightCollapsed}
          onToggle={toggleRight}
        >
          {contextPanel}
        </DesktopContextPanel>
      ) : null}

      <GlobalQuickActions />
    </div>
  );
}
