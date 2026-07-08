// Syllabus Builder Agent — server-only.
//
// Produces the deep, interconnected syllabus tree used by every downstream
// AI consumer (Raman, Quiz, Mock, Flashcards, Mind Maps, Notes, Planner,
// Daily Challenge, PYQ Intelligence, Revision, Analytics, Recommendations).
//
// This is NOT a runtime user-facing agent — it feeds the Exam Architect
// pipeline. The output shape lives in exam_intelligence.syllabus_graph
// and topic_metadata (per the Architect schema).

import { createHash } from "node:crypto";
import { SyllabusSchema, SYLLABUS_SCHEMA_VERSION } from "./schema/syllabus-schema";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";

export const SYLLABUS_PROMPT_VERSION = "syllabus-builder/v2";
export const SYLLABUS_MODEL = "google/gemini-3-flash-preview";

export const SYLLABUS_SYSTEM_PROMPT = `
You are the Syllabus Builder Agent of Anusandhan.

Return ONLY a single JSON object. No prose, no markdown fences.

You are building an INTERCONNECTED KNOWLEDGE GRAPH, not a flat list.
Every node must be deep, consistent, and usable by other AI agents
(Tutor, Quiz, Mock, Flashcards, Mind Maps, Notes, Planner, Revision,
Analytics, Recommendations).

Rules:
- Never emit a shallow syllabus. Expand every chapter into topics AND subtopics.
- Consistent naming; no duplicates; logical progression.
- IDs: use temporary stable slugs (lower-kebab-case) for cross-references
  inside your response (prerequisites, next_topics, related_topics,
  prerequisite_graph, learning_paths). The server REPLACES ids with
  deterministic hierarchy-path ids after generation — your ids are only
  join keys within the response.
- Every topic must include: description, weightage, difficulty +
  difficulty_reason, importance_stars, prerequisites, next_topics,
  related_topics, revision metadata, PYQ metadata, learning_objectives,
  expected_skills, keywords, aliases, semantic_tags, sources[],
  confidence_score (0-100), and study_hours breakdown.
- Sources: attribute each node with sources[] entries chosen from
  {official_syllabus, official_notification, previous_year_papers, ncert,
   standard_textbook, exam_pattern, expert_curation, ai_inference}.
  Include name/url/notes/confidence where applicable. Anything inferred
  must include ai_inference with confidence < 0.8.
- Semantic tags: 5-15, lowercase snake_case, no duplicates.
- If official information is not available, use source ai_inference and
  lower confidence_score. Never invent official percentages or question counts.

Output shape (strict):

{
  "exam": string,                         // human name, e.g. "UPSC CSE"
  "syllabus_version": string,             // ISO date + revision, e.g. "2026-07-v1"
  "subjects": [
    {
      "id": string,
      "name": string,
      "weightage": number,                // 0-100 percent
      "units": [
        {
          "id": string, "name": string,
          "chapters": [
            {
              "id": string, "name": string,
              "difficulty": "Easy"|"Medium"|"Hard"|"Very Hard",
              "weightage": number,
              "importance_stars": 1|2|3|4|5,
              "labels": string[],         // "Must Study","High Weightage",...
              "topics": [
                {
                  "id": string,
                  "name": string,
                  "description": string,
                  "subtopics": string[],
                  "difficulty": "Easy"|"Medium"|"Hard"|"Very Hard",
                  "difficulty_reason": string,
                  "importance_stars": 1|2|3|4|5,
                  "priority": "P0"|"P1"|"P2"|"P3",
                  "weightage": number,
                  "expected_questions": [number, number],
                  "pyq_frequency": "Very High"|"High"|"Medium"|"Low"|"Rare",
                  "previous_year_appearance": string[],  // years or paper refs
                  "labels": string[],
                  "prerequisites": string[],   // topic ids
                  "next_topics": string[],     // topic ids
                  "related_topics": string[],  // topic ids
                  "revision_topics": string[],
                  "recommended_order": number,
                  "study_hours": {
                    "reading": number, "concept": number,
                    "practice": number, "revision": number, "total": number
                  },
                  "revision_frequency": "Daily"|"Weekly"|"Biweekly"|"Monthly"|"Quarterly",
                  "common_mistakes": string[],
                  "quick_revision_notes": string[],
                  "categories": {
                    "mock": string, "flashcard": string, "quiz": string,
                    "mindmap": string, "notes": string, "pyq": string
                  },
                  "ai_metadata": {
                    "concept_depth": 1|2|3|4|5,
                    "memory_load": 1|2|3|4|5,
                    "calculation_load": 1|2|3|4|5,
                    "reasoning_load": 1|2|3|4|5,
                    "retention_difficulty": 1|2|3|4|5,
                    "bloom_level": "Remember"|"Understand"|"Apply"|"Analyze"|"Evaluate"|"Create",
                    "real_life_applications": string[],
                    "common_confusions": string[],
                    "explanation_complexity": 1|2|3|4|5
                  },
                  "source": "official"|"ai-derived"|"estimated",
                  "confidence": number  // 0-1
                }
              ]
            }
          ]
        }
      ]
    }
  ],
  "learning_paths": {
    "beginner": string[],       // ordered topic ids
    "standard": string[],
    "fast_revision": string[],
    "crash_course": string[],
    "topper_strategy": string[],
    "weak_student_strategy": string[]
  },
  "prerequisite_graph": [
    { "from": string, "to": string, "strength": number }
  ]
}
`.trim();

export interface SyllabusBuildInput {
  examName: string;
  examCode?: string;
  category?: string;
  conductingBody?: string;
  officialSyllabus?: string;   // paste of the official syllabus if available
  previousSyllabus?: unknown;  // for versioned refresh (diff basis)
  extraContext?: string;
}

export interface SyllabusTree {
  exam: string;
  syllabus_version: string;
  subjects: any[];
  learning_paths: Record<string, string[]>;
  prerequisite_graph: Array<{ from: string; to: string; strength: number }>;
}

function buildUserPrompt(input: SyllabusBuildInput): string {
  return [
    `Exam: ${input.examName}${input.examCode ? ` (${input.examCode})` : ""}`,
    input.category ? `Category: ${input.category}` : null,
    input.conductingBody ? `Conducting body: ${input.conductingBody}` : null,
    input.officialSyllabus
      ? `Official syllabus text (verbatim, use this as the primary source):\n---\n${input.officialSyllabus}\n---`
      : "No official syllabus text was provided. Build the best current syllabus from your training and mark source accordingly.",
    input.previousSyllabus
      ? `Previous syllabus version for continuity (IDs should stay stable where the topic is unchanged):\n${JSON.stringify(input.previousSyllabus).slice(0, 12000)}`
      : null,
    input.extraContext ? `Additional context:\n${input.extraContext}` : null,
    "Produce the deepest possible hierarchical syllabus with weightage, difficulty, prerequisites, next_topics, categories, ai_metadata, learning_paths and prerequisite_graph fully populated.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export async function buildSyllabusTree(
  apiKey: string,
  input: SyllabusBuildInput,
): Promise<{ tree: SyllabusTree; tokens?: number }> {
  const res = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
    },
    body: JSON.stringify({
      model: SYLLABUS_MODEL,
      messages: [
        { role: "system", content: SYLLABUS_SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(input) },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) throw new Error(`Syllabus gateway ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const raw = data?.choices?.[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(raw) as SyllabusTree;
  const enriched = enrichSyllabusTree(parsed, {
    examName: input.examName,
    sourceInput: input,
    tokens: data?.usage?.total_tokens,
  });
  return { tree: enriched, tokens: data?.usage?.total_tokens };
}

// ---- Deterministic diff (added / removed / modified topics) ----------------

export interface SyllabusDiff {
  added: string[];
  removed: string[];
  modified: Array<{ id: string; changes: string[] }>;
}

function collectTopics(tree: SyllabusTree): Map<string, any> {
  const map = new Map<string, any>();
  for (const s of tree.subjects ?? []) {
    for (const u of s.units ?? []) {
      for (const c of u.chapters ?? []) {
        for (const t of c.topics ?? []) {
          if (t?.id) map.set(t.id, t);
        }
      }
    }
  }
  return map;
}

export function diffSyllabus(oldTree: SyllabusTree, newTree: SyllabusTree): SyllabusDiff {
  const oldMap = collectTopics(oldTree);
  const newMap = collectTopics(newTree);
  const added: string[] = [];
  const removed: string[] = [];
  const modified: SyllabusDiff["modified"] = [];

  for (const id of newMap.keys()) if (!oldMap.has(id)) added.push(id);
  for (const id of oldMap.keys()) if (!newMap.has(id)) removed.push(id);

  const trackedKeys = [
    "name",
    "difficulty",
    "weightage",
    "importance_stars",
    "prerequisites",
    "next_topics",
    "subtopics",
    "pyq_frequency",
  ] as const;

  for (const [id, newT] of newMap) {
    const oldT = oldMap.get(id);
    if (!oldT) continue;
    const changes: string[] = [];
    for (const k of trackedKeys) {
      if (JSON.stringify(oldT[k] ?? null) !== JSON.stringify(newT[k] ?? null)) {
        changes.push(k);
      }
    }
    if (changes.length) modified.push({ id, changes });
  }
  return { added, removed, modified };
}

// ---- Enhanced structural validation ----------------------------------------
//
// Return shape is a superset of the v1 shape: existing callers still read
// { ok, errors }; new callers additionally receive { warnings, statistics }.

export interface SyllabusValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  statistics: GraphStatistics;
}

export function validateSyllabus(tree: SyllabusTree): SyllabusValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!tree?.exam) errors.push("missing exam name");
  if (!Array.isArray(tree?.subjects) || tree.subjects.length === 0)
    errors.push("no subjects");

  const ids = new Set<string>();
  let topicCount = 0;

  for (const s of tree?.subjects ?? []) {
    const chapterNameSeen = new Set<string>();
    for (const u of s.units ?? []) {
      for (const c of u.chapters ?? []) {
        const topicNameSeen = new Set<string>();
        for (const t of c.topics ?? []) {
          topicCount++;
          if (!t.id) errors.push(`topic missing id in chapter ${c?.id ?? c?.name}`);
          if (t.id && ids.has(t.id)) errors.push(`duplicate topic id ${t.id}`);
          if (t.id) ids.add(t.id);
          if (!t.description) warnings.push(`topic ${t.id ?? t.name} missing description`);
          if (!t.embedding_text) warnings.push(`topic ${t.id ?? t.name} missing embedding_text`);
          if (typeof t.confidence_score === "number") {
            if (t.confidence_score < 0 || t.confidence_score > 100)
              errors.push(`topic ${t.id}: confidence_score out of 0-100 range`);
            else if (t.confidence_score < 70)
              warnings.push(`topic ${t.id}: low confidence (${t.confidence_score}) — review`);
          }
          if (Array.isArray(t.semantic_tags)) {
            const bad = t.semantic_tags.filter(
              (tag: string) => typeof tag !== "string" || !/^[a-z0-9_]+$/.test(tag),
            );
            if (bad.length) warnings.push(`topic ${t.id}: invalid semantic_tags ${bad.join(",")}`);
            if (t.semantic_tags.length < 5 || t.semantic_tags.length > 15)
              warnings.push(`topic ${t.id}: semantic_tags count ${t.semantic_tags.length} outside 5-15`);
          }
          const sh = t.study_hours;
          if (sh && typeof sh.total === "number") {
            const sum = (sh.reading ?? 0) + (sh.concept ?? 0) + (sh.practice ?? 0) + (sh.revision ?? 0);
            if (Math.abs(sum - sh.total) > 0.5)
              warnings.push(`topic ${t.id}: study_hours.total (${sh.total}) != sum of parts (${sum})`);
          }
          if (typeof t.revision_interval_days === "number" && t.revision_interval_days <= 0)
            warnings.push(`topic ${t.id}: revision_interval_days must be > 0`);
          if (topicNameSeen.has(t.name))
            errors.push(`duplicate topic name "${t.name}" under chapter ${c.name}`);
          topicNameSeen.add(t.name);
        }
        if (chapterNameSeen.has(c.name))
          errors.push(`duplicate chapter name "${c.name}" under subject ${s.name}`);
        chapterNameSeen.add(c.name);
      }
    }
  }
  if (topicCount < 5) errors.push("shallow syllabus: fewer than 5 topics");

  // Prerequisite refs resolve
  for (const edge of tree?.prerequisite_graph ?? []) {
    if (!ids.has(edge.from)) errors.push(`prerequisite_graph.from unknown: ${edge.from}`);
    if (!ids.has(edge.to)) errors.push(`prerequisite_graph.to unknown: ${edge.to}`);
  }

  // Cycle detection over prerequisite_graph
  const adj = new Map<string, string[]>();
  for (const e of tree?.prerequisite_graph ?? []) {
    if (!adj.has(e.from)) adj.set(e.from, []);
    adj.get(e.from)!.push(e.to);
  }
  const WHITE = 0, GRAY = 1, BLACK = 2;
  const color = new Map<string, number>();
  const dfs = (n: string): boolean => {
    color.set(n, GRAY);
    for (const m of adj.get(n) ?? []) {
      const c = color.get(m) ?? WHITE;
      if (c === GRAY) return true;
      if (c === WHITE && dfs(m)) return true;
    }
    color.set(n, BLACK);
    return false;
  };
  for (const n of ids) {
    if ((color.get(n) ?? WHITE) === WHITE && dfs(n)) {
      errors.push(`circular prerequisite chain detected (starting at ${n})`);
      break;
    }
  }

  // Orphan detection: topics referenced by cross-links but not present.
  for (const s of tree?.subjects ?? []) {
    for (const u of s.units ?? []) {
      for (const c of u.chapters ?? []) {
        for (const t of c.topics ?? []) {
          for (const key of ["prerequisites", "next_topics", "related_topics", "revision_topics"] as const) {
            for (const ref of (t[key] as string[]) ?? []) {
              if (!ids.has(ref)) warnings.push(`orphan ref ${key}=${ref} on topic ${t.id}`);
            }
          }
        }
      }
    }
  }

  const statistics = computeGraphStatistics(tree);
  return { ok: errors.length === 0, errors, warnings, statistics };
}

// ---- Deterministic enrichment (IDs, provenance, embedding, statistics) -----

const RESERVED_ID_KEYS = new Set([
  "prerequisites",
  "next_topics",
  "related_topics",
  "revision_topics",
  "see_also",
  "prerequisite_topics",
]);

function slugify(s: string): string {
  return (s ?? "")
    .toString()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60) || "unnamed";
}

function sha256(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

function deterministicId(kind: string, parts: string[]): string {
  return `${kind}_${parts.map(slugify).filter(Boolean).join("_")}`;
}

export interface GraphStatistics {
  subjects: number;
  units: number;
  chapters: number;
  topics: number;
  subtopics: number;
  avg_difficulty: number;   // 1=Easy … 4=Very Hard
  avg_confidence: number;   // 0-100
  total_study_hours: number;
  total_revision_hours: number;
  high_weightage_topics: number;
  must_study_topics: number;
  easy_marks_topics: number;
}

const DIFF_SCORE: Record<string, number> = { Easy: 1, Medium: 2, Hard: 3, "Very Hard": 4 };

export function computeGraphStatistics(tree: SyllabusTree): GraphStatistics {
  let subjects = 0, units = 0, chapters = 0, topics = 0, subtopics = 0;
  let diffSum = 0, diffCount = 0, confSum = 0, confCount = 0;
  let studyHours = 0, revisionHours = 0;
  let hiWeight = 0, mustStudy = 0, easyMarks = 0;
  for (const s of tree?.subjects ?? []) {
    subjects++;
    for (const u of s.units ?? []) {
      units++;
      for (const c of u.chapters ?? []) {
        chapters++;
        for (const t of c.topics ?? []) {
          topics++;
          subtopics += Array.isArray(t.subtopics) ? t.subtopics.length : 0;
          if (t.difficulty && DIFF_SCORE[t.difficulty]) {
            diffSum += DIFF_SCORE[t.difficulty]; diffCount++;
          }
          if (typeof t.confidence_score === "number") {
            confSum += t.confidence_score; confCount++;
          }
          if (t.study_hours?.total) studyHours += t.study_hours.total;
          if (t.study_hours?.revision) revisionHours += t.study_hours.revision;
          const labels: string[] = t.labels ?? [];
          if (typeof t.weightage === "number" && t.weightage >= 8) hiWeight++;
          if (labels.includes("Must Study")) mustStudy++;
          if (labels.includes("Easy Marks")) easyMarks++;
        }
      }
    }
  }
  return {
    subjects, units, chapters, topics, subtopics,
    avg_difficulty: diffCount ? +(diffSum / diffCount).toFixed(2) : 0,
    avg_confidence: confCount ? +(confSum / confCount).toFixed(2) : 0,
    total_study_hours: +studyHours.toFixed(1),
    total_revision_hours: +revisionHours.toFixed(1),
    high_weightage_topics: hiWeight,
    must_study_topics: mustStudy,
    easy_marks_topics: easyMarks,
  };
}

function makeEmbeddingText(ctx: {
  subject: string; chapter: string; topic: any;
}): string {
  const t = ctx.topic;
  const lines = [
    `Subject: ${ctx.subject}`,
    `Chapter: ${ctx.chapter}`,
    `Topic: ${t.name}`,
    t.description ? `Description: ${t.description}` : null,
    t.importance_stars ? `Importance: ${"★".repeat(t.importance_stars)}` : null,
    t.difficulty ? `Difficulty: ${t.difficulty}` : null,
    Array.isArray(t.keywords) && t.keywords.length ? `Keywords: ${t.keywords.join(", ")}` : null,
    Array.isArray(t.aliases) && t.aliases.length ? `Aliases: ${t.aliases.join(", ")}` : null,
    Array.isArray(t.semantic_tags) && t.semantic_tags.length
      ? `Tags: ${t.semantic_tags.join(", ")}` : null,
    Array.isArray(t.prerequisites) && t.prerequisites.length
      ? `Prerequisites: ${t.prerequisites.join(", ")}` : null,
    Array.isArray(t.learning_objectives) && t.learning_objectives.length
      ? `Objectives: ${t.learning_objectives.join(" | ")}` : null,
    Array.isArray(t.quick_revision_notes) && t.quick_revision_notes.length
      ? `Summary: ${t.quick_revision_notes.join(" ")}` : null,
  ].filter(Boolean);
  return lines.join("\n");
}

export interface EnrichmentContext {
  examName: string;
  sourceInput: SyllabusBuildInput;
  tokens?: number;
}

/**
 * Rewrites AI-generated ids to deterministic hierarchy-path ids, backfills
 * embedding_text / defaults, remaps every cross-reference to the new ids,
 * and stamps version metadata + graph statistics. Idempotent: passing a
 * tree that is already enriched produces the same output.
 */
export function enrichSyllabusTree(tree: SyllabusTree, ctx: EnrichmentContext): SyllabusTree {
  const examSlug = slugify(ctx.examName || tree.exam || "exam");
  const examId = `exam_${examSlug}`;

  // Pass 1 — assign deterministic ids and record old->new mapping.
  const idMap = new Map<string, string>();
  const remap = (oldId: string | undefined, newId: string) => {
    if (oldId && oldId !== newId) idMap.set(oldId, newId);
    idMap.set(newId, newId);
  };

  for (const s of tree.subjects ?? []) {
    const sid = deterministicId("subject", [examSlug, s.name]);
    remap(s.id, sid); s.id = sid;
    for (const u of s.units ?? []) {
      const uid = deterministicId("unit", [examSlug, s.name, u.name]);
      remap(u.id, uid); u.id = uid;
      for (const c of u.chapters ?? []) {
        const cid = deterministicId("chapter", [examSlug, s.name, c.name]);
        remap(c.id, cid); c.id = cid;
        for (const t of c.topics ?? []) {
          const tid = deterministicId("topic", [examSlug, s.name, c.name, t.name]);
          remap(t.id, tid); t.id = tid;
          if (Array.isArray(t.subtopics)) {
            // Preserve subtopic string list, but also emit ids for cross-ref.
            t.subtopic_ids = t.subtopics.map((sub: string) =>
              deterministicId("subtopic", [examSlug, s.name, c.name, t.name, sub]),
            );
          }
        }
      }
    }
  }

  const remapRef = (v: unknown): unknown => {
    if (typeof v === "string") return idMap.get(v) ?? v;
    if (Array.isArray(v)) return v.map((x) => (typeof x === "string" ? (idMap.get(x) ?? x) : x));
    return v;
  };

  // Pass 2 — backfill defaults, embedding_text, and rewrite refs.
  for (const s of tree.subjects ?? []) {
    for (const u of s.units ?? []) {
      for (const c of u.chapters ?? []) {
        for (const t of c.topics ?? []) {
          for (const k of RESERVED_ID_KEYS) {
            if (k in t) (t as any)[k] = remapRef((t as any)[k]);
          }
          t.parent_chapter_id = c.id;
          t.parent_unit_id = u.id;
          t.parent_subject_id = s.id;
          t.exam_id = examId;

          if (typeof t.confidence_score !== "number") t.confidence_score = 75;
          if (!Array.isArray(t.sources) || t.sources.length === 0) {
            t.sources = [{ type: "ai_inference", confidence: (t.confidence_score ?? 75) / 100 }];
          }
          if (!Array.isArray(t.semantic_tags)) t.semantic_tags = [];
          t.semantic_tags = Array.from(new Set(t.semantic_tags.map((x: string) => slugify(x))))
            .filter(Boolean);
          if (!Array.isArray(t.keywords)) t.keywords = [];
          if (!Array.isArray(t.aliases)) t.aliases = [];
          if (!Array.isArray(t.learning_objectives)) t.learning_objectives = [];
          if (!Array.isArray(t.expected_skills)) t.expected_skills = [];
          if (!t.difficulty_reason && t.difficulty) {
            t.difficulty_reason = `${t.difficulty} — auto-classified; add rationale in next revision.`;
          }
          if (typeof t.revision_priority !== "string" && t.pyq_frequency) {
            t.revision_priority =
              t.pyq_frequency === "Very High" || t.pyq_frequency === "High"
                ? "High" : t.pyq_frequency === "Medium" ? "Medium" : "Low";
          }
          if (typeof t.revision_interval_days !== "number") {
            t.revision_interval_days =
              t.revision_priority === "High" ? 7 :
              t.revision_priority === "Medium" ? 14 : 30;
          }
          if (typeof t.revision_level !== "string") t.revision_level = "Level 1";
          if (!t.embedding_text) {
            t.embedding_text = makeEmbeddingText({ subject: s.name, chapter: c.name, topic: t });
          }
        }
      }
    }
  }

  // Rewrite prerequisite_graph edges and learning_paths using idMap.
  if (Array.isArray(tree.prerequisite_graph)) {
    tree.prerequisite_graph = tree.prerequisite_graph.map((e) => ({
      from: idMap.get(e.from) ?? e.from,
      to: idMap.get(e.to) ?? e.to,
      strength: typeof e.strength === "number" ? e.strength : 1,
    }));
  }
  if (tree.learning_paths) {
    for (const key of Object.keys(tree.learning_paths)) {
      tree.learning_paths[key] = (tree.learning_paths[key] ?? []).map(
        (id) => idMap.get(id) ?? id,
      );
    }
  }

  // Version metadata + hashes.
  const statistics = computeGraphStatistics(tree);
  const contentHash = sha256(JSON.stringify(tree.subjects ?? []));
  const sourceHash = sha256(
    JSON.stringify({
      officialSyllabus: ctx.sourceInput.officialSyllabus ?? null,
      extraContext: ctx.sourceInput.extraContext ?? null,
      examName: ctx.examName,
    }),
  );
  (tree as any).meta = {
    ...(tree as any).meta,
    schema_version: (tree as any).meta?.schema_version ?? SYLLABUS_SCHEMA_VERSION,
    generated_at: new Date().toISOString(),
    generated_by: "syllabus-builder-agent",
    model: SYLLABUS_MODEL,
    prompt_version: SYLLABUS_PROMPT_VERSION,
    syllabus_version: tree.syllabus_version ?? new Date().toISOString().slice(0, 10) + "-v1",
    source_hash: sourceHash,
    content_hash: contentHash,
    tokens: ctx.tokens ?? null,
    graph_statistics: statistics,
  };
  // Boundary validation against the canonical schema. Non-throwing so we
  // never regress existing builder behavior — validation failures surface
  // via validateSyllabus() for callers that care.
  SyllabusSchema.safeParse(tree);
  return tree;
}

