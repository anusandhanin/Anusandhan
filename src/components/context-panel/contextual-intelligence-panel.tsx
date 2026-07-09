import { useLocation } from "@tanstack/react-router";
import { widgetsForRoute, panelTitleForRoute } from "./panel-registry";

/**
 * Contextual Intelligence Panel content — a scrollable list of widget
 * cards that changes with the current workspace. Rendered inside the
 * existing DesktopContextPanel shell (collapsible / icon rail) on
 * desktop, and inside a Sheet drawer on tablet / mobile.
 */
export function ContextualIntelligencePanel() {
  const { pathname } = useLocation();
  const widgets = widgetsForRoute(pathname);
  return (
    <div className="flex flex-col gap-2">
      {widgets}
    </div>
  );
}

export function useContextPanelTitle() {
  const { pathname } = useLocation();
  return panelTitleForRoute(pathname);
}
