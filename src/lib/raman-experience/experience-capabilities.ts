/**
 * Experience Capabilities.
 *
 * Declarative catalog of the AI capabilities Raman can route to. Each
 * capability maps to an existing agent / engine — this module never
 * implements one. The registry is additive: new agents can be attached
 * via `registerCapability` at platform bootstrap without touching the
 * router or planner.
 */

export type CapabilityId =
  | "exam-architect" | "syllabus-builder" | "pyq-intelligence"
  | "mock-architect" | "content-generator" | "analytics-readiness"
  | "notification-watcher" | "knowledge-graph"
  | "reader-grounding" | "notes" | "flashcards" | "practice"
  | "revision" | "spaced-repetition" | "daily-mission"
  | "learning-intelligence" | "study-session"
  | "ai-orchestrator" | "evaluation" | "continuous-learning"
  | "observability" | "performance";

export type CapabilityDescriptor = {
  id: CapabilityId;
  label: string;
  producer: string;       // internal producer id (agent / engine)
  supports_streaming: boolean;
  requires_grounding: boolean;
  categories: Array<"content" | "planning" | "assessment" | "coaching" | "operations">;
};

const registry = new Map<CapabilityId, CapabilityDescriptor>();

function seed(desc: CapabilityDescriptor): void {
  if (!registry.has(desc.id)) registry.set(desc.id, desc);
}

seed({ id: "exam-architect",        label: "Exam Architect",          producer: "exam-architect",        supports_streaming: false, requires_grounding: true,  categories: ["planning"] });
seed({ id: "syllabus-builder",      label: "Syllabus Builder",        producer: "syllabus-builder",      supports_streaming: false, requires_grounding: true,  categories: ["planning"] });
seed({ id: "pyq-intelligence",      label: "PYQ Intelligence",        producer: "pyq-intelligence",      supports_streaming: false, requires_grounding: true,  categories: ["assessment"] });
seed({ id: "mock-architect",        label: "Mock Architect",          producer: "mock-architect",        supports_streaming: false, requires_grounding: true,  categories: ["assessment"] });
seed({ id: "content-generator",     label: "Content Generator",       producer: "content-generator",     supports_streaming: true,  requires_grounding: true,  categories: ["content"] });
seed({ id: "analytics-readiness",   label: "Analytics & Readiness",   producer: "analytics-readiness",   supports_streaming: false, requires_grounding: false, categories: ["coaching"] });
seed({ id: "notification-watcher",  label: "Notification Watcher",    producer: "notification-watcher",  supports_streaming: false, requires_grounding: false, categories: ["operations"] });
seed({ id: "knowledge-graph",       label: "Knowledge Graph",         producer: "knowledge-graph",       supports_streaming: false, requires_grounding: false, categories: ["planning", "content"] });
seed({ id: "reader-grounding",      label: "Reader Grounding",        producer: "reader-grounding",      supports_streaming: false, requires_grounding: false, categories: ["content"] });
seed({ id: "notes",                 label: "Notes",                   producer: "smart-notes",           supports_streaming: false, requires_grounding: false, categories: ["content"] });
seed({ id: "flashcards",            label: "Flashcards",              producer: "flashcards",            supports_streaming: false, requires_grounding: false, categories: ["assessment"] });
seed({ id: "practice",              label: "Practice",                producer: "practice",              supports_streaming: true,  requires_grounding: true,  categories: ["assessment"] });
seed({ id: "revision",              label: "Revision",                producer: "revision",              supports_streaming: false, requires_grounding: false, categories: ["coaching"] });
seed({ id: "spaced-repetition",     label: "Spaced Repetition",       producer: "spaced-repetition",     supports_streaming: false, requires_grounding: false, categories: ["coaching"] });
seed({ id: "daily-mission",         label: "Daily Mission",           producer: "daily-mission",         supports_streaming: false, requires_grounding: false, categories: ["planning"] });
seed({ id: "learning-intelligence", label: "Learning Intelligence",   producer: "learning-intelligence", supports_streaming: false, requires_grounding: false, categories: ["coaching"] });
seed({ id: "study-session",         label: "Study Session",           producer: "study-session",         supports_streaming: false, requires_grounding: false, categories: ["planning"] });
seed({ id: "ai-orchestrator",       label: "AI Orchestrator",         producer: "ai-orchestrator",       supports_streaming: true,  requires_grounding: true,  categories: ["operations"] });
seed({ id: "evaluation",            label: "Evaluation Pipeline",     producer: "evaluation",            supports_streaming: false, requires_grounding: false, categories: ["operations"] });
seed({ id: "continuous-learning",   label: "Continuous Learning",     producer: "continuous-learning",   supports_streaming: false, requires_grounding: false, categories: ["operations"] });
seed({ id: "observability",         label: "Observability",           producer: "observability",         supports_streaming: false, requires_grounding: false, categories: ["operations"] });
seed({ id: "performance",           label: "Performance Engine",      producer: "performance",           supports_streaming: false, requires_grounding: false, categories: ["operations"] });

export function registerCapability(desc: CapabilityDescriptor): void {
  registry.set(desc.id, desc);
}

export function getCapability(id: CapabilityId): CapabilityDescriptor | undefined {
  return registry.get(id);
}

export function listCapabilities(): CapabilityDescriptor[] {
  return Array.from(registry.values());
}
