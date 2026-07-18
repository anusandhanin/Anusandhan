/**
 * Production health endpoint — GET /api/public/health
 *
 * Additive, unauthenticated, safe to poll from external monitors and status
 * pages. Returns structured JSON with per-dependency status and never leaks
 * error internals to callers.
 *
 * Response shape:
 *   {
 *     status: "ok" | "degraded" | "down",
 *     time: ISO8601,
 *     checks: {
 *       database: { status, latency_ms, error? },
 *       auth:     { status, latency_ms, error? },
 *       storage:  { status },
 *     },
 *     version: string,
 *   }
 *
 * Overall status is the worst of every check. `down` -> HTTP 503, else 200.
 */
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

type CheckStatus = "ok" | "degraded" | "down";
interface Check {
  status: CheckStatus;
  latency_ms?: number;
  error?: string;
}

async function timed<T>(fn: () => Promise<T>): Promise<{ ok: boolean; ms: number; error?: string }> {
  const t0 = Date.now();
  try {
    await fn();
    return { ok: true, ms: Date.now() - t0 };
  } catch (e) {
    return { ok: false, ms: Date.now() - t0, error: e instanceof Error ? e.message : String(e) };
  }
}

function toCheck(r: { ok: boolean; ms: number; error?: string }, degradedAboveMs = 800): Check {
  if (!r.ok) return { status: "down", latency_ms: r.ms, error: "unavailable" };
  return { status: r.ms > degradedAboveMs ? "degraded" : "ok", latency_ms: r.ms };
}

export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: async () => {
        const url = process.env.SUPABASE_URL;
        const key = process.env.SUPABASE_PUBLISHABLE_KEY;

        if (!url || !key) {
          return Response.json(
            {
              status: "down",
              time: new Date().toISOString(),
              checks: { config: { status: "down", error: "missing env" } },
            },
            { status: 503 },
          );
        }

        const supabase = createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: {
            fetch: (input, init) => {
              const h = new Headers(init?.headers);
              if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
                h.delete("Authorization");
              }
              h.set("apikey", key);
              return fetch(input, { ...init, headers: h });
            },
          },
        });

        // Cheap Data API read; profiles is publicly readable via existing policy
        // and count=head returns headers only.
        const db = await timed(async () => {
          const { error } = await supabase.from("profiles").select("id", { count: "exact", head: true }).limit(1);
          if (error) throw error;
        });

        // Auth service reachability
        const auth = await timed(async () => {
          const r = await fetch(`${url}/auth/v1/health`, {
            headers: { apikey: key },
          });
          if (!r.ok) throw new Error(`auth ${r.status}`);
        });

        // Storage reachability
        const storage = await timed(async () => {
          const r = await fetch(`${url}/storage/v1/`, { headers: { apikey: key } });
          if (r.status >= 500) throw new Error(`storage ${r.status}`);
        });

        const checks = {
          database: toCheck(db),
          auth: toCheck(auth),
          storage: toCheck(storage, 1200),
        };

        const worst: CheckStatus = Object.values(checks).reduce<CheckStatus>((w, c) => {
          if (c.status === "down") return "down";
          if (c.status === "degraded" && w !== "down") return "degraded";
          return w;
        }, "ok");

        return Response.json(
          {
            status: worst,
            time: new Date().toISOString(),
            version: process.env.APP_VERSION ?? "unknown",
            checks,
          },
          {
            status: worst === "down" ? 503 : 200,
            headers: { "Cache-Control": "no-store" },
          },
        );
      },
    },
  },
});
