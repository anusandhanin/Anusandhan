import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, logInvocation, ok, requireAuth, safe, startTimer, supabaseForUser } from "./_shared";

export const searchConceptsTool = defineTool({
  name: "search_concepts",
  title: "Search knowledge graph concepts",
  description: "Search the Anusandhan Learning Knowledge Graph by keyword. Returns concepts with the caller's mastery when known.",
  inputSchema: {
    query: z.string().min(1),
    subject: z.string().optional(),
    limit: z.number().int().min(1).max(50).default(20),
  },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async (i, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    await logInvocation(ctx, "search_concepts", i);
    const supabase = supabaseForUser(ctx);
    let q = supabase.from("concepts").select("id,slug,title,subject,chapter,difficulty,importance,exam_weight,est_minutes").ilike("title", `%${i.query}%`).limit(i.limit);
    if (i.subject) q = q.eq("subject", i.subject);
    const res = await safe(q, { data: [] as any[] });
    const ids = (res.data ?? []).map((c: any) => c.id);
    const mastery = ids.length
      ? await safe(supabase.from("user_concept_mastery").select("concept_id,mastery_score").in("concept_id", ids), { data: [] as any[] })
      : { data: [] as any[] };
    const mMap = new Map((mastery.data ?? []).map((m: any) => [m.concept_id, Number(m.mastery_score ?? 0)]));
    const results = (res.data ?? []).map((c: any) => ({ ...c, mastery: mMap.get(c.id) ?? null }));
    return ok({ query: i.query, count: results.length, results }, undefined, { tool: "search_concepts", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const getConceptTool = defineTool({
  name: "get_concept",
  title: "Get a concept",
  description: "Fetch a single concept with the caller's mastery, prerequisites, and revision status.",
  inputSchema: { concept_id: z.string().uuid() },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ concept_id }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const conceptRes = await safe(supabase.from("concepts").select("*").eq("id", concept_id).maybeSingle(), { data: null as any });
    if (!conceptRes.data) return fail("CONCEPT_NOT_FOUND", "Concept not found", { retryable: false });
    const [mastery, prereqEdges] = await Promise.all([
      safe(supabase.from("user_concept_mastery").select("mastery_score,last_reviewed_at,next_review_at").eq("concept_id", concept_id).maybeSingle(), { data: null as any }),
      safe(supabase.from("concept_edges").select("from_concept,relation,weight").eq("to_concept", concept_id).eq("relation","prerequisite"), { data: [] as any[] }),
    ]);
    return ok({
      concept: conceptRes.data,
      mastery: mastery.data,
      prerequisites: prereqEdges.data ?? [],
      revision_status: mastery.data?.next_review_at ?? null,
    }, undefined, { tool: "get_concept", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const getRelatedConceptsTool = defineTool({
  name: "get_related_concepts",
  title: "Get related concepts",
  description: "Return concepts related to the given concept via the knowledge graph (prerequisites, successors, siblings).",
  inputSchema: {
    concept_id: z.string().uuid(),
    limit: z.number().int().min(1).max(50).default(20),
  },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ concept_id, limit }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const [outEdges, inEdges] = await Promise.all([
      safe(supabase.from("concept_edges").select("to_concept,relation,weight").eq("from_concept", concept_id).limit(limit), { data: [] as any[] }),
      safe(supabase.from("concept_edges").select("from_concept,relation,weight").eq("to_concept", concept_id).limit(limit), { data: [] as any[] }),
    ]);
    const ids = new Set<string>([
      ...(outEdges.data ?? []).map((e: any) => e.to_concept),
      ...(inEdges.data ?? []).map((e: any) => e.from_concept),
    ]);
    const concepts = ids.size
      ? await safe(supabase.from("concepts").select("id,slug,title,subject,chapter").in("id", Array.from(ids)), { data: [] as any[] })
      : { data: [] as any[] };
    return ok({
      concept_id,
      out_edges: outEdges.data ?? [],
      in_edges: inEdges.data ?? [],
      related: concepts.data ?? [],
    }, undefined, { tool: "get_related_concepts", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
