import { lazy, Suspense, memo, useEffect, useState, type ReactNode } from "react";
import { FEATURE_THEMES, BOARD_SIZES, type FeatureKey } from "./tokens";
import { BoardShell } from "./BoardShell";

const boardLoaders = {
  notes: () => import("./boards/NotesBoard").then((m) => ({ default: m.NotesBoard })),
  mindmaps: () => import("./boards/MindMapBoard").then((m) => ({ default: m.MindMapBoard })),
  flashcards: () => import("./boards/FlashcardBoard").then((m) => ({ default: m.FlashcardBoard })),
  quiz: () => import("./boards/QuizBoard").then((m) => ({ default: m.QuizBoard })),
  mock: () => import("./boards/MockTestBoard").then((m) => ({ default: m.MockTestBoard })),
  learning: () => import("./boards/LearningBoard").then((m) => ({ default: m.LearningBoard })),
  planner: () => import("./boards/PlannerBoard").then((m) => ({ default: m.PlannerBoard })),
  analytics: () => import("./boards/AnalyticsBoard").then((m) => ({ default: m.AnalyticsBoard })),
  raman: () => import("./boards/RamanBoard").then((m) => ({ default: m.RamanBoard })),
  infographics: () => import("./boards/InfographicBoard").then((m) => ({ default: m.InfographicBoard })),
} as const;

const boardCache = new Map<FeatureKey, ReturnType<typeof lazy>>();

function getBoard(feature: FeatureKey) {
  let cached = boardCache.get(feature);
  if (!cached) {
    cached = lazy(boardLoaders[feature]);
    boardCache.set(feature, cached);
  }
  return cached;
}

function useResponsiveSize() {
  const [size, setSize] = useState(BOARD_SIZES.desktop);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const compute = () => {
      const w = window.innerWidth;
      if (w < 640) setSize(BOARD_SIZES.mobile);
      else if (w < 1024) setSize(BOARD_SIZES.tablet);
      else setSize(BOARD_SIZES.desktop);
    };
    compute();
    window.addEventListener("resize", compute);
    return () => window.removeEventListener("resize", compute);
  }, []);
  return size;
}

export interface AnimatedFeatureBoardProps {
  feature: FeatureKey;
  size?: number;
  className?: string;
  fallback?: ReactNode;
}

/**
 * Universal animated feature board. One component, ten flavors — each with its
 * own dedicated illustration. Glass shell, motion language, and hero
 * proportions are shared; the illustration inside is the only variable.
 */
export const AnimatedFeatureBoard = memo(function AnimatedFeatureBoard({
  feature,
  size,
  className,
  fallback,
}: AnimatedFeatureBoardProps) {
  const theme = FEATURE_THEMES[feature];
  const responsive = useResponsiveSize();
  const finalSize = size ?? responsive;
  const Board = getBoard(feature);

  return (
    <div className={className} style={{ display: "grid", placeItems: "center" }}>
      <BoardShell theme={theme} size={finalSize}>
        <Suspense fallback={fallback ?? <div style={{ width: "100%", height: "100%" }} />}>
          <Board theme={theme} />
        </Suspense>
      </BoardShell>
    </div>
  );
});
