/**
 * Future extension points — INTERFACES ONLY. No implementation.
 * These exist so the current architecture stays forward-compatible with:
 *
 *   - Teacher dashboards
 *   - Classroom assignments
 *   - Collaborative editing
 *   - Presentation mode
 *   - Voice explanations
 *   - Interactive diagrams
 *   - Animated infographics
 *   - Video generation
 *   - AR / VR visualization
 *
 * Do not implement any of these yet. Consumers may reference the types
 * for signatures but should not depend on runtime behaviour.
 */

import type { InfographicArtifact } from "./learning/artifact";

export interface TeacherDashboardExtension {
  listByStudent(teacherId: string, studentId: string): Promise<InfographicArtifact[]>;
  assign(artifactId: string, classroomId: string): Promise<void>;
}

export interface ClassroomAssignmentExtension {
  assign(artifactId: string, classroomId: string, dueAt?: string): Promise<void>;
  submissions(assignmentId: string): Promise<Array<{ studentId: string; submittedAt?: string }>>;
}

export interface CollaborativeEditingExtension {
  join(artifactId: string): Promise<{ sessionId: string; participants: string[] }>;
  leave(sessionId: string): Promise<void>;
}

export interface PresentationModeExtension {
  start(artifactId: string): Promise<{ presentationId: string }>;
  stop(presentationId: string): Promise<void>;
}

export interface VoiceExplanationExtension {
  speak(artifactId: string, sectionId?: string, opts?: { voice?: string }): Promise<{ audioUrl: string }>;
}

export interface InteractiveDiagramExtension {
  attachHandler(artifactId: string, blockId: string, event: "click" | "hover", handlerId: string): void;
}

export interface AnimatedInfographicExtension {
  compile(artifactId: string, opts?: { fps?: number }): Promise<{ url: string }>;
}

export interface VideoGenerationExtension {
  render(artifactId: string, opts?: { voice?: string; durationSec?: number }): Promise<{ url: string }>;
}

export interface ArVrExtension {
  publish(artifactId: string, target: "ar" | "vr"): Promise<{ url: string }>;
}

export interface ExtensionRegistry {
  teacherDashboard?: TeacherDashboardExtension;
  classroomAssignment?: ClassroomAssignmentExtension;
  collaboration?: CollaborativeEditingExtension;
  presentation?: PresentationModeExtension;
  voice?: VoiceExplanationExtension;
  interactive?: InteractiveDiagramExtension;
  animation?: AnimatedInfographicExtension;
  video?: VideoGenerationExtension;
  arvr?: ArVrExtension;
}

const registry: ExtensionRegistry = {};

export function registerExtension<K extends keyof ExtensionRegistry>(
  key: K, ext: ExtensionRegistry[K],
): void {
  registry[key] = ext;
}

export function getExtension<K extends keyof ExtensionRegistry>(
  key: K,
): ExtensionRegistry[K] | undefined {
  return registry[key];
}
