// Redirects signed-in users to /onboarding until they finish or explicitly skip.
// Runs on every authenticated page mount via AppShell. Cheap: one profile row read.

import { useEffect } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

const PUBLIC_TO_ONBOARDING = new Set<string>([
  "/onboarding",
  "/auth",
  "/",
]);

export function useOnboardingGate() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const { data } = useQuery({
    queryKey: ["profile-onboarding", user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("onboarding_completed_at, onboarding_skipped_at")
        .eq("id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (!user || !data) return;
    if (data.onboarding_completed_at || data.onboarding_skipped_at) return;
    if (PUBLIC_TO_ONBOARDING.has(pathname)) return;
    navigate({ to: "/onboarding", replace: true });
  }, [user, data, pathname, navigate]);
}
