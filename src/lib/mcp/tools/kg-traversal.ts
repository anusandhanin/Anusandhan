import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { logInvocation, ok, requireAuth, safe, startTimer, supabaseForUser } from "./_shared";

/** Walk concept_edges in a direction to collect ancestors/descendants. */
async function walk(supabase: any, startId: string, relation: string, direction: "up" | "down", maxDepth = 5) {
  const visited = new Set<string>();
  const layers: { depth: number; concepts: string[] }[] = [];
  let frontier = [startId];
  for (let depth = 1; depth <= maxDepth && frontier.length; depth++) {
    const col = direction === "up" ? "to_concept" : "from_concept";
    const other = direction === "up" ? "from_concept" : "to_concept";
    const { data } = await supabase.from("concept_edges").select(`${col},${other},weight`).in(col, frontier).eq("relation", relation);
    const next: string[] = [];
    for (const row of (data ?? [])) {
      const n = row[other];
      if (n && !visited.has(n) && n !== startId) { visited.add(n); next.push(n); }
    }
    if (next.length) layers.push({ depth, concepts: next });
    frontier = next;
  }
  return { visited: Array.from(visited), layers };
}

async function hydrateConcepts(supabase: any, ids: string[]) {
  if (!ids.length) return [];
  const res = await safe(supabase.from("concepts").select("id,slug,title,subject,chapter,difficulty,importance,exam_weight").in("id", ids), { data: [] as any[] });
  return res.data ?? [];
}

export const getPrerequisitesTool = defineTool({
  name: "get_prerequisites",
  title: "Get concept prerequisites",
  description: "Return prerequisite concepts (walking `prerequisite` edges upward) for a concept, layered by depth.",
  inputSchema: { concept_id: z.string().uuid(), max_depth: z.number().int().min(1).max(6).default(3) },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ concept_id, max_depth }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const { visited, layers } = await walk(supabase, concept_id, "prerequisite", "up", max_depth);
    const concepts = await hydrateConcepts(supabase, visited);
    return ok({ concept_id, prerequisites: concepts, layers }, undefined, { tool: "get_prerequisites", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const getDependentsTool = defineTool({
  name: "get_dependents",
  title: "Get concept dependents",
  description: "Return dependent concepts (walking `prerequisite` edges downward — concepts that require this one).",
  inputSchema: { concept_id: z.string().uuid(), max_depth: z.number().int().min(1).max(6).default(3) },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ concept_id, max_depth }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const { visited, layers } = await walk(supabase, concept_id, "prerequisite", "down", max_depth);
    const concepts = await hydrateConcepts(supabase, visited);
    return ok({ concept_id, dependents: concepts, layers }, undefined, { tool: "get_dependents", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const getLearningPathTool = defineTool({
  name: "get_learning_path",
  title: "Compute a learning path",
  description: "Compute a recommended learning path to reach a target concept: prerequisites in topological order, layered by depth. Includes the caller's mastery on each step.",
  inputSchema: { concept_id: z.string().uuid(), max_depth: z.number().int().min(1).max(6).default(4) },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ concept_id, max_depth }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const { layers } = await walk(supabase, concept_id, "prerequisite", "up", max_depth);
    // Recommended order: deepest prerequisite first → target.
    const ordered = [...layers].sort((a, b) => b.depth - a.depth).flatMap((l) => l.concepts);
    ordered.push(concept_id);
    const concepts = await hydrateConcepts(supabase, ordered);
    const mastery = ordered.length
      ? await safe(supabase.from("user_concept_mastery").select("concept_id,mastery_score").in("concept_id", ordered), { data: [] as any[] })
      : { data: [] as any[] };
    const mMap = new Map((mastery.data ?? []).map((m: any) => [m.concept_id, Number(m.mastery_score ?? 0)]));
    const byId = new Map(concepts.map((c: any) => [c.id, c]));
    const path = ordered.map((id, idx) => ({ step: idx + 1, ...(byId.get(id) ?? { id }), mastery: mMap.get(id) ?? null }));
    return ok({ target: concept_id, path }, undefined, { tool: "get_learning_path", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const getConceptClusterTool = defineTool({
  name: "get_concept_cluster",
  title: "Get concept cluster",
  description: "Return concepts clustered around a seed concept (both prerequisites and dependents up to a depth).",
  inputSchema: { concept_id: z.string().uuid(), max_depth: z.number().int().min(1).max(4).default(2) },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ concept_id, max_depth }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const [up, down] = await Promise.all([
      walk(supabase, concept_id, "prerequisite", "up", max_depth),
      walk(supabase, concept_id, "prerequisite", "down", max_depth),
    ]);
    const ids = Array.from(new Set([concept_id, ...up.visited, ...down.visited]));
    const concepts = await hydrateConcepts(supabase, ids);
    return ok({ seed: concept_id, cluster: concepts, prerequisites_layers: up.layers, dependents_layers: down.layers }, undefined, {
      tool: "get_concept_cluster", toolVersion: "1.0.0", executionTimeMs: stop(),
    });
  },
});

export const getConceptRelationshipsTool = defineTool({
  name: "get_concept_relationships",
  title: "Get concept relationships",
  description: "Return all direct edges for a concept grouped by relation type.",
  inputSchema: { concept_id: z.string().uuid() },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ concept_id }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const [outRes, inRes] = await Promise.all([
      safe(supabase.from("concept_edges").select("to_concept,relation,weight").eq("from_concept", concept_id), { data: [] as any[] }),
      safe(supabase.from("concept_edges").select("from_concept,relation,weight").eq("to_concept", concept_id), { data: [] as any[] }),
    ]);
    const grouped: Record<string, any[]> = {};
    for (const e of (outRes.data ?? [])) (grouped[e.relation] ??= []).push({ direction: "out", ...e });
    for (const e of (inRes.data ?? [])) (grouped[e.relation] ??= []).push({ direction: "in", ...e });
    return ok({ concept_id, relationships: grouped }, undefined, { tool: "get_concept_relationships", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});

export const searchLearningGraphTool = defineTool({
  name: "search_learning_graph",
  title: "Search learning graph",
  description: "Search concepts by title with graph metadata (out/in edge counts, mastery).",
  inputSchema: { query: z.string().min(1), limit: z.number().int().min(1).max(50).default(20) },
  annotations: { readOnlyHint: true, idempotentHint: true },
  handler: async ({ query, limit }, ctx) => {
    const guard = requireAuth(ctx); if (guard) return guard;
    const stop = startTimer();
    const supabase = supabaseForUser(ctx);
    const conceptsRes = await safe(supabase.from("concepts").select("id,slug,title,subject,chapter,difficulty,importance,exam_weight").ilike("title", `%${query}%`).limit(limit), { data: [] as any[] });
    const ids = (conceptsRes.data ?? []).map((c: any) => c.id);
    const [edgesOut, edgesIn, mastery] = await Promise.all([
      ids.length ? safe(supabase.from("concept_edges").select("from_concept").in("from_concept", ids), { data: [] as any[] }) : Promise.resolve({ data: [] as any[] }),
      ids.length ? safe(supabase.from("concept_edges").select("to_concept").in("to_concept", ids), { data: [] as any[] }) : Promise.resolve({ data: [] as any[] }),
      ids.length ? safe(supabase.from("user_concept_mastery").select("concept_id,mastery_score").in("concept_id", ids), { data: [] as any[] }) : Promise.resolve({ data: [] as any[] }),
    ]);
    const outCount = new Map<string, number>();
    const inCount = new Map<string, number>();
    for (const e of (edgesOut.data ?? [])) outCount.set(e.from_concept, (outCount.get(e.from_concept) ?? 0) + 1);
    for (const e of (edgesIn.data ?? [])) inCount.set(e.to_concept, (inCount.get(e.to_concept) ?? 0) + 1);
    const mMap = new Map((mastery.data ?? []).map((m: any) => [m.concept_id, Number(m.mastery_score ?? 0)]));
    const results = (conceptsRes.data ?? []).map((c: any) => ({ ...c, out_edges: outCount.get(c.id) ?? 0, in_edges: inCount.get(c.id) ?? 0, mastery: mMap.get(c.id) ?? null }));
    return ok({ query, count: results.length, results }, undefined, { tool: "search_learning_graph", toolVersion: "1.0.0", executionTimeMs: stop() });
  },
});
