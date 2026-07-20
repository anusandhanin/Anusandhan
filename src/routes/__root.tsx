import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { ThemeProvider } from "../lib/theme";
import { AuthProvider } from "../lib/auth";
import { StudyContextProvider } from "../lib/study-context";
import { NovaLauncher } from "../components/nova/nova-launcher";
import { supabase } from "../integrations/supabase/client";

// Dev-only panel; import.meta.env.DEV false branch is dead-code-eliminated
// by Vite so the module never enters the production bundle.
const QueryMonitorPanel = import.meta.env.DEV
  ? lazy(() => import("../lib/query-telemetry/dashboard").then((m) => ({ default: m.TelemetryDashboard })))
  : null;

function NotFoundComponent() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link to="/" className="inline-flex items-center justify-center rounded-full bg-brand px-5 py-2 text-sm font-semibold text-brand-foreground">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  const currentRoute = useRouterState({ select: (state) => state.location.href });
  useEffect(() => {
    const timestamp = new Date().toISOString();
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      console.error("[P0][TanStackRootErrorBoundary]", {
        message: error.message,
        stack: error.stack,
        componentStack: "TanStack root route error boundary — no React componentStack available here",
        currentRoute,
        currentUser: data.session?.user ? { id: data.session.user.id, email: data.session.user.email ?? null } : null,
        sessionLookupError: sessionError?.message ?? null,
        timestamp,
      });
    }).catch((sessionError) => {
      console.error("[P0][TanStackRootErrorBoundary]", {
        message: error.message,
        stack: error.stack,
        componentStack: "TanStack root route error boundary — no React componentStack available here",
        currentRoute,
        currentUser: null,
        sessionLookupError: sessionError instanceof Error ? sessionError.message : String(sessionError),
        timestamp,
      });
    });
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [currentRoute, error]);
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight">This page didn't load</h1>
        <p className="mt-2 text-sm text-muted-foreground">Something went wrong. Try refreshing.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-brand-foreground"
          >
            Try again
          </button>
          <Link to="/" className="rounded-full border border-border bg-background px-4 py-2 text-sm font-medium">Go home</Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Anusandhan — Learn smarter for school, college, and exams" },
      { name: "description", content: "Anusandhan is an AI-ready learning platform with quizzes, flashcards, notes, streaks, and leaderboards for school, college, and competitive exam students." },
      { property: "og:title", content: "Anusandhan — Modern learning platform" },
      { property: "og:description", content: "Quizzes, flashcards, notes, streaks and leaderboards for every learner." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800&family=Inter:wght@400;500;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;0,8..60,700;1,8..60,400;1,8..60,600&family=Instrument+Serif:ital@0;1&family=Caveat:wght@500;600;700&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useEffect(() => {
    const logGlobalError = (payload: {
      kind: "window.onerror" | "window.onunhandledrejection";
      message?: unknown;
      source?: unknown;
      lineno?: unknown;
      colno?: unknown;
      error?: unknown;
      reason?: unknown;
    }) => {
      const timestamp = new Date().toISOString();
      void supabase.auth.getSession().then(({ data, error: sessionError }) => {
        const thrown = payload.error ?? payload.reason;
        console.error("[P0][GlobalError]", {
          ...payload,
          errorMessage: thrown instanceof Error ? thrown.message : payload.message,
          errorStack: thrown instanceof Error ? thrown.stack : undefined,
          currentRoute: window.location.href,
          currentUser: data.session?.user ? { id: data.session.user.id, email: data.session.user.email ?? null } : null,
          sessionLookupError: sessionError?.message ?? null,
          timestamp,
        });
      }).catch((sessionError) => {
        const thrown = payload.error ?? payload.reason;
        console.error("[P0][GlobalError]", {
          ...payload,
          errorMessage: thrown instanceof Error ? thrown.message : payload.message,
          errorStack: thrown instanceof Error ? thrown.stack : undefined,
          currentRoute: window.location.href,
          currentUser: null,
          sessionLookupError: sessionError instanceof Error ? sessionError.message : String(sessionError),
          timestamp,
        });
      });
    };

    window.onerror = (message, source, lineno, colno, error) => {
      logGlobalError({ kind: "window.onerror", message, source, lineno, colno, error });
      return false;
    };

    window.onunhandledrejection = (event) => {
      logGlobalError({ kind: "window.onunhandledrejection", reason: event.reason });
    };

    return () => {
      window.onerror = null;
      window.onunhandledrejection = null;
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <StudyContextProvider>
            <Outlet />
            <NovaLauncher />
            <Toaster position="top-right" richColors />
            {QueryMonitorPanel ? (
              <Suspense fallback={null}>
                <QueryMonitorPanel />
              </Suspense>
            ) : null}
          </StudyContextProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
