// PYQ Intelligence Agent — typed server function wrapper.
//
// Non-breaking additive endpoint. Composes an evidence bundle from the
// existing PYQ tables and runs the agent to produce the holistic report.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  exam_id: z.string().uuid(),
  subject_id: z.string().uuid().optional(),
  chapter_id: z.string().uuid().optional(),
  year_from: z.number().int().optional(),
  year_to: z.number().int().optional(),
  include_student_overlay: z.boolean().default(false),
  notes: z.string().optional(),
});

export const runPyqIntelligenceReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => Input.parse(i))
  .handler(async ({ data, context }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    const { supabase, userId } = context;
    const { runPyqIntelligenceAgent, assessSufficiency } =
      await import("@/lib/pyq-intelligence-agent.server");

    // 1. Yearly stats (facts about topic frequency + difficulty per year).
    let yearlyQ = supabase
      .from("pyq_yearly_stats")
      .select("*")
      .eq("exam_id", data.exam_id);
    if (data.year_from) yearlyQ = yearlyQ.gte("year", data.year_from);
    if (data.year_to) yearlyQ = yearlyQ.lte("year", data.year_to);
    const { data: yearly } = await yearlyQ;

    // 2. Concept weights (frequency of concepts).
    let conceptQ = supabase
      .from("pyq_concept_weights")
      .select("*")
      .eq("exam_id", data.exam_id);
    if (data.subject_id) conceptQ = conceptQ.eq("subject_id", data.subject_id);
    const { data: concepts } = await conceptQ.limit(300);

    // 3. Candidate questions for "suggested_next_pyqs".
    let candidateQ = supabase
      .from("pyq_questions")
      .select("id, topic_id, year, difficulty")
      .eq("exam_id", data.exam_id)
      .limit(50);
    if (data.subject_id) candidateQ = candidateQ.eq("subject_id", data.subject_id);
    const { data: candidates } = await candidateQ;

    // 4. Optional student overlay.
    let studentStats: any | undefined;
    if (data.include_student_overlay) {
      const { data: perf } = await supabase
        .from("pyq_user_performance" as any)
        .select("*")
        .eq("user_id", userId)
        .eq("exam_id", data.exam_id)
        .maybeSingle();
      if (perf) studentStats = perf;
    }

    // Aggregate topic frequency across years.
    const topicMap = new Map<string, { years: Set<number>; count: number }>();
    const diffByYear = new Map<
      number,
      { easy: number; medium: number; hard: number; very_hard: number }
    >();
    for (const row of (yearly ?? []) as any[]) {
      if (row.topic) {
        const t = topicMap.get(row.topic) ?? { years: new Set<number>(), count: 0 };
        if (row.year) t.years.add(row.year);
        t.count += row.count ?? 1;
        topicMap.set(row.topic, t);
      }
      if (row.year) {
        const d = diffByYear.get(row.year) ?? { easy: 0, medium: 0, hard: 0, very_hard: 0 };
        d.easy += row.easy_count ?? 0;
        d.medium += row.medium_count ?? 0;
        d.hard += row.hard_count ?? 0;
        d.very_hard += row.very_hard_count ?? 0;
        diffByYear.set(row.year, d);
      }
    }
    const totalCount = [...topicMap.values()].reduce((s, v) => s + v.count, 0) || 1;
    const topic_frequency = [...topicMap.entries()].map(([topic, v]) => ({
      topic,
      count: v.count,
      years: [...v.years].sort((a, b) => a - b),
      share_pct: +((v.count / totalCount) * 100).toFixed(2),
    }));

    const years_covered = [...diffByYear.keys()].sort((a, b) => a - b);
    const evidence = {
      exam: data.exam_id,
      scope: data.subject_id ? `subject:${data.subject_id}` : undefined,
      years_covered,
      total_papers: years_covered.length,
      total_questions: totalCount,
      topic_frequency,
      concept_frequency: (concepts ?? []).map((c: any) => ({
        concept: c.concept_name ?? c.name ?? String(c.concept_id ?? ""),
        topic: c.topic_name ?? undefined,
        years: c.years ?? [],
        count: c.count ?? c.weight ?? 0,
        difficulty: c.difficulty ?? undefined,
      })),
      difficulty_by_year: [...diffByYear.entries()].map(([year, d]) => ({
        year, ...d,
      })),
      candidate_questions: (candidates ?? []).map((q: any) => ({
        id: q.id, year: q.year, difficulty: q.difficulty,
      })),
      student_stats: studentStats,
      notes: data.notes,
    };

    if (assessSufficiency(evidence) === "Insufficient") {
      return {
        report: {
          executive_summary: "More papers are needed to make a reliable prediction.",
          key_statistics: [],
          topic_distribution: [],
          frequency_analysis: [],
          trend_detection: [],
          difficulty_analysis: [],
          recurring_concepts: [],
          high_probability_topics: [],
          missing_topics: [],
          question_evolution: [],
          weak_areas: [],
          personalized_recommendations: [],
          suggested_next_pyqs: [],
          suggested_mock_test: null,
          confidence_score: {
            overall_pct: 0,
            reasoning: "Not enough historical papers/questions in evidence.",
            data_sufficiency: "Insufficient",
          },
          data_sources_used: ["pyq_yearly_stats", "pyq_concept_weights"],
        },
        evidence,
      };
    }

    const { report, tokens } = await runPyqIntelligenceAgent(apiKey, evidence);
    return { report, tokens, evidence };
  });
