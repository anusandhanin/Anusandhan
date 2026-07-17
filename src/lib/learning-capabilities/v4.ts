/**
 * V4 infrastructure barrel.
 *
 * Consumers should import from these subpaths, not from individual files:
 *
 *   import { registerCapability } from "@/lib/learning-capabilities/registry";
 *   import { defineCapability } from "@/lib/learning-capabilities/model";
 *   import { discoverHome } from "@/lib/learning-capabilities/discovery";
 *   import { searchCapabilities } from "@/lib/learning-capabilities/search";
 *   import { recommend } from "@/lib/learning-capabilities/recommendation";
 *   import { runPlan } from "@/lib/learning-capabilities/orchestration";
 *   import { emit } from "@/lib/learning-capabilities/telemetry";
 *   import { canAccess } from "@/lib/learning-capabilities/permissions";
 *   import { registerMigration } from "@/lib/learning-capabilities/migration";
 *   import { registerRoute } from "@/lib/learning-capabilities/routing";
 *
 * NOTE: The pre-V4 flat modules (capability.ts, registry.ts, search.ts,
 * orchestrator.ts, …) remain in place for the current app to keep
 * running. The V4 subdirectories above are the future source of truth;
 * adapters land in Phase 1.
 */

export * as V4Model from "./model";
export * as V4Registry from "./registry";
export * as V4Routing from "./routing";
export * as V4Discovery from "./discovery";
export * as V4Search from "./search";
export * as V4Recommendation from "./recommendation";
export * as V4Orchestration from "./orchestration";
export * as V4Telemetry from "./telemetry";
export * as V4Permissions from "./permissions";
export * as V4Migration from "./migration";
