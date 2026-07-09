/**
 * Entitlements integration barrel (Prompt 21.5).
 */
export * from "./types";
export {
  getEntitlements,
  checkEntitlement,
  consumeEntitlement,
  requireEntitlement,
  registerPlanResolver,
  registerUsageStore,
} from "./engine";
export {
  invalidateEntitlements,
  memoryUsageStore,
  __resetEntitlementsForTesting,
} from "./store";
