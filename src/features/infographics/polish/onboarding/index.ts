/**
 * First-time experience — a 5-step interactive onboarding that ensures
 * a new student *never* lands on an empty workspace. Skippable at any step.
 */

export type OnboardingStepId =
  | "welcome"
  | "demo"
  | "exam"
  | "subjects"
  | "first-generation";

export interface OnboardingStep {
  id: OnboardingStepId;
  title: string;
  body: string;
  cta: string;
  skippable: true;
  /** Estimated duration in seconds; keeps demos honest. */
  estimatedSeconds: number;
}

export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  {
    id: "welcome",
    title: "Welcome to Infographics Studio",
    body: "Turn any chapter into a beautiful, printable, interactive artifact.",
    cta: "Show me how",
    skippable: true,
    estimatedSeconds: 4,
  },
  {
    id: "demo",
    title: "Watch a 20-second demo",
    body: "See a topic become a timeline, mind map, and study card — live.",
    cta: "Play demo",
    skippable: true,
    estimatedSeconds: 20,
  },
  {
    id: "exam",
    title: "Pick your exam",
    body: "We'll tune vocabulary, weightage, and templates for you.",
    cta: "Choose exam",
    skippable: true,
    estimatedSeconds: 8,
  },
  {
    id: "subjects",
    title: "Pick favorite subjects",
    body: "We'll surface examples and templates for these first.",
    cta: "Choose subjects",
    skippable: true,
    estimatedSeconds: 10,
  },
  {
    id: "first-generation",
    title: "Generate your first infographic",
    body: "Start from a template or type a topic. Takes ~15 seconds.",
    cta: "Generate now",
    skippable: true,
    estimatedSeconds: 15,
  },
] as const;

const STORAGE_KEY = "infographics.onboarding.v1";

export interface OnboardingState {
  completedStepIds: OnboardingStepId[];
  skipped: boolean;
  finishedAt: number | null;
}

export function readOnboardingState(): OnboardingState {
  if (typeof window === "undefined")
    return { completedStepIds: [], skipped: false, finishedAt: null };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw
      ? (JSON.parse(raw) as OnboardingState)
      : { completedStepIds: [], skipped: false, finishedAt: null };
  } catch {
    return { completedStepIds: [], skipped: false, finishedAt: null };
  }
}

export function writeOnboardingState(state: OnboardingState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked — silently ignore */
  }
}

export function shouldShowOnboarding(): boolean {
  const state = readOnboardingState();
  return !state.finishedAt && !state.skipped;
}

export function nextStep(after: OnboardingStepId | null): OnboardingStep | null {
  if (after === null) return ONBOARDING_STEPS[0] ?? null;
  const idx = ONBOARDING_STEPS.findIndex((s) => s.id === after);
  return ONBOARDING_STEPS[idx + 1] ?? null;
}
