/**
 * P23.1 celebration server functions.
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface CelebrationEvent {
  id: string;
  kind: string;
  payload: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export const getPendingCelebrations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CelebrationEvent[]> => {
    const { supabase, userId } = context;
    const { data } = await supabase
      .from("celebration_events")
      .select("id,kind,payload,created_at")
      .eq("user_id", userId)
      .is("seen_at", null)
      .order("created_at", { ascending: true })
      .limit(20);
    return (data ?? []).map((row) => ({
      id: row.id as string,
      kind: row.kind as string,
      payload: (row.payload ?? {}) as Record<string, string | number | boolean | null>,
      createdAt: row.created_at as string,
    }));
  });

export const markCelebrationSeen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await supabase
      .from("celebration_events")
      .update({ seen_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", userId);
    return { ok: true };
  });
