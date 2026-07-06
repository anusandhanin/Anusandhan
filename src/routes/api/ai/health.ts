// Admin-only AI operations snapshot: provider health, circuit-breaker state,
// per-kind routing chains, and cost intelligence (approximate). Requires an
// authenticated user with the `admin` role.

import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { getHealthSnapshot, getCostSnapshot } from "@/server/ai/resilience.server";
import { chainFor } from "@/server/ai/routing.server";
import { getRecoverySnapshot, listRecentTraces } from "@/server/ai/recovery.server";

async function requireAdmin(request: Request): Promise<boolean> {
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return false;
  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } },
  );
  const { data: userData, error } = await supabase.auth.getUser();
  if (error || !userData.user) return false;
  const { data: role } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userData.user.id)
    .eq("role", "admin")
    .maybeSingle();
  return !!role;
}

export const Route = createFileRoute("/api/ai/health")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const ok = await requireAdmin(request);
        if (!ok) return new Response("Forbidden", { status: 403 });
        return Response.json({
          providers: getHealthSnapshot(),
          cost: getCostSnapshot(),
          recovery: getRecoverySnapshot(),
          recentTraces: listRecentTraces(25),
          chains: {
            default: chainFor("default"),
            quiz: chainFor("quiz"),
            mock: chainFor("mock"),
            doubt: chainFor("doubt"),
            flashcards: chainFor("flashcards"),
            notes: chainFor("notes"),
            mentor: chainFor("mentor"),
          },
          env: {
            forcedProvider: process.env.AI_PROVIDER ?? null,
            defaultModel: process.env.AI_DEFAULT_MODEL ?? null,
          },
          at: new Date().toISOString(),
        });
      },
    },
  },
});
