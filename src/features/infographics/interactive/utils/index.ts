/**
 * Interactive-mode utilities: accessibility prefs, offline snapshot,
 * flashcard-overlay mapping.
 */

import type { InfographicArtifact } from "../../learning/artifact";
import type { InteractiveNode } from "../types";

// ── A11y preferences ──────────────────────────────────────────────────────

export interface A11yPreferences {
  highContrast: boolean;
  dyslexiaFont: boolean;
  reducedMotion: boolean;
  textScale: 1 | 1.15 | 1.3 | 1.5;
  colorBlindPalette: "none" | "protanopia" | "deuteranopia" | "tritanopia";
  keyboardOnly: boolean;
  screenReaderHints: boolean;
}

export const DEFAULT_A11Y: A11yPreferences = {
  highContrast: false,
  dyslexiaFont: false,
  reducedMotion: false,
  textScale: 1,
  colorBlindPalette: "none",
  keyboardOnly: false,
  screenReaderHints: true,
};

// ── Offline snapshot ──────────────────────────────────────────────────────

export interface OfflineSnapshot {
  artifactId: string;
  version: number;
  savedAt: string;
  artifact: InfographicArtifact;
  nodes: InteractiveNode[];
  /** Size hint in KB — UI can warn before caching very large diagrams. */
  sizeKb: number;
}

export function buildOfflineSnapshot(
  artifact: InfographicArtifact,
  nodes: InteractiveNode[],
): OfflineSnapshot {
  const payload = JSON.stringify({ artifact, nodes });
  return {
    artifactId: artifact.id,
    version: artifact.version,
    savedAt: new Date().toISOString(),
    artifact,
    nodes,
    sizeKb: Math.ceil(payload.length / 1024),
  };
}

// ── Flashcard overlay ─────────────────────────────────────────────────────

export interface OverlayFlashcard {
  id: string;
  nodeId: string;
  front: string;
  back: string;
  conceptIds?: string[];
}

export function nodesToFlashcards(nodes: InteractiveNode[]): OverlayFlashcard[] {
  return nodes
    .filter((n) => n.detail && n.detail.length > 0)
    .map((n) => ({
      id: `${n.id}::card`,
      nodeId: n.id,
      front: n.label,
      back: n.detail!,
      conceptIds: n.conceptIds,
    }));
}
