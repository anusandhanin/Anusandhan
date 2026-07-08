import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { StudyWorkspace } from "@/components/ai/study-workspace";
import { ErrorBoundary } from "@/components/site/error-boundary";
import { ExamContextBridge } from "@/components/exam/exam-context-bridge";
import { UniversalCommandCenter } from "@/components/command-center/universal-command-center";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user) throw redirect({ to: "/auth" });
    return { user: data.session.user };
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
