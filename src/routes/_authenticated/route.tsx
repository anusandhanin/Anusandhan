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
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.error("[AuthGate] session lookup failed", {
          message: error.message,
          path: location.href,
        });
      }
      session = data.session;
    } catch (error) {
      console.error("[AuthGate] session lookup threw", {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        path: location.href,
      });
    }

    if (!session?.user) {
      throw redirect({
        to: "/auth",
        search: { redirect: location.href },
      });
    }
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
