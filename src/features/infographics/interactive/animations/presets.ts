/**
 * Educational animation presets.
 *
 * Deterministic descriptors only — the UI is free to render with CSS,
 * SVG, Canvas or Lottie. Presets stay subtle and educational, never
 * decorative.
 */

export type AnimationPreset =
  | "photosynthesis"
  | "cpu-scheduling"
  | "water-cycle"
  | "dna-replication"
  | "bubble-sort"
  | "signal-propagation"
  | "planetary-orbit"
  | "mitosis";

export interface AnimationFrame {
  at: number;   // 0..1 timeline position
  label: string;
  focusNodeId?: string;
  effect?: "pulse" | "slide" | "fade" | "morph" | "trace";
}

export interface AnimationDescriptor {
  preset: AnimationPreset;
  durationMs: number;
  loop: boolean;
  frames: AnimationFrame[];
  reducedMotionFallback?: "static-diagram" | "step-list";
}

const PRESETS: Record<AnimationPreset, AnimationDescriptor> = {
  photosynthesis: {
    preset: "photosynthesis", durationMs: 8000, loop: true,
    frames: [
      { at: 0.1, label: "Sunlight hits leaf", effect: "fade" },
      { at: 0.4, label: "Chlorophyll absorbs light", effect: "pulse" },
      { at: 0.7, label: "CO₂ + H₂O → glucose", effect: "morph" },
      { at: 0.9, label: "O₂ released", effect: "slide" },
    ],
    reducedMotionFallback: "step-list",
  },
  "cpu-scheduling": {
    preset: "cpu-scheduling", durationMs: 6000, loop: true,
    frames: [
      { at: 0.1, label: "Process enters queue", effect: "slide" },
      { at: 0.5, label: "Scheduler picks next", effect: "pulse" },
      { at: 0.9, label: "CPU executes", effect: "trace" },
    ],
    reducedMotionFallback: "step-list",
  },
  "water-cycle": {
    preset: "water-cycle", durationMs: 9000, loop: true,
    frames: [
      { at: 0.1, label: "Evaporation", effect: "fade" },
      { at: 0.4, label: "Condensation", effect: "morph" },
      { at: 0.7, label: "Precipitation", effect: "slide" },
      { at: 0.95, label: "Collection", effect: "pulse" },
    ],
    reducedMotionFallback: "static-diagram",
  },
  "dna-replication": {
    preset: "dna-replication", durationMs: 7000, loop: true,
    frames: [
      { at: 0.15, label: "Helicase unwinds", effect: "morph" },
      { at: 0.5, label: "Polymerase reads", effect: "trace" },
      { at: 0.85, label: "New strand formed", effect: "pulse" },
    ],
    reducedMotionFallback: "step-list",
  },
  "bubble-sort": {
    preset: "bubble-sort", durationMs: 5000, loop: false,
    frames: [
      { at: 0.2, label: "Compare adjacent", effect: "pulse" },
      { at: 0.6, label: "Swap if greater", effect: "slide" },
      { at: 0.95, label: "Sorted", effect: "fade" },
    ],
    reducedMotionFallback: "step-list",
  },
  "signal-propagation": {
    preset: "signal-propagation", durationMs: 4000, loop: true,
    frames: [{ at: 0.5, label: "Signal travels", effect: "trace" }],
    reducedMotionFallback: "static-diagram",
  },
  "planetary-orbit": {
    preset: "planetary-orbit", durationMs: 12000, loop: true,
    frames: [{ at: 0.5, label: "Orbit", effect: "trace" }],
    reducedMotionFallback: "static-diagram",
  },
  mitosis: {
    preset: "mitosis", durationMs: 9000, loop: true,
    frames: [
      { at: 0.15, label: "Prophase", effect: "morph" },
      { at: 0.4, label: "Metaphase", effect: "pulse" },
      { at: 0.65, label: "Anaphase", effect: "slide" },
      { at: 0.9, label: "Telophase", effect: "fade" },
    ],
    reducedMotionFallback: "step-list",
  },
};

export function getAnimation(preset: AnimationPreset): AnimationDescriptor {
  return PRESETS[preset];
}

export function listAnimations(): AnimationPreset[] {
  return Object.keys(PRESETS) as AnimationPreset[];
}
