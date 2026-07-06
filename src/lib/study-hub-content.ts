// Study Hub content helpers — Explore doc + hub-scoped Learn note.
//
// Everything here is a thin wrapper around existing infrastructure
// (`generateNotes`, `ai_notes` table) so the Study Hub and standalone
// studios stay a single source of truth.
import { supabase } from "@/integrations/supabase/client";
import { generateNotes } from "@/lib/ai.functions";
import { updateStudyHub, type StudyHub } from "@/lib/study-hubs";

// ─────────────────────────── Explore ───────────────────────────

export interface ExploreDoc {
  overview: string;
  bigPicture: string;
  objectives: string[];
  roadmap: { title: string; detail?: string }[];
  prerequisites: string[];
  whyItMatters: string;
  applications: string[];
  examImportance: string;
  outcomes: string[];
  estimatedMinutes?: number;
  difficulty?: string;
  generatedAt: number;
}

const EXPLORE_KEY = (hubId: string) => `anusandhan.hub.explore.${hubId}`;

export function readCachedExplore(hubId: string): ExploreDoc | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(EXPLORE_KEY(hubId));
    return raw ? (JSON.parse(raw) as ExploreDoc) : null;
  } catch { return null; }
}

function writeCachedExplore(hubId: string, doc: ExploreDoc) {
  try { localStorage.setItem(EXPLORE_KEY(hubId), JSON.stringify(doc)); } catch { /* noop */ }
}

/** Ask the notes generator for a structured chapter overview and parse it
 *  into an ExploreDoc. Falls back to elegant placeholders on any failure. */
export async function generateExplore(hub: StudyHub): Promise<ExploreDoc> {
  const prompt = [
    `Create a chapter overview for a student about to start studying: "${hub.title}".`,
    hub.subject ? `Subject: ${hub.subject}.` : "",
    hub.exam ? `Exam context: ${hub.exam}.` : "",
    hub.difficulty ? `Difficulty: ${hub.difficulty}.` : "",
    "",
    "Output MUST be markdown with EXACTLY these H2 sections in this order:",
    "## Overview",
    "## Big Picture",
    "## Learning Objectives",
    "## Learning Roadmap",
    "## Prerequisites",
    "## Why It Matters",
    "## Real-world Applications",
    "## Exam Importance",
    "## Expected Outcomes",
    "",
    "Under Learning Objectives, Prerequisites, Applications, and Outcomes use bullet points (- ).",
    "Under Learning Roadmap use a numbered list where each item is `Title — one-line description`.",
    "Keep prose tight and inspiring — this is a student's first look at the chapter.",
  ].filter(Boolean).join("\n");

  const res = (await generateNotes({
    data: { topic: prompt, format: "detailed" },
  })) as { content?: string };
  const md = (res?.content ?? "").trim();
  const parsed = parseExploreMarkdown(md, hub);
  writeCachedExplore(hub.id, parsed);
  // Enrich hub estimatedStudyTime if missing and we can infer one.
  if (!hub.estimatedStudyTime && parsed.estimatedMinutes) {
    updateStudyHub(hub.id, { estimatedStudyTime: parsed.estimatedMinutes });
  }
  return parsed;
}

export function placeholderExplore(hub: StudyHub): ExploreDoc {
  return {
    overview: `${hub.title} — a chapter overview will appear here once Anusandhan reads through your source. Tap "Generate overview" to get an AI-crafted introduction tailored to how you're studying.`,
    bigPicture: "The big picture is a one-paragraph mental model of what this chapter is really about — the shape of the forest before you see the trees.",
    objectives: [
      "Understand the core ideas and vocabulary",
      "Recognize where they show up in problems",
      "Apply them to at least one worked example",
    ],
    roadmap: [
      { title: "Explore", detail: "Get a feel for what you're about to study" },
      { title: "Learn", detail: "Read smart notes tuned to your level" },
      { title: "Discuss", detail: "Talk it through with Raman" },
      { title: "Apply", detail: "Practice questions with instant feedback" },
      { title: "Master", detail: "Track true understanding, not just scores" },
      { title: "Revise", detail: "Flashcards, mind maps, cheatsheets" },
    ],
    prerequisites: [],
    whyItMatters: "Every chapter earns its place in your syllabus. This one will unlock ideas you use again and again.",
    applications: [],
    examImportance: "Add an exam when creating your hub and we'll tell you exactly how much this chapter is worth.",
    outcomes: ["You'll be able to explain it in your own words", "You'll solve a fresh problem confidently"],
    estimatedMinutes: hub.estimatedStudyTime,
    difficulty: hub.difficulty,
    generatedAt: 0,
  };
}

function parseExploreMarkdown(md: string, hub: StudyHub): ExploreDoc {
  const sections = splitByH2(md);
  const pick = (name: string) => sections[normalize(name)] ?? "";
  const bullets = (raw: string) =>
    raw.split(/\n+/).map((l) => l.replace(/^\s*[-*•]\s+/, "").trim()).filter(Boolean);
  const numbered = (raw: string) =>
    raw.split(/\n+/)
      .map((l) => l.replace(/^\s*\d+\.\s+/, "").trim())
      .filter(Boolean)
      .map((line) => {
        const [t, ...rest] = line.split(/—|:|–|-/);
        return { title: (t || "").trim(), detail: rest.join("—").trim() || undefined };
      });

  const roadmapRaw = pick("Learning Roadmap");
  const roadmap = roadmapRaw ? numbered(roadmapRaw) : [];
  return {
    overview: pick("Overview").trim() || placeholderExplore(hub).overview,
    bigPicture: pick("Big Picture").trim() || placeholderExplore(hub).bigPicture,
    objectives: bullets(pick("Learning Objectives")),
    roadmap: roadmap.length ? roadmap : placeholderExplore(hub).roadmap,
    prerequisites: bullets(pick("Prerequisites")),
    whyItMatters: pick("Why It Matters").trim() || placeholderExplore(hub).whyItMatters,
    applications: bullets(pick("Real-world Applications")),
    examImportance: pick("Exam Importance").trim() || placeholderExplore(hub).examImportance,
    outcomes: bullets(pick("Expected Outcomes")),
    estimatedMinutes: hub.estimatedStudyTime,
    difficulty: hub.difficulty,
    generatedAt: Date.now(),
  };
}
function splitByH2(md: string): Record<string, string> {
  const out: Record<string, string> = {};
  const parts = md.split(/^##\s+/m);
  for (const chunk of parts) {
    if (!chunk.trim()) continue;
    const [head, ...rest] = chunk.split("\n");
    out[normalize(head)] = rest.join("\n").trim();
  }
  return out;
}
function normalize(s: string) { return s.trim().toLowerCase().replace(/\s+/g, " "); }

// ─────────────────────────── Learn (hub note) ───────────────────────────

export interface HubNote {
  id: string;
  title: string;
  content: string;
  updated_at: string | null;
}

/** Load the canonical Learn note for a hub. The Study Hub and the Notes
 *  Studio both read/write the same `ai_notes` row, so edits synchronize
 *  automatically. */
export async function loadHubNote(userId: string, hub: StudyHub): Promise<HubNote | null> {
  const { data, error } = await supabase
    .from("ai_notes")
    .select("id, title, content, updated_at")
    .eq("user_id", userId)
    .eq("topic", hub.title)
    .neq("format", "mindmap")
    .order("updated_at", { ascending: false })
    .limit(1);
  if (error || !data || data.length === 0) return null;
  const n = data[0];
  return { id: n.id, title: n.title, content: n.content ?? "", updated_at: n.updated_at };
}

export async function generateHubNote(userId: string, hub: StudyHub): Promise<HubNote> {
  const res = (await generateNotes({
    data: { topic: hub.title, format: "detailed" },
  })) as { content?: string; debug?: { model?: string }; model?: string };
  const content = res?.content ?? "";
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  const readingTime = Math.max(1, Math.round(words / 200));
  const { data, error } = await supabase
    .from("ai_notes")
    .insert({
      user_id: userId,
      title: hub.title,
      topic: hub.title,
      subject: hub.subject ?? null,
      format: "detailed",
      content,
      reading_time_minutes: readingTime,
      ai_model: res?.debug?.model ?? res?.model ?? null,
      last_opened_at: new Date().toISOString(),
    })
    .select("id, title, content, updated_at")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Couldn't save the note");
  return { id: data.id, title: data.title, content: data.content ?? "", updated_at: data.updated_at };
}

export async function saveHubNote(noteId: string, patch: { title?: string; content?: string }): Promise<void> {
  const { error } = await supabase.from("ai_notes").update(patch).eq("id", noteId);
  if (error) throw new Error(error.message);
}
