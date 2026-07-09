/**
 * Entitlement server functions (Prompt 21.5).
 *
 * User-scoped. Returns the current plan snapshot to the UI so it can
 * render gates and quota bars without duplicating the rule set.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getEntitlements } from "@/integrations/entitlements";
import type { UserEntitlementSnapshot } from "@/integrations/entitlements";
import { listPlans, type Plan } from "@/integrations/payments";

type Ctx = { userId: string };

export const getMyEntitlements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<UserEntitlementSnapshot> => {
    const { userId } = context as Ctx;
    return getEntitlements(userId);
  });

export const listAvailablePlans = createServerFn({ method: "GET" }).handler(
  async (): Promise<Plan[]> => listPlans(),
);
