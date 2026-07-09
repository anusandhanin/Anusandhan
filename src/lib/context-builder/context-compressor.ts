import type { AIContext, KnowledgeContext, RetrievalContextSlice } from "./context.types";

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/** Truncate a description to a max-token budget while keeping sentence boundaries. */
export function summarizeText(text: string, maxTokens: number): string {
  const maxChars = maxTokens * 4;
  if (text.length <= maxChars) return text;
  const cut = text.slice(0, maxChars);
  const lastStop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("\n"));
  return (lastStop > 200 ? cut.slice(0, lastStop + 1) : cut) + "…";
}

export interface Allocation {
  retrieval: number;
  knowledge: number;
  memory: number;
  userLearning: number;
  instructions: number;
}

export const defaultAllocation: Allocation = {
  retrieval: 0.30,
  knowledge: 0.20,
  memory: 0.15,
  userLearning: 0.15,
  instructions: 0.20,
};

/** Apply per-section token budgets to knowledge + retrieval slices. Returns kept/dropped counts. */
export function compressContext(ctx: AIContext, allocation: Allocation = defaultAllocation): {
  knowledge: KnowledgeContext;
  retrieval: RetrievalContextSlice;
  tokensUsed: number;
  dropped: string[];
} {
  const dropped: string[] = [];
  const budget = ctx.metadata.tokenBudget;
  const rBudget = Math.floor(budget * allocation.retrieval);
  const kBudget = Math.floor(budget * allocation.knowledge);

  // Retrieval — keep by score until budget exhausted; compress descriptions.
  const kept = { documents: [], pyqs: [], notes: [], flashcards: [] } as Pick<
    RetrievalContextSlice, "documents" | "pyqs" | "notes" | "flashcards"
  >;
  let rUsed = 0;
  const pushWithBudget = (arr: keyof typeof kept, source: RetrievalContextSlice[typeof arr]) => {
    for (const r of source) {
      const body = summarizeText(r.entity.description ?? r.entity.summary ?? r.entity.title, 200);
      const cost = estimateTokens(body) + 20;
      if (rUsed + cost > rBudget) { dropped.push(`retrieval:${r.entity.id}`); continue; }
      rUsed += cost;
      kept[arr].push({ ...r, entity: { ...r.entity, description: body } });
    }
  };
  pushWithBudget("documents", ctx.retrieval.documents);
  pushWithBudget("pyqs", ctx.retrieval.pyqs);
  pushWithBudget("notes", ctx.retrieval.notes);
  pushWithBudget("flashcards", ctx.retrieval.flashcards);

  // Knowledge — cap items by budget.
  let kUsed = 0;
  const capItems = <T extends { name?: string; latex?: string; term?: string; summary?: string; definition?: string; description?: string }>(items: T[]): T[] => {
    const out: T[] = [];
    for (const item of items) {
      const cost = estimateTokens(JSON.stringify(item));
      if (kUsed + cost > kBudget) { dropped.push(`knowledge:${item.name ?? item.term ?? item.latex ?? ""}`); continue; }
      kUsed += cost;
      out.push(item);
    }
    return out;
  };

  const knowledge: KnowledgeContext = {
    concepts: capItems(ctx.knowledge.concepts),
    formulas: capItems(ctx.knowledge.formulas),
    definitions: capItems(ctx.knowledge.definitions),
    relationships: ctx.knowledge.relationships.slice(0, 25),
  };

  const retrieval: RetrievalContextSlice = {
    ...kept,
    score: ctx.retrieval.score,
    citations: ctx.retrieval.citations,
  };

  return { knowledge, retrieval, tokensUsed: rUsed + kUsed, dropped };
}
