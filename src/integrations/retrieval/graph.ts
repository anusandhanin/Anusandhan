/**
 * Knowledge Graph enrichment for retrieval (Prompt 21.3).
 *
 * Pluggable resolver — callers can register a project-specific graph
 * expander. Retrieval works without one (returns the original query terms).
 */
export interface GraphExpansion {
  concepts: string[];
  prerequisites: string[];
  parents: string[];
  children: string[];
  aliases: string[];
}

export type GraphResolver = (query: string, hints?: {
  exam?: string;
  subject?: string;
  chapter?: string;
}) => Promise<GraphExpansion> | GraphExpansion;

let resolver: GraphResolver | null = null;

export function registerGraphResolver(r: GraphResolver) {
  resolver = r;
}

const EMPTY: GraphExpansion = {
  concepts: [],
  prerequisites: [],
  parents: [],
  children: [],
  aliases: [],
};

export async function expandWithGraph(
  query: string,
  hints?: { exam?: string; subject?: string; chapter?: string },
): Promise<GraphExpansion> {
  if (!resolver) return EMPTY;
  try {
    return await resolver(query, hints);
  } catch {
    return EMPTY;
  }
}

export function graphExpansionToTerms(exp: GraphExpansion): string[] {
  return [
    ...exp.concepts,
    ...exp.prerequisites,
    ...exp.parents,
    ...exp.children,
    ...exp.aliases,
  ].filter(Boolean);
}
