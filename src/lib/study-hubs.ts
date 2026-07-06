// Persistent Study Hub metadata store.
//
// A "Study Hub" is a durable learning workspace for one chapter/topic.
// Metadata lives here (localStorage today, backend-ready shape) while the
// live per-session state stays in LearningContext.
import * as React from "react";
import { createLearningContext, setActiveContextId, type Difficulty } from "./learning-context";

export type StudyHubSourceType =
  | "topic"
  | "pdf"
  | "book"
  | "exam"
  | "image"
  | "import"
  | "youtube"
  | "url"
  | "audio";

export type StudyHubStage =
  | "explore" | "learn" | "discuss" | "apply" | "master" | "revise" | "archive";

export interface StudyHubSourceFile {
  id: string;
  name: string;
  mimeType?: string;
  size?: number;
  url?: string; // optional remote/data URL
}

export interface StudyHub {
  id: string;               // stable slug — used as the LearningContext id (hub_<slug>)
  title: string;
  subject?: string;
  exam?: string;
  chapter?: string;
  book?: string;
  sourceType: StudyHubSourceType;
  sources?: StudyHubSourceFile[];
  difficulty?: Difficulty;
  estimatedStudyTime?: number; // minutes
  createdAt: number;
  lastOpenedAt: number;
  progress: number;            // 0..1
  currentStage: StudyHubStage;
  contextId: string;           // active LearningContext id
  tags?: string[];
  notes?: string;
}

const KEY = "anusandhan.study-hubs.v1";
const EVENT = "anusandhan:study-hubs-change";

function isBrowser() {
  return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

function read(): Record<string, StudyHub> {
  if (!isBrowser()) return {};
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; }
}
function write(store: Record<string, StudyHub>) {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
    window.dispatchEvent(new CustomEvent(EVENT));
  } catch { /* noop */ }
}

export function slugifyHub(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || `hub-${Date.now().toString(36)}`;
}

export function getStudyHub(id: string): StudyHub | undefined {
  return read()[id];
}

export function listStudyHubs(): StudyHub[] {
  return Object.values(read()).sort((a, b) => b.lastOpenedAt - a.lastOpenedAt);
}

export interface CreateStudyHubInput {
  title: string;
  subject?: string;
  exam?: string;
  chapter?: string;
  book?: string;
  sourceType: StudyHubSourceType;
  sources?: StudyHubSourceFile[];
  difficulty?: Difficulty;
  estimatedStudyTime?: number;
  tags?: string[];
  notes?: string;
}

/** Create (or return an existing) hub, initialize its LearningContext, and
 *  make it the active context. Idempotent by slug. */
export function createStudyHub(input: CreateStudyHubInput): StudyHub {
  const store = read();
  const slug = slugifyHub(input.chapter || input.title);
  const now = Date.now();
  const contextId = `hub_${slug}`;
  const existing = store[slug];
  const hub: StudyHub = existing
    ? { ...existing, lastOpenedAt: now }
    : {
        id: slug,
        title: input.title.trim(),
        subject: input.subject,
        exam: input.exam,
        chapter: input.chapter,
        book: input.book,
        sourceType: input.sourceType,
        sources: input.sources,
        difficulty: input.difficulty,
        estimatedStudyTime: input.estimatedStudyTime,
        createdAt: now,
        lastOpenedAt: now,
        progress: 0,
        currentStage: "explore",
        contextId,
        tags: input.tags,
        notes: input.notes,
      };
  store[slug] = hub;
  write(store);

  // Bootstrap the shared LearningContext with the hub's metadata.
  createLearningContext({
    id: contextId,
    source: "raman",
    topic: hub.title,
    subject: hub.subject,
    exam: hub.exam,
    difficulty: hub.difficulty,
    status: "active",
    uploadedResources: hub.sources?.map((s) => ({
      id: s.id, name: s.name, url: s.url, mimeType: s.mimeType, size: s.size,
    })),
    metadata: {
      estimatedStudyTime: hub.estimatedStudyTime,
      tags: hub.tags,
      hubId: hub.id,
      chapter: hub.chapter,
      book: hub.book,
    },
  });
  setActiveContextId(contextId);
  return hub;
}

export function updateStudyHub(id: string, patch: Partial<StudyHub>): StudyHub | undefined {
  const store = read();
  const existing = store[id];
  if (!existing) return undefined;
  const next = { ...existing, ...patch, id: existing.id };
  store[id] = next;
  write(store);
  return next;
}

export function touchStudyHub(id: string, stage?: StudyHubStage) {
  const store = read();
  const existing = store[id];
  if (!existing) return;
  store[id] = {
    ...existing,
    lastOpenedAt: Date.now(),
    currentStage: stage ?? existing.currentStage,
  };
  write(store);
}

export function deleteStudyHub(id: string) {
  const store = read();
  delete store[id];
  write(store);
}

/** React hook — subscribe to the hub list. */
export function useStudyHubs(): StudyHub[] {
  const [hubs, setHubs] = React.useState<StudyHub[]>(() => listStudyHubs());
  React.useEffect(() => {
    if (!isBrowser()) return;
    const onChange = () => setHubs(listStudyHubs());
    window.addEventListener(EVENT, onChange as EventListener);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(EVENT, onChange as EventListener);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  return hubs;
}

export function useStudyHub(id: string | undefined): StudyHub | undefined {
  const hubs = useStudyHubs();
  return React.useMemo(() => (id ? hubs.find((h) => h.id === id) : undefined), [hubs, id]);
}
