// Raman Learning Memory (Slice C) — client-side educational continuity.
//
// This stores *learning state*, not chat transcripts: which topics have been
// introduced, revised, or struggled with, plus a small mastery hint per
// topic. Persisted to localStorage per user so future lessons feel connected.
// Backend, storage architecture, prompts, routing, and resilience are
// untouched — this is a pure prompt-layer + local-cache enhancement.

export type MasteryLevel = "new" | "learning" | "practicing" | "confident" | "mastered";

export type TopicMemory = {
  topic: string;              // canonical lowercase key
  label: string;              // display label (original casing)
  mastery: MasteryLevel;
  encounters: number;         // # of lessons that touched this topic
  lastSeen: number;           // epoch ms
  struggled: boolean;         // recent confusion signal
  revised: boolean;           // recently revised
};

export type LearningMemory = {
  version: 1;
  updatedAt: number;
  topics: Record<string, TopicMemory>;
  misconceptions: string[];   // short phrases, most recent last
};

const MAX_TOPICS = 40;
const MAX_MISCONCEPTIONS = 12;
const KEY = (userId: string) => `raman-learning-memory:${userId}`;

const EMPTY: LearningMemory = { version: 1, updatedAt: 0, topics: {}, misconceptions: [] };

// Lightweight concept graph — related concepts Raman can reference when
// teaching. Intentionally small; extend as needed. Both directions inferred.
const CONCEPT_GRAPH: Record<string, string[]> = {
  differentiation: ["integration", "limits", "derivatives", "rate of change"],
  integration: ["differentiation", "area under curve", "antiderivative"],
  limits: ["differentiation", "continuity"],
  photosynthesis: ["respiration", "chlorophyll", "glucose"],
  respiration: ["photosynthesis", "atp", "mitochondria"],
  dna: ["rna", "replication", "genes", "protein synthesis"],
  rna: ["dna", "translation", "transcription"],
  momentum: ["force", "impulse", "newton's laws", "velocity"],
  force: ["momentum", "acceleration", "newton's laws"],
  velocity: ["speed", "acceleration", "momentum"],
  speed: ["velocity", "distance"],
  acceleration: ["velocity", "force", "newton's laws"],
  atoms: ["molecules", "electrons", "periodic table"],
  molecules: ["atoms", "bonds", "chemical reactions"],
  oxidation: ["reduction", "redox", "electrons"],
  reduction: ["oxidation", "redox", "electrons"],
  permutation: ["combination", "factorial", "counting"],
  combination: ["permutation", "factorial", "counting"],
  algebra: ["equations", "polynomials", "functions"],
  geometry: ["angles", "triangles", "coordinate geometry"],
  trigonometry: ["angles", "sine", "cosine", "geometry"],
  probability: ["permutation", "combination", "statistics"],
};

// Common misconception pairs Raman should proactively clarify.
const MISCONCEPTION_PAIRS: [string, string, string][] = [
  ["velocity", "speed", "velocity vs speed (vector vs scalar)"],
  ["permutation", "combination", "permutation vs combination (order matters vs not)"],
  ["oxidation", "reduction", "oxidation vs reduction (loss vs gain of electrons)"],
  ["mitosis", "meiosis", "mitosis vs meiosis (identical vs gametes)"],
  ["accuracy", "precision", "accuracy vs precision"],
  ["mass", "weight", "mass vs weight"],
];

function safeRead(userId: string): LearningMemory {
  if (typeof window === "undefined") return { ...EMPTY };
  try {
    const raw = window.localStorage.getItem(KEY(userId));
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw) as LearningMemory;
    if (parsed?.version !== 1) return { ...EMPTY };
    return parsed;
  } catch {
    return { ...EMPTY };
  }
}

function safeWrite(userId: string, mem: LearningMemory): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY(userId), JSON.stringify(mem));
  } catch {
    /* quota — ignore */
  }
}

// Extract short topic labels from a chunk of text. Heuristic-only: we look
// for capitalized noun phrases and a small set of known concept keys. This
// runs client-side; false positives are harmless because we only surface the
// top few most-recent entries.
function extractTopics(text: string): string[] {
  const found = new Set<string>();
  const lower = text.toLowerCase();
  for (const key of Object.keys(CONCEPT_GRAPH)) {
    if (lower.includes(key)) found.add(key);
  }
  // Capitalized 1–3 word phrases (very rough): "Newton's Laws", "DNA".
  const caps = text.match(/\b([A-Z][a-zA-Z']{2,}(?:\s+[A-Z][a-zA-Z']{2,}){0,2})\b/g);
  if (caps) {
    for (const c of caps.slice(0, 8)) {
      const norm = c.trim();
      if (norm.length >= 3 && norm.length <= 40) found.add(norm.toLowerCase());
    }
  }
  return Array.from(found).slice(0, 6);
}

function detectStruggle(userText: string): boolean {
  const t = userText.toLowerCase();
  return /\b(confus|don't (get|understand)|not clear|didn'?t (get|understand)|explain again|too hard|lost|stuck|why (again|though))\b/.test(t);
}

function detectMastery(userText: string): boolean {
  const t = userText.toLowerCase();
  return /\b(got it|makes sense|understood|clear now|thanks|thank you|i see|now i get)\b/.test(t);
}

function bumpMastery(current: MasteryLevel, direction: "up" | "down" | "hold"): MasteryLevel {
  const order: MasteryLevel[] = ["new", "learning", "practicing", "confident", "mastered"];
  const idx = order.indexOf(current);
  if (direction === "up" && idx < order.length - 1) return order[idx + 1];
  if (direction === "down" && idx > 0) return order[Math.max(0, idx - 1)];
  return current;
}

export function readLearningMemory(userId: string | null | undefined): LearningMemory {
  if (!userId) return { ...EMPTY };
  return safeRead(userId);
}

// Update memory after a completed turn. `userText` is the student's latest
// message; `assistantText` is Raman's reply. Both feed topic extraction.
export function updateLearningMemory(
  userId: string | null | undefined,
  userText: string,
  assistantText: string,
): void {
  if (!userId) return;
  const mem = safeRead(userId);
  const now = Date.now();
  const struggled = detectStruggle(userText);
  const understood = detectMastery(userText);
  const topics = new Set<string>([...extractTopics(userText), ...extractTopics(assistantText)]);

  for (const key of topics) {
    const existing = mem.topics[key];
    const label = key.length <= 3 ? key.toUpperCase() : key.replace(/\b\w/g, (c) => c.toUpperCase());
    const encounters = (existing?.encounters ?? 0) + 1;
    const nextMastery = struggled
      ? bumpMastery(existing?.mastery ?? "new", "down")
      : understood
        ? bumpMastery(existing?.mastery ?? "new", "up")
        : bumpMastery(existing?.mastery ?? "new", encounters >= 2 ? "up" : "hold");
    mem.topics[key] = {
      topic: key,
      label: existing?.label ?? label,
      mastery: nextMastery,
      encounters,
      lastSeen: now,
      struggled: struggled || ((existing?.struggled ?? false) && encounters < 3),
      revised: !struggled && encounters > 1,
    };
  }

  // Track misconceptions when both sides of a known pair co-occur.
  const combined = `${userText}\n${assistantText}`.toLowerCase();
  for (const [a, b, phrase] of MISCONCEPTION_PAIRS) {
    if (combined.includes(a) && combined.includes(b)) {
      if (!mem.misconceptions.includes(phrase)) mem.misconceptions.push(phrase);
    }
  }
  if (mem.misconceptions.length > MAX_MISCONCEPTIONS) {
    mem.misconceptions = mem.misconceptions.slice(-MAX_MISCONCEPTIONS);
  }

  // Cap topic count — drop least-recent.
  const entries = Object.values(mem.topics).sort((a, b) => b.lastSeen - a.lastSeen).slice(0, MAX_TOPICS);
  mem.topics = Object.fromEntries(entries.map((t) => [t.topic, t]));
  mem.updatedAt = now;
  safeWrite(userId, mem);
}

// Build a compact prompt-layer hint describing the student's learning
// journey. Fed into Raman's directive so future lessons connect naturally.
export function buildLearningMemoryHint(
  userId: string | null | undefined,
  latestUserText: string,
): string {
  if (!userId) return "";
  const mem = safeRead(userId);
  const topics = Object.values(mem.topics);
  if (!topics.length && !mem.misconceptions.length) return "";

  const byMastery = (level: MasteryLevel) =>
    topics.filter((t) => t.mastery === level).sort((a, b) => b.lastSeen - a.lastSeen).slice(0, 4).map((t) => t.label);
  const struggling = topics.filter((t) => t.struggled).sort((a, b) => b.lastSeen - a.lastSeen).slice(0, 3).map((t) => t.label);
  const recent = topics.sort((a, b) => b.lastSeen - a.lastSeen).slice(0, 4).map((t) => t.label);

  // Related-concept hints for topics mentioned in the current question.
  const currentTopics = extractTopics(latestUserText);
  const related = new Set<string>();
  for (const k of currentTopics) {
    for (const r of CONCEPT_GRAPH[k] ?? []) {
      if (mem.topics[r]) related.add(r.replace(/\b\w/g, (c) => c.toUpperCase()));
    }
  }

  const lines: string[] = [];
  if (recent.length) lines.push(`Recently studied: ${recent.join(", ")}.`);
  const confident = [...byMastery("mastered"), ...byMastery("confident")].slice(0, 4);
  if (confident.length) lines.push(`Already comfortable with: ${confident.join(", ")}.`);
  if (struggling.length) lines.push(`Still working through: ${struggling.join(", ")}.`);
  if (related.size) lines.push(`Prerequisites the student has already touched: ${Array.from(related).join(", ")}.`);
  if (mem.misconceptions.length) {
    lines.push(`Watch for these recurring mix-ups: ${mem.misconceptions.slice(-3).join("; ")}.`);
  }
  if (!lines.length) return "";

  return (
    "Learning journey (use silently to connect this lesson to what the student has done before — do NOT read this list aloud, do NOT claim perfect memory, do NOT list analytics; reference at most one item naturally with phrasing like \"since we've already covered...\", \"building on your earlier lesson...\", or \"as you recently revised...\"): " +
    lines.join(" ")
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Slice D — Learning Planner & Curriculum Engine
//
// Small, opinionated roadmaps (ordered concept keys, lowercased) used only
// to suggest ONE next lesson, warn about missing prerequisites, and nudge
// spaced revision. Not a full curriculum — intentionally narrow.
// ────────────────────────────────────────────────────────────────────────────

const ROADMAPS: Record<string, string[]> = {
  algebra: ["variables", "linear equations", "quadratic equations", "polynomials", "functions"],
  calculus: ["limits", "differentiation", "applications of derivatives", "integration", "differential equations"],
  mechanics: ["velocity", "acceleration", "newton's laws", "momentum", "energy", "work"],
  thermodynamics: ["temperature", "heat", "laws of thermodynamics", "entropy"],
  cell_biology: ["cell", "cell organelles", "mitosis", "meiosis"],
  genetics: ["dna", "rna", "protein synthesis", "genes", "inheritance"],
  chemistry_basics: ["atoms", "molecules", "chemical bonds", "chemical reactions", "oxidation", "reduction"],
  probability_stats: ["counting", "permutation", "combination", "probability", "statistics"],
};

// Reverse index: concept → [subjectKey, index] so we can locate any topic.
const CONCEPT_INDEX: Record<string, { subject: string; index: number }> = (() => {
  const out: Record<string, { subject: string; index: number }> = {};
  for (const [subject, path] of Object.entries(ROADMAPS)) {
    path.forEach((c, i) => {
      if (!(c in out)) out[c] = { subject, index: i };
    });
  }
  return out;
})();

const REVISION_STALE_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

export type RoadmapView = {
  subject: string;
  current: string | null;
  completed: string[];
  upcoming: string[];
  recommendedRevision: string | null;
};

export function getRoadmapForCurrentTopic(
  userId: string | null | undefined,
  latestUserText: string,
): RoadmapView | null {
  if (!userId) return null;
  const mem = safeRead(userId);
  const hits = extractTopics(latestUserText);
  const target = hits.map((h) => CONCEPT_INDEX[h]).find(Boolean);
  if (!target) return null;
  const path = ROADMAPS[target.subject];
  const completed = path
    .slice(0, target.index)
    .filter((c) => {
      const t = mem.topics[c];
      return t && (t.mastery === "confident" || t.mastery === "mastered" || t.mastery === "practicing");
    });
  const upcoming = path.slice(target.index + 1, target.index + 3);
  const stale = path
    .slice(0, target.index)
    .map((c) => mem.topics[c])
    .filter((t): t is TopicMemory =>
      !!t && (t.mastery === "learning" || t.mastery === "practicing") && Date.now() - t.lastSeen > REVISION_STALE_MS,
    )
    .sort((a, b) => a.lastSeen - b.lastSeen)[0];
  return {
    subject: target.subject,
    current: path[target.index],
    completed,
    upcoming,
    recommendedRevision: stale?.topic ?? null,
  };
}

// Prompt-layer roadmap directive: current topic, ONE next concept, missing
// prerequisite warning (never blocking), one revision nudge, and adaptive
// difficulty cue based on recent struggle/mastery.
export function buildRoadmapHint(
  userId: string | null | undefined,
  latestUserText: string,
): string {
  const view = getRoadmapForCurrentTopic(userId, latestUserText);
  if (!view || !view.current) return "";
  const mem = safeRead(userId!);
  const path = ROADMAPS[view.subject];
  const currentIdx = path.indexOf(view.current);

  // Missing prerequisites: concepts immediately before current that the
  // student has never touched.
  const missingPrereq = path
    .slice(Math.max(0, currentIdx - 2), currentIdx)
    .find((c) => !mem.topics[c]);

  // Adaptive difficulty: use recent topics' struggle/mastery mix.
  const recent = Object.values(mem.topics).sort((a, b) => b.lastSeen - a.lastSeen).slice(0, 5);
  const struggling = recent.filter((t) => t.struggled).length;
  const strong = recent.filter((t) => t.mastery === "confident" || t.mastery === "mastered").length;
  const difficulty =
    struggling >= 2
      ? "Recent signals suggest the student is struggling — favour simpler explanations, more worked examples, and extra practice."
      : strong >= 2 && struggling === 0
        ? "Recent signals suggest the student is progressing well — feel free to raise difficulty with a harder example, exam-level application, or advanced angle."
        : null;

  const label = (k: string) => (k.length <= 3 ? k.toUpperCase() : k.replace(/\b\w/g, (c) => c.toUpperCase()));
  const bits: string[] = [];
  bits.push(`Current topic on the roadmap: ${label(view.current)} (subject: ${label(view.subject.replace(/_/g, " "))}).`);
  if (view.completed.length) bits.push(`Already covered nearby: ${view.completed.map(label).join(", ")}.`);
  if (view.upcoming.length) bits.push(`One recommended next concept after this lesson: ${label(view.upcoming[0])}.`);
  if (missingPrereq) {
    bits.push(
      `Prerequisite ${label(missingPrereq)} has not been seen yet — if it would clearly help, gently suggest a ~10 minute detour first, but never block the student from continuing.`,
    );
  }
  if (view.recommendedRevision) {
    bits.push(`Spaced revision suggestion: ${label(view.recommendedRevision)} was studied a few days ago and may need a quick refresh.`);
  }
  if (difficulty) bits.push(difficulty);

  return (
    "Learning roadmap (use silently to shape ONE dominant next-step CTA at the end of the lesson — do NOT paste this list, do NOT show a curriculum tree, do NOT stack multiple recommendations; use natural teacher phrasing like \"you're ready for...\", \"before moving ahead...\", or \"I recommend revising...\"): " +
    bits.join(" ")
  );
}

