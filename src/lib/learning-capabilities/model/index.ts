/**
 * V4 Capability Model — canonical contract.
 *
 * Every capability in Anusandhan implements this shape. Nothing bypasses
 * this model. Adapters (Phase 1) live under `adapters/` and register
 * records that satisfy this contract via `registry/`.
 *
 * This file is contract-only. It defines types and helpers; it does not
 * ship any concrete capability.
 */

export type OwnerSurface =
  | "home"
  | "classroom"
  | "exam-hub"
  | "raman"
  | "profile";

export type LaunchSurface =
  | OwnerSurface
  | "search"
  | "notification"
  | "reader"
  | "raman-thread"
  | "quest"
  | "continue-learning";

export type Audience = "user" | "admin" | "internal";
export type DeprecationStatus = "active" | "deprecating" | "removed";
export type Discoverability = "primary" | "secondary" | "hidden" | "orphan";
export type Entitlement = "free" | "premium" | "admin";

export type ArtifactKind =
  | "chapter"
  | "pdf"
  | "note"
  | "flashcard-deck"
  | "quiz"
  | "quiz-attempt"
  | "mock-blueprint"
  | "mock-attempt"
  | "mind-map"
  | "whiteboard"
  | "concept"
  | "mistake"
  | "revision-item"
  | "plan"
  | "plan-item"
  | "mission"
  | "raman-thread"
  | "raman-memory";

export interface CapabilityPermissions {
  entitlements: Entitlement[];
  audience: Audience;
}

export interface CapabilityTelemetry {
  /** Emitted event names (matches `raman_analytics_events.event_name`). */
  events: string[];
  /** Metric ids surfaced to `learner_stats` / observability. */
  metrics?: string[];
}

/**
 * The canonical capability record. Every field is REQUIRED at registration
 * time — a partial record must never be registered.
 */
export interface Capability {
  // Identity
  id: string;
  name: string;
  description: string;
  primaryPurpose: string;

  // Placement
  ownerSurface: OwnerSurface;
  launchSurfaces: LaunchSurface[];
  entryRoutes: string[];

  // Data lineage
  databaseTables: string[];
  apis: string[];
  aiAgents: string[];
  inputs: ArtifactKind[];
  outputs: ArtifactKind[];

  // Graph
  relatedCapabilities: string[];
  requiredCapabilities: string[];
  producesArtifacts: ArtifactKind[];

  // Discovery
  searchKeywords: string[];
  supportsSearch: boolean;
  supportsContinueLearning: boolean;
  supportsRecommendations: boolean;
  supportsRaman: boolean;
  supportsQuest: boolean;
  supportsOffline: boolean;
  supportsAnalytics: boolean;

  // Governance
  currentDiscoverability: Discoverability;
  mergeTarget: string; // "self" or another capability id
  deprecation: DeprecationStatus;
  featureFlags: string[]; // empty = always-on
  permissions: CapabilityPermissions;
  telemetry: CapabilityTelemetry;
}

/** Compile-time assertion that a value satisfies the Capability contract. */
export function defineCapability<T extends Capability>(cap: T): T {
  return cap;
}
