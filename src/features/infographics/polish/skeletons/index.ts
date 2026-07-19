/**
 * Skeleton descriptors — the renderer maps these to real DOM in the UI
 * layer. No blank white space, ever.
 */

export type SkeletonShape = "line" | "block" | "circle" | "card" | "canvas";

export interface SkeletonNode {
  shape: SkeletonShape;
  /** Tailwind-compatible width class or explicit px width. */
  w: string;
  h: string;
  /** Optional radius token; defaults to token `radius.md`. */
  radius?: "sm" | "md" | "lg" | "full";
}

export interface SkeletonPreset {
  id: string;
  nodes: SkeletonNode[];
}

export const SKELETONS: Record<string, SkeletonPreset> = {
  templateCard: {
    id: "templateCard",
    nodes: [
      { shape: "block", w: "w-full", h: "h-32", radius: "md" },
      { shape: "line", w: "w-2/3", h: "h-3" },
      { shape: "line", w: "w-1/3", h: "h-3" },
    ],
  },
  editorCanvas: {
    id: "editorCanvas",
    nodes: [
      { shape: "canvas", w: "w-full", h: "h-[520px]", radius: "lg" },
    ],
  },
  timelineBlock: {
    id: "timelineBlock",
    nodes: [
      { shape: "circle", w: "w-8", h: "h-8", radius: "full" },
      { shape: "line", w: "w-3/4", h: "h-3" },
      { shape: "line", w: "w-1/2", h: "h-3" },
    ],
  },
  library: {
    id: "library",
    nodes: [
      { shape: "card", w: "w-full", h: "h-40", radius: "lg" },
      { shape: "card", w: "w-full", h: "h-40", radius: "lg" },
      { shape: "card", w: "w-full", h: "h-40", radius: "lg" },
    ],
  },
};

export function skeletonFor(surface: keyof typeof SKELETONS): SkeletonPreset {
  return SKELETONS[surface];
}
