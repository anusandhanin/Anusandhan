/**
 * Learning OS Runtime — canonical types (Phase 1).
 *
 * Contract-only. No business logic, no feature knowledge, no UI.
 * Every capability plugs in through these shapes; the rest of the
 * runtime (launcher, sessions, discovery, recommendation, workflow,
 * search, navigation, telemetry, artifact store, graph) reads and
 * writes only these types.
 *
 * Additive: the running application is untouched. Nothing in
 * src/routes/** or src/components/** imports this namespace yet.
 */

// -------- identity --------

export type CapabilityId = string;
export type ArtifactId = string;
export type ConceptId = string;
export type SessionId = string;
export type WorkflowId = string;
export type UserId = string;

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
  | "continue-learning"
  | "workflow";

export type Entitlement = "free" | "premium" | "admin";

// -------- artifacts --------

export type ArtifactKind =
  | "chapter"
  | "pdf"
  | "note"
  | "flashcard-deck"
  | "flashcard-review"
  | "quiz"
  | "quiz-attempt"
  | "mock-blueprint"
  | "mock-attempt"
  | "mind-map"
  | "summary"
  | "whiteboard"
  | "bookmark"
  | "mistake"
  | "concept"
  | "revision-item"
  | "plan"
  | "plan-item"
  | "mission"
  | "raman-thread"
  | "raman-memory";

export interface LearningArtifact<TPayload = unknown> {
  id: ArtifactId;
  kind: ArtifactKind;
  capabilityId: CapabilityId;
  ownerId: UserId;
  conceptIds: ConceptId[];
  parentArtifactIds: ArtifactId[];
  title?: string;
  createdAt: string;
  updatedAt: string;
  payload: TPayload;
}

// -------- launch / resume --------

export interface LaunchContext {
  chapterId?: string;
  subjectId?: string;
  examId?: string;
  conceptId?: ConceptId;
  artifactId?: ArtifactId;
  workspace?: OwnerSurface;
  fromCapabilityId?: CapabilityId;
  fromSurface?: LaunchSurface;
  ramanThreadId?: string;
  extra?: Record<string, unknown>;
}

export interface LaunchRequest {
  capability: CapabilityId;
  context?: LaunchContext;
  surface?: LaunchSurface;
  correlationId?: string;
}

export interface LaunchResult {
  ok: boolean;
  sessionId?: SessionId;
  route?: string; // implementation detail — resolved by capability
  reason?: string;
}

// -------- sessions --------

export type SessionStatus =
  | "pending"
  | "active"
  | "paused"
  | "completed"
  | "cancelled";

export interface ResumeSnapshot {
  scrollY?: number;
  selection?: { start: number; end: number; text?: string };
  aiContext?: Record<string, unknown>;
  formState?: Record<string, unknown>;
}

export interface LearningSession {
  id: SessionId;
  userId: UserId;
  capabilityId: CapabilityId;
  status: SessionStatus;
  context: LaunchContext;
  artifactIds: ArtifactId[];
  snapshot?: ResumeSnapshot;
  startedAt: string;
  updatedAt: string;
  completedAt?: string;
  workflowId?: WorkflowId;
  parentSessionId?: SessionId;
}

// -------- capability manifest --------

export interface CapabilitySignals {
  difficulty: 1 | 2 | 3 | 4 | 5;
  estimatedMinutes: number;
  examRelevance: number; // 0..1
  revisionValue: number; // 0..1
  produces: ArtifactKind[];
  requires: ArtifactKind[];
  prerequisites: CapabilityId[];
}

export interface CapabilityTelemetryContract {
  events: string[];
  metrics?: string[];
}

export interface CapabilityPermissions {
  entitlements: Entitlement[];
  audience: "user" | "admin" | "internal";
}

export type SearchIntentMatcher = (query: string) => number; // 0..1 relevance

export interface CapabilityDeclaration {
  id: CapabilityId;
  name: string;
  description: string;
  ownerSurface: OwnerSurface;
  launchSurfaces: LaunchSurface[];
  entryRoutes: string[]; // implementation detail; runtime never publishes these
  featureFlags: string[]; // empty = always-on

  signals: CapabilitySignals;
  permissions: CapabilityPermissions;
  telemetry: CapabilityTelemetryContract;

  supportsResume: boolean;
  supportsRaman: boolean;
  supportsSearch: boolean;
  supportsRecommendations: boolean;
  supportsWorkflow: boolean;
  supportsOffline: boolean;

  searchKeywords: string[];
  searchIntents?: SearchIntentMatcher[];
}

// -------- runtime hooks (capabilities implement these) --------

export interface CapabilityRuntimeHooks {
  launch(req: LaunchRequest, session: LearningSession): Promise<LaunchResult> | LaunchResult;
  resume?(session: LearningSession): Promise<LaunchResult> | LaunchResult;
  recommend?(ctx: RecommendationContext): Promise<RuntimeRecommendation[]> | RuntimeRecommendation[];
  discover?(ctx: DiscoveryContext): Promise<DiscoveryEntry[]> | DiscoveryEntry[];
  afterCompletion?(session: LearningSession): Promise<WorkflowSuggestion[]> | WorkflowSuggestion[];
}

export interface RegisteredCapability {
  declaration: CapabilityDeclaration;
  hooks: CapabilityRuntimeHooks;
}

// -------- discovery / recommendation --------

export type DiscoveryLane =
  | "continue"
  | "recommended"
  | "recent"
  | "revision-due"
  | "quest"
  | "weak-topics"
  | "exam-tasks";

export interface DiscoveryContext {
  userId: UserId;
  currentSurface?: OwnerSurface;
  timeOfDay?: "morning" | "afternoon" | "evening" | "night";
  availableMinutes?: number;
  emphasise?: "learn" | "revise" | "practice" | "mock" | "explore";
}

export interface DiscoveryEntry {
  lane: DiscoveryLane;
  capabilityId: CapabilityId;
  headline: string;
  reason: string;
  priority: number;
  context?: LaunchContext;
}

export interface RecommendationContext extends DiscoveryContext {
  masteredCapabilities?: CapabilityId[];
  weakConcepts?: ConceptId[];
  streakDays?: number;
  fatigueScore?: number; // 0..1
  confidence?: number; // 0..1
}

export interface RuntimeRecommendation {
  capabilityId: CapabilityId;
  score: number;
  reason: string;
  context?: LaunchContext;
}

// -------- workflow --------

export interface WorkflowSuggestion {
  nextCapabilityId: CapabilityId;
  reason: string;
  context?: LaunchContext;
}

export interface WorkflowStep {
  capabilityId: CapabilityId;
  context?: LaunchContext;
  optional?: boolean;
}

export interface LearningWorkflow {
  id: WorkflowId;
  name: string;
  steps: WorkflowStep[];
}

// -------- telemetry --------

export type TelemetryEventName =
  | "capability.registered"
  | "capability.launched"
  | "capability.resumed"
  | "capability.started"
  | "capability.completed"
  | "capability.cancelled"
  | "capability.paused"
  | "capability.generated"
  | "capability.recommended"
  | "capability.shared"
  | "capability.revisited"
  | "workflow.started"
  | "workflow.step-advanced"
  | "workflow.completed"
  | "artifact.created"
  | "artifact.updated"
  | "artifact.deleted"
  | "search.performed";

export interface TelemetryEvent {
  name: TelemetryEventName;
  userId?: UserId;
  capabilityId?: CapabilityId;
  sessionId?: SessionId;
  artifactId?: ArtifactId;
  workflowId?: WorkflowId;
  correlationId?: string;
  at: string;
  payload?: Record<string, unknown>;
}

// -------- graph --------

export type GraphNodeKind =
  | "student"
  | "capability"
  | "artifact"
  | "concept"
  | "mastery"
  | "recommendation";

export interface GraphNode {
  id: string;
  kind: GraphNodeKind;
  label?: string;
  data?: Record<string, unknown>;
}

export type GraphEdgeKind =
  | "uses"
  | "produces"
  | "covers"
  | "mastered"
  | "recommends"
  | "prerequisite"
  | "derivedFrom";

export interface GraphEdge {
  from: string;
  to: string;
  kind: GraphEdgeKind;
  weight?: number;
}
