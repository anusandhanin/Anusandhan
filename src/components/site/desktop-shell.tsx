import type { ReactNode } from "react";
import { DesktopSidebar } from "./desktop-sidebar";
import { DesktopContextPanel } from "./desktop-context-panel";
import { DesktopBreadcrumbs } from "./desktop-breadcrumbs";
import { useDesktopPanels } from "@/hooks/use-desktop-panels";

export function DesktopShell({
  children,
  contextPanel,
  contextTitle,
  hideBreadcrumbs,
}: {
  children: ReactNode;
  contextPanel?: ReactNode;
  contextTitle?: string;
  hideBreadcrumbs?: boolean;
}) {
  const { leftCollapsed, toggleLeft, rightCollapsed, toggleRight } = useDesktopPanels();

  return (
    <div className="hidden lg:flex min-h-[calc(100dvh-3.5rem)] w-full">
      <DesktopSidebar collapsed={leftCollapsed} onToggle={toggleLeft} />

      <main className="flex-1 min-w-0 py-4 px-4 xl:px-6">
        <div className="mx-auto w-full max-w-[1400px] 2xl:max-w-[1600px]">
          {!hideBreadcrumbs && <DesktopBreadcrumbs />}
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
    </div>
  );
}
