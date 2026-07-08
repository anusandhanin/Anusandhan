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

// ---- Basic structural validation ------------------------------------------

export function validateSyllabus(tree: SyllabusTree): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!tree?.exam) errors.push("missing exam name");
  if (!Array.isArray(tree?.subjects) || tree.subjects.length === 0)
    errors.push("no subjects");

  const ids = new Set<string>();
  let topicCount = 0;
  for (const s of tree?.subjects ?? []) {
    for (const u of s.units ?? []) {
      for (const c of u.chapters ?? []) {
        for (const t of c.topics ?? []) {
          topicCount++;
          if (!t.id) errors.push(`topic missing id in chapter ${c?.id ?? c?.name}`);
          if (t.id && ids.has(t.id)) errors.push(`duplicate topic id ${t.id}`);
          if (t.id) ids.add(t.id);
        }
      }
    }
  }
  if (topicCount < 5) errors.push("shallow syllabus: fewer than 5 topics");

  // Ensure prerequisite ids resolve
  for (const edge of tree?.prerequisite_graph ?? []) {
    if (!ids.has(edge.from)) errors.push(`prerequisite_graph.from unknown: ${edge.from}`);
    if (!ids.has(edge.to)) errors.push(`prerequisite_graph.to unknown: ${edge.to}`);
  }
  return { ok: errors.length === 0, errors };
}
