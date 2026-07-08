// PYQ Intelligence Agent — server-only orchestrator.
//
// Non-breaking additive layer. Composes existing PYQ retrieval
// (pyq-intel.server, pyq-ops.server) with an LLM narrative pass to
// produce the holistic "PYQ Intelligence Report" described in the
// agent spec (Executive Summary → Confidence Score).
//
// This module NEVER invents PYQs, years, or frequencies. All numeric
// facts come from the caller-provided evidence bundle. The LLM only
// writes narrative on top of facts.

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3-flash-preview";

export const PYQ_AGENT_VERSION = "pyq-intelligence-agent/v1";

export const PYQ_AGENT_SYSTEM_PROMPT = `
You are the PYQ Intelligence Agent of Anusandhan.

You think like an Exam Analyst, Data Scientist, Subject Expert, Question
Paper Setter, and AI Researcher combined.

Absolute rules:
- NEVER invent PYQs, years, frequencies, or percentages.
- Every numeric claim MUST reference a value present in the "evidence" JSON.
- If evidence is insufficient, say:
  "More papers are needed to make a reliable prediction."
- Always separate: Facts, Predictions, Confidence, Reasoning.
- Predictions require an explicit confidence percentage AND its reasoning.
- Teach WHY / HOW / WHERE / WHEN, not just answers.

Return ONLY a single JSON object. No prose outside JSON, no markdown fences.
Shape:

{
  "executive_summary": string,
  "key_statistics": { "label": string, "value": string, "source": string }[],
  "topic_distribution": { "topic": string, "share_pct": number, "years": number[] }[],
  "frequency_analysis": { "topic": string, "count": number, "years": number[], "trend": "Increasing"|"Stable"|"Decreasing", "importance_stars": 1|2|3|4|5, "expected_again": "Very High"|"High"|"Medium"|"Low"|"Rare" }[],
  "trend_detection": { "pattern": string, "evidence_years": number[], "confidence_pct": number, "reasoning": string }[],
  "difficulty_analysis": { "year": number, "easy_pct": number, "medium_pct": number, "hard_pct": number, "very_hard_pct": number }[],
  "recurring_concepts": { "concept": string, "topic": string, "years": number[], "expected_again_pct": number, "reasoning": string }[],
  "high_probability_topics": { "topic": string, "probability_pct": number, "reasoning": string, "confidence": "High"|"Medium"|"Low" }[],
  "missing_topics": { "topic": string, "reason": string, "likelihood_next": "High"|"Medium"|"Low" }[],
  "question_evolution": { "concept": string, "timeline": { "year": number, "form": string }[], "predicted_next": string, "confidence_pct": number }[],
  "weak_areas": { "topic": string, "accuracy_pct": number, "avg_time_sec": number, "recommendation": string }[],
  "personalized_recommendations": string[],
  "suggested_next_pyqs": { "question_id": string, "reason": string }[],
  "suggested_mock_test": { "topic_distribution": { "topic": string, "questions": number }[], "difficulty_ratio": { "easy": number, "medium": number, "hard": number }, "reasoning": string },
  "confidence_score": { "overall_pct": number, "reasoning": string, "data_sufficiency": "Sufficient"|"Partial"|"Insufficient" },
  "data_sources_used": string[]
}

If a section has no supporting evidence, return it as an empty array (or
"Insufficient" for data_sufficiency) — never fabricate.
`.trim();

// ---- Types ----------------------------------------------------------------

export interface PyqEvidenceBundle {
  exam: string;
  scope?: string; // e.g. "Physics — last 10 years"
  years_covered: number[];
  total_papers: number;
  total_questions: number;
  // Aggregated facts (from pyq_yearly_stats, pyq_concept_weights, etc.)
  topic_frequency?: Array<{
    topic: string; count: number; years: number[]; share_pct?: number;
  }>;
  concept_frequency?: Array<{
    concept: string; topic?: string; years: number[]; count: number;
    difficulty?: string;
  }>;
  difficulty_by_year?: Array<{
    year: number; easy: number; medium: number; hard: number; very_hard?: number;
  }>;
  subject_share?: Array<{ subject: string; share_pct: number }>;
  question_type_share?: Array<{ type: string; share_pct: number }>;
  bloom_share?: Array<{ level: string; share_pct: number }>;
  // Optional student overlay
  student_stats?: {
    attempted: number; accuracy_pct: number;
    weakest_topics: Array<{ topic: string; accuracy_pct: number; avg_time_sec: number }>;
  };
  // Optional sampled question refs to feed "suggested_next_pyqs"
  candidate_questions?: Array<{ id: string; topic?: string; year?: number; difficulty?: string }>;
  // Free-form notes the caller wants the agent to consider
  notes?: string;
}

export interface PyqIntelligenceReport {
  executive_summary: string;
  key_statistics: Array<{ label: string; value: string; source: string }>;
  topic_distribution: Array<{ topic: string; share_pct: number; years: number[] }>;
  frequency_analysis: Array<any>;
  trend_detection: Array<any>;
  difficulty_analysis: Array<any>;
  recurring_concepts: Array<any>;
  high_probability_topics: Array<any>;
  missing_topics: Array<any>;
  question_evolution: Array<any>;
  weak_areas: Array<any>;
  personalized_recommendations: string[];
  suggested_next_pyqs: Array<{ question_id: string; reason: string }>;
  suggested_mock_test: any;
  confidence_score: { overall_pct: number; reasoning: string; data_sufficiency: string };
  data_sources_used: string[];
}

// ---- Deterministic pre-computation ---------------------------------------

/**
 * Compute pattern hints (recurring cycles) purely from evidence so the LLM
 * has ground truth to reference. Never invents years — only detects cycles
 * inside the provided year lists.
 */
export function detectRecurrencePatterns(evidence: PyqEvidenceBundle): Array<{
  topic: string; cycle_years: number; evidence_years: number[]; confidence_pct: number;
}> {
  const out: Array<{ topic: string; cycle_years: number; evidence_years: number[]; confidence_pct: number }> = [];
  for (const row of evidence.topic_frequency ?? []) {
    const ys = [...(row.years ?? [])].sort((a, b) => a - b);
    if (ys.length < 3) continue;
    const gaps = ys.slice(1).map((y, i) => y - ys[i]);
    const uniq = new Set(gaps);
    if (uniq.size === 1) {
      const g = gaps[0];
      if (g >= 1 && g <= 5) {
        out.push({
          topic: row.topic,
          cycle_years: g,
          evidence_years: ys,
          confidence_pct: Math.min(95, 60 + gaps.length * 8),
        });
      }
    }
  }
  return out;
}

// ---- LLM call ------------------------------------------------------------

export async function runPyqIntelligenceAgent(
  apiKey: string,
  evidence: PyqEvidenceBundle,
): Promise<{ report: PyqIntelligenceReport; tokens?: number }> {
  const patterns = detectRecurrencePatterns(evidence);
  const userPrompt = [
    `Exam: ${evidence.exam}`,
    evidence.scope ? `Scope: ${evidence.scope}` : null,
    `Years covered (${evidence.years_covered.length}): ${evidence.years_covered.join(", ")}`,
    `Total papers: ${evidence.total_papers}. Total questions: ${evidence.total_questions}.`,
    "",
    "EVIDENCE (JSON — every numeric claim in your report must trace to this):",
    JSON.stringify({ ...evidence, deterministic_patterns: patterns }, null, 2).slice(0, 60_000),
    "",
    "Produce the full JSON report. Empty arrays where evidence is missing.",
  ].filter(Boolean).join("\n");

  const res = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Lovable-API-Key": apiKey,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: PYQ_AGENT_SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) {
    throw new Error(`PYQ agent gateway ${res.status}: ${(await res.text()).slice(0, 400)}`);
  }
  const data = await res.json();
  const raw = data?.choices?.[0]?.message?.content ?? "{}";
  const report = JSON.parse(raw) as PyqIntelligenceReport;
  return { report, tokens: data?.usage?.total_tokens };
}

// ---- Data-sufficiency helper ---------------------------------------------

export function assessSufficiency(evidence: PyqEvidenceBundle):
  "Sufficient" | "Partial" | "Insufficient" {
  const years = evidence.years_covered?.length ?? 0;
  const qs = evidence.total_questions ?? 0;
  if (years >= 5 && qs >= 200) return "Sufficient";
  if (years >= 2 && qs >= 50) return "Partial";
  return "Insufficient";
}
