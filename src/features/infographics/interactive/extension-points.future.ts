/**
 * Future extension points for Phase 5 — INTERFACES ONLY.
 *
 *   - Voice-guided Raman walkthroughs
 *   - Multiplayer study sessions
 *   - Collaborative annotation
 *   - AR diagram visualization
 *   - VR concept exploration
 *   - Live teacher broadcasts
 *   - Animated exports
 *   - Educational video generation
 *
 * Not implemented. Consumers may reference the shapes for signatures but
 * must not depend on runtime behavior.
 */

import type { InteractiveSession } from "./types";

export interface VoiceWalkthroughExtension {
  start(sessionId: string, opts?: { voice?: string; speed?: number }): Promise<{ audioUrl: string }>;
  stop(sessionId: string): Promise<void>;
}

export interface MultiplayerStudyExtension {
  createRoom(hostId: string, artifactId: string): Promise<{ roomId: string; inviteUrl: string }>;
  join(roomId: string, userId: string): Promise<{ session: InteractiveSession }>;
  leave(roomId: string, userId: string): Promise<void>;
}

export interface CollaborativeAnnotationExtension {
  addAnnotation(artifactId: string, nodeId: string, body: string): Promise<{ id: string }>;
  listAnnotations(artifactId: string): Promise<Array<{ id: string; nodeId: string; body: string; authorId: string }>>;
}

export interface ArDiagramExtension {
  publish(artifactId: string): Promise<{ markerUrl: string; viewerUrl: string }>;
}

export interface VrConceptExtension {
  publish(artifactId: string): Promise<{ sceneUrl: string }>;
}

export interface TeacherBroadcastExtension {
  start(teacherId: string, artifactId: string): Promise<{ broadcastId: string; joinUrl: string }>;
  stop(broadcastId: string): Promise<void>;
}

export interface AnimatedExportExtension {
  render(artifactId: string, opts?: { fps?: number; durationMs?: number }): Promise<{ url: string }>;
}

export interface EducationalVideoExtension {
  render(artifactId: string, opts?: { voice?: string; script?: string }): Promise<{ url: string }>;
}

export interface InteractiveExtensionRegistry {
  voice?: VoiceWalkthroughExtension;
  multiplayer?: MultiplayerStudyExtension;
  annotations?: CollaborativeAnnotationExtension;
  ar?: ArDiagramExtension;
  vr?: VrConceptExtension;
  teacherBroadcast?: TeacherBroadcastExtension;
  animatedExport?: AnimatedExportExtension;
  video?: EducationalVideoExtension;
}

const registry: InteractiveExtensionRegistry = {};

export function registerInteractiveExtension<K extends keyof InteractiveExtensionRegistry>(
  key: K, ext: InteractiveExtensionRegistry[K],
): void {
  registry[key] = ext;
}

export function getInteractiveExtension<K extends keyof InteractiveExtensionRegistry>(
  key: K,
): InteractiveExtensionRegistry[K] | undefined {
  return registry[key];
}
