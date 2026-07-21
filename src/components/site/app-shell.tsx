import { useLocation } from "@tanstack/react-router";
import { createContext, useContext, type ReactNode } from "react";
import { SiteHeader } from "./header";
import { useAuth } from "@/lib/auth";
import { DesktopShell } from "./desktop-shell";
import { DesktopAuthHeader } from "./desktop-auth-header";
import { WorkspaceChipRail } from "./workspace-sidebar";
import { useOnboardingGate } from "@/hooks/use-onboarding-gate";
import { ProductTour } from "@/components/first-run";
import { OfflineBanner } from "@/components/reliability";
import { MobileBottomNav } from "./mobile-bottom-nav";
import { MobileTopBar } from "./mobile-top-bar";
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
import { ScrollProgress } from "@/components/ui/scroll-progress";
import { publishContext } from "@/lib/raman-everywhere";
import { RC8Provider } from "@/lib/rc8";
import { installUnifiedIntelligence } from "@/lib/unified-intelligence";

/**
 * Signals to nested `<AppShell>` instances that an outer shell is already
 * mounted, so they should render children as a passthrough. This makes
 * `AppShell` idempotent per Experience System v1 — the shell lives in
 * `_authenticated/route.tsx` and any legacy per-route wrapping is a no-op.
 */
const AppShellMountedContext = createContext(false);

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
  const alreadyMounted = useContext(AppShellMountedContext);
  if (alreadyMounted) {
    // Outer AppShell owns chrome. Just render children so we never
    // stack two shells / two headers / two mobile nav bars.
    return <>{children}</>;
  }

  const embedded = useIsEmbedded();
  const { pathname } = useLocation();

  const { user } = useAuth();
  useOnboardingGate();

  useEffect(() => {
    // Idempotent — wires RC6 cross-feature events into the unified timeline.
    return installUnifiedIntelligence();
  }, []);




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
    <AppShellMountedContext.Provider value={true}>
    <RC8Provider>
    <div className="min-h-dvh bg-surface overflow-x-hidden">
      <ScrollProgress />
      <OfflineBanner />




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
      
      {user ? (
        <div className="lg:hidden print:hidden">
          <WorkspaceChipRail />
        </div>
      ) : null}
      <div className="lg:hidden max-w-7xl mx-auto px-4 py-4 pb-28">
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
      {user ? <ProductTour /> : null}
    </div>
    </RC8Provider>
    </AppShellMountedContext.Provider>
  );
}
