import { QueryClient } from "@tanstack/react-query";
import { createRouter, Link, useRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

function DefaultError({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  return (
    <div className="min-h-[60vh] grid place-items-center px-4 animate-scale-in">
      <div className="max-w-md text-center space-y-3">
        <div aria-hidden className="mx-auto size-12 rounded-2xl bg-destructive/10 text-destructive grid place-items-center text-2xl">!</div>
        <h2 className="text-lg font-heading font-bold">This page didn't load</h2>
        <p className="text-sm text-muted-foreground">
          Something went wrong on our end — your work is safe. Try again, or head back home and pick up from there.
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="press h-11 px-5 rounded-full bg-brand text-brand-foreground text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Try again
          </button>
          <Link
            to="/"
            className="press h-11 px-5 rounded-full border border-border bg-background text-sm font-semibold grid place-items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function DefaultNotFound() {
  return (
    <div className="min-h-[60vh] grid place-items-center px-4">
      <div className="max-w-md text-center space-y-3">
        <div className="text-5xl font-heading font-extrabold">404</div>
        <h2 className="text-lg font-heading font-bold">Page not found</h2>
        <p className="text-sm text-muted-foreground">
          The page you're looking for doesn't exist or was moved.
        </p>
        <Link
          to="/"
          className="inline-flex h-11 px-5 items-center rounded-full bg-brand text-brand-foreground text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}

export const getRouter = () => {
  // Global QueryClient defaults tuned to reduce Lovable Run Credit usage.
  // - staleTime 60s: dedupes identical queries fired during route/tab transitions
  //   and prevents refetch storms on remount.
  // - gcTime 5min: keeps cached results warm across navigation.
  // - refetchOnWindowFocus off: prevents a wave of DB/AI calls every time the
  //   tab regains focus (previously the single biggest source of background spend).
  // - refetchOnReconnect off: same rationale for flaky mobile networks.
  // - retry 1: one retry instead of the default 3× exponential backoff.
  // Individual queries can still override any of these values.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        retry: 1,
      },
      mutations: { retry: 0 },
    },
  });

  if (import.meta.env.DEV && typeof window !== "undefined") {
    // Dev-only, browser-only: these attach to window/history, which don't exist during SSR.
    // Vite tree-shakes the dynamic imports out of production bundles.
    import("./lib/dev/query-monitor").then((m) => m.attachQueryMonitor(queryClient));
    import("./lib/query-telemetry").then((m) => m.attachTelemetry(queryClient));
  }

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: DefaultError,
    defaultNotFoundComponent: DefaultNotFound,
  });

  return router;
};
