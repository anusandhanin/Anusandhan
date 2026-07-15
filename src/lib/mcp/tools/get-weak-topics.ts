import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { logInvocation, ok, requireAuth, supabaseForUser } from "./_shared";

export default defineTool({
  name: "get_weak_topics",
  title: "Get weak topics",
  description:
    "Return the student's weakest concepts based on Anusandhan's mastery intelligence: mastery score, confidence, retention, error frequency, and recommended actions.",
  inputSchema: {
    limit: z.number().int().min(1).max(50).default(10),
    subject: z.string().optional(),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ limit, subject }, ctx) => {
    const guard = requireAuth(ctx);
    if (guard) return guard;
    await logInvocation(ctx, "get_weak_topics", { limit, subject });
    const supabase = supabaseForUser(ctx);

    let q = supabase
      .from("user_concept_mastery")
      .select("concept_id, mastery_score, confidence, retention, error_count, last_reviewed_at, subject")
      .order("mastery_score", { ascending: true })
      .limit(limit);
    if (subject) q = q.eq("subject", subject);
    const { data, error } = await q;
    if (error) return ok({ weak_topics: [], note: error.message });

    const weak_topics = (data ?? []).map((row: any) => ({
      concept_id: row.concept_id,
      subject: row.subject,
      mastery_score: row.mastery_score,
      confidence: row.confidence,
      retention: row.retention,
      error_frequency: row.error_count,
      last_reviewed_at: row.last_reviewed_at,
      recommended_actions: [
        "Review the concept card in Anusandhan",
        "Do a 5-question targeted quiz",
        "Schedule a spaced-repetition review",
      ],
      estimated_recovery_minutes: Math.max(15, Math.round((1 - (row.mastery_score ?? 0)) * 60)),
    }));

    return ok({ weak_topics });
  },
});
