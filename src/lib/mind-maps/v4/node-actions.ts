/**
 * Mind Maps V4 — Universal Learning Integration.
 *
 * A registry of contextual actions that turn any node into an entry
 * point across Anusandhan. Route strings are relative to the app root
 * and preserve `topic`, `conceptId`, and the originating `mapId` via
 * TanStack Router search params.
 */

export type LearningSurface =
  | "notes"
  | "flashcards"
  | "quiz"
  | "infographics"
  | "raman"
  | "reader"
  | "learning-memory"
  | "study-planner"
  | "mistake-book"
  | "revision-queue"
  | "mock-tests"
  | "pyqs";

export interface NodeActionContext {
  mapId: string;
  nodeId: string;
  topic: string;
  conceptId?: string;
  examTrack?: string;
  parentTopic?: string;
}

export interface NodeAction {
  id: LearningSurface;
  label: string;
  hint: string;
  icon: string; // lucide-react icon name — resolved at render time
  /** Whether this action is meaningful for the given node. */
  isAvailable: (ctx: NodeActionContext) => boolean;
  /** Serialised destination — safe to pass to router.navigate(). */
  toHref: (ctx: NodeActionContext) => string;
}

const encode = (ctx: NodeActionContext) => {
  const params = new URLSearchParams();
  params.set("topic", ctx.topic);
  if (ctx.conceptId) params.set("concept", ctx.conceptId);
  if (ctx.mapId) params.set("from", `map:${ctx.mapId}`);
  if (ctx.examTrack) params.set("exam", ctx.examTrack);
  return params.toString();
};

export const NODE_ACTIONS: NodeAction[] = [
  {
    id: "notes",
    label: "Open in Notes",
    hint: "Jump to matching note or start a new one",
    icon: "NotebookPen",
    isAvailable: () => true,
    toHref: (ctx) => `/notes?${encode(ctx)}`,
  },
  {
    id: "flashcards",
    label: "Study Flashcards",
    hint: "Load a deck focused on this concept",
    icon: "Layers",
    isAvailable: () => true,
    toHref: (ctx) => `/flashcards?${encode(ctx)}`,
  },
  {
    id: "quiz",
    label: "Take a Quiz",
    hint: "5–10 questions on this concept",
    icon: "HelpCircle",
    isAvailable: () => true,
    toHref: (ctx) => `/quiz/new?${encode(ctx)}`,
  },
  {
    id: "infographics",
    label: "Create Infographic",
    hint: "Visualise this concept",
    icon: "Image",
    isAvailable: () => true,
    toHref: (ctx) => `/infographics/new?${encode(ctx)}`,
  },
  {
    id: "raman",
    label: "Ask Raman",
    hint: "Get an evidence-backed explanation",
    icon: "Sparkles",
    isAvailable: () => true,
    toHref: (ctx) => `/ask-raman?${encode(ctx)}`,
  },
  {
    id: "reader",
    label: "Open in Reader",
    hint: "Read the source material",
    icon: "BookOpen",
    isAvailable: () => true,
    toHref: (ctx) => `/reader?${encode(ctx)}`,
  },
  {
    id: "learning-memory",
    label: "Learning Memory",
    hint: "See how well you know this",
    icon: "Brain",
    isAvailable: () => true,
    toHref: (ctx) => `/learning?${encode(ctx)}`,
  },
  {
    id: "study-planner",
    label: "Add to Planner",
    hint: "Schedule a focused session",
    icon: "CalendarPlus",
    isAvailable: () => true,
    toHref: (ctx) => `/planner/new?${encode(ctx)}`,
  },
  {
    id: "mistake-book",
    label: "Mistake Book",
    hint: "Review common mistakes on this topic",
    icon: "AlertTriangle",
    isAvailable: () => true,
    toHref: (ctx) => `/mistake-book?${encode(ctx)}`,
  },
  {
    id: "revision-queue",
    label: "Add to Revision",
    hint: "Queue for spaced revision",
    icon: "RotateCw",
    isAvailable: () => true,
    toHref: (ctx) => `/learning/revision?${encode(ctx)}`,
  },
  {
    id: "mock-tests",
    label: "Mock Tests",
    hint: "Practice papers featuring this concept",
    icon: "ClipboardCheck",
    isAvailable: (ctx) => Boolean(ctx.examTrack),
    toHref: (ctx) => `/mock-tests?${encode(ctx)}`,
  },
  {
    id: "pyqs",
    label: "Previous Year Questions",
    hint: "See how it has been tested",
    icon: "History",
    isAvailable: () => true,
    toHref: (ctx) => `/pyqs?${encode(ctx)}`,
  },
];

export function actionsFor(ctx: NodeActionContext): NodeAction[] {
  return NODE_ACTIONS.filter((a) => a.isAvailable(ctx));
}
