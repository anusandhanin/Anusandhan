// Developer-only AI health snapshot. Returns current provider health,
// circuit-breaker state, latency, and error stats. Requires a signed-in user
// so unauthenticated visitors can't scrape provider telemetry.

import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { getHealthSnapshot } from "@/server/ai/resilience.server";
import { chainFor } from "@/server/ai/routing.server";

async function requireAuth(request: Request) {
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return false;
  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } },
  );
  const { data, error } = await supabase.auth.getUser();
  return !error && !!data.user;
}

export const Route = createFileRoute("/api/ai/health")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const ok = await requireAuth(request);
        if (!ok) return new Response("Unauthorized", { status: 401 });
        return Response.json({
          providers: getHealthSnapshot(),
          chains: {
            default: chainFor("default"),
            quiz: chainFor("quiz"),
            mock: chainFor("mock"),
            doubt: chainFor("doubt"),
            flashcards: chainFor("flashcards"),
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
