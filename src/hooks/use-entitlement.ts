/**
 * Shared entitlement lookup.
 *
 * Every Raman/Mentor surface that gates on a Premium capability should
 * subscribe through this hook so React Query dedupes by key AND every
 * consumer uses the same `staleTime`. This turns "three components,
 * three fetch races" into "one owner, N cheap subscribers".
 */
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { checkEntitlement, type EntitlementResponse } from "@/integrations/entitlements";

const ENTITLEMENT_STALE_MS = 60_000;

export function useEntitlement(key: string) {
  const { user } = useAuth();
  return useQuery<EntitlementResponse>({
    queryKey: ["entitlement", key, user?.id],
    enabled: !!user?.id,
    staleTime: ENTITLEMENT_STALE_MS,
    gcTime: 5 * 60_000,
    queryFn: () => checkEntitlement(user!.id, { key }),
  });
}
