import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";

function safeRedirectPath(value: string | null | undefined): string {
  if (!value) return "/dashboard";
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return "/dashboard";
    if (url.pathname === "/auth" || url.pathname === "/auth-callback") return "/dashboard";
    return `${url.pathname}${url.search}${url.hash}` || "/dashboard";
  } catch {
    return value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
  }
}

async function waitForSession() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user) return data.session;
    await new Promise((resolve) => window.setTimeout(resolve, 150));
  }
  return null;
}

export const Route = createFileRoute("/auth-callback")({
  head: () => ({
    meta: [
      { title: "Finishing sign in — Anusandhan" },
      { name: "description", content: "Completing your Anusandhan sign-in securely." },
    ],
  }),
  component: AuthCallbackPage,
});

function AuthCallbackPage() {
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    async function finishSignIn() {
      const params = new URLSearchParams(window.location.search);
      const next = safeRedirectPath(params.get("next") ?? params.get("redirect"));
      const code = params.get("code");

      try {
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) console.error("[AuthCallback] code exchange failed", error);
        }

        const session = await waitForSession();
        if (cancelled) return;

        if (session?.user) {
          navigate({ to: next as never, replace: true });
          return;
        }

        navigate({ to: "/auth", search: { redirect: next }, replace: true });
      } catch (error) {
        console.error("[AuthCallback] sign-in completion failed", error);
        if (!cancelled) navigate({ to: "/auth", search: { redirect: next }, replace: true });
      }
    }

    void finishSignIn();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return (
    <div className="min-h-dvh bg-surface flex items-center justify-center px-4">
      <div className="text-center space-y-3">
        <div className="mx-auto size-11 rounded-full bg-brand-soft text-brand grid place-items-center">
          <Loader2 className="size-5 animate-spin" />
        </div>
        <h1 className="font-heading text-xl font-bold text-foreground">Finishing sign in</h1>
        <p className="text-sm text-muted-foreground">Taking you back to your workspace…</p>
      </div>
    </div>
  );
}