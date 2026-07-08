import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { StudyWorkspace } from "@/components/ai/study-workspace";
import { ErrorBoundary } from "@/components/site/error-boundary";
import { ExamContextBridge } from "@/components/exam/exam-context-bridge";
import { UniversalCommandCenter } from "@/components/command-center/universal-command-center";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    let session = null;
    console.info("[P0][AuthGate] beforeLoad:start", {
      href: location.href,
      pathname: location.pathname,
    });
    try {
      console.info("[P0][AuthGate] getSession:start", {
        href: location.href,
      });
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.error("[P0][AuthGate] getSession:error", {
          message: error.message,
          stack: error.stack,
          path: location.href,
        });
      }
      session = data.session;
      console.info("[P0][AuthGate] getSession:success", {
        href: location.href,
        hasSession: !!session,
        userId: session?.user?.id ?? null,
      });
    } catch (error) {
      console.error("[P0][AuthGate] getSession:threw", {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        path: location.href,
      });
    }

    if (!session?.user) {
      console.info("[P0][AuthGate] redirect:no-session", {
        from: location.href,
        to: "/auth",
      });
      throw redirect({
        to: "/auth",
        search: { redirect: location.href },
      });
    }
    console.info("[P0][AuthGate] beforeLoad:allow", {
      href: location.href,
      userId: session.user.id,
    });
    return { user: session.user };
  },
  component: () => (
    <ErrorBoundary boundary="authenticated_ai_routes">
      <ExamContextBridge />
      <Outlet />
      <StudyWorkspace />
      <UniversalCommandCenter />
    </ErrorBoundary>
  ),
});
