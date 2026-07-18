import { createFileRoute, isRedirect, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { StudyWorkspace } from "@/components/ai/study-workspace";
import { ErrorBoundary } from "@/components/site/error-boundary";
import { ExamContextBridge } from "@/components/exam/exam-context-bridge";
import { ExamContextProvider } from "@/contexts/exam-context";
import { UniversalCommandCenter } from "@/components/command-center/universal-command-center";
import { AppShell } from "@/components/site/app-shell";
import { RouteFade } from "@/components/interaction";


export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    let sessionUserId: string | null = null;
    console.info("[P0][AuthGate] beforeLoad:start", {
      href: location.href,
      pathname: location.pathname,
    });
    try {
      console.info("[P0][AuthGate] getSession:start", {
        href: location.href,
      });
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) {
        console.error("[P0][AuthGate] getSession:error", {
          message: sessionError.message,
          stack: sessionError.stack,
          path: location.href,
        });
      }
      sessionUserId = sessionData.session?.user?.id ?? null;
      console.info("[P0][AuthGate] getSession:success", {
        href: location.href,
        hasSession: !!sessionData.session,
        userId: sessionUserId,
      });

      console.info("[P0][AuthGate] getUser:validate:start", {
        href: location.href,
        sessionUserId,
      });
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        console.error("[P0][AuthGate] getUser:validate:error", {
          message: userError?.message ?? "No validated user returned",
          stack: userError?.stack,
          path: location.href,
          sessionUserId,
        });
        try {
          await supabase.auth.signOut({ scope: "local" });
        } catch (signOutError) {
          console.warn("[P0][AuthGate] local signOut failed", {
            message: signOutError instanceof Error ? signOutError.message : String(signOutError),
            path: location.href,
          });
        }
        console.info("[P0][AuthGate] redirect:invalid-session", {
          from: location.href,
          to: "/auth",
        });
        throw redirect({
          to: "/auth",
          search: { redirect: location.href },
        });
      }

      console.info("[P0][AuthGate] getUser:validate:success", {
        href: location.href,
        userId: userData.user.id,
      });

      console.info("[P0][AuthGate] beforeLoad:allow", {
        href: location.href,
        userId: userData.user.id,
      });
      return { user: userData.user };
    } catch (error) {
      if (isRedirect(error)) throw error;
      console.error("[P0][AuthGate] getSession:threw", {
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        path: location.href,
      });
    }

    console.info("[P0][AuthGate] redirect:no-validated-session", {
      from: location.href,
      to: "/auth",
    });
    throw redirect({
      to: "/auth",
      search: { redirect: location.href },
    });
  },
  component: () => (
    <ErrorBoundary boundary="authenticated_ai_routes">
      <ExamContextProvider>
        <ExamContextBridge />
        <AppShell>
          <RouteFade>
            <Outlet />
          </RouteFade>
        </AppShell>
        <StudyWorkspace />
        <UniversalCommandCenter />
      </ExamContextProvider>
    </ErrorBoundary>
  ),
});
