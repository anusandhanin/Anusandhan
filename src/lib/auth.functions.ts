/**
 * Auth diagnostics server functions (Prompt 21.6).
 *
 * Admin-only. Exposes session and audit stats for the /admin/auth surface.
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { listActiveSessions, listAudit } from "@/integrations/auth";

type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

async function ensureAdmin({ supabase, userId }: Ctx): Promise<void> {
  const { data: role } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!role) throw new Error("Forbidden");
}

export const getAuthDiagnostics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context as Ctx);
    const sessions = listActiveSessions();
    const audit = listAudit({ limit: 50 });
    const permissionDenials = audit.filter((e) => e.outcome === "denied").length;
    return {
      activeSessions: sessions.length,
      sessions: sessions.slice(-25).reverse().map((s) => ({
        id: s.id,
        userId: s.userId,
        deviceId: s.deviceId ?? null,
        issuedAt: s.issuedAt,
        expiresAt: s.expiresAt,
        lastActivityAt: s.lastActivityAt,
        refreshCount: s.refreshCount,
      })),
      audit: audit.map((e) => ({
        id: e.id,
        timestamp: e.timestamp,
        action: String(e.action),
        actorId: e.actorId ?? null,
        targetId: e.targetId ?? null,
        outcome: e.outcome,
        metadataJson: e.metadata ? JSON.stringify(e.metadata) : null,
      })),
      permissionDenials,
    };
  });
