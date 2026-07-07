// Slice 5 — Raman Knowledge Retrieval hook.
// Semantic search over the published Academic Knowledge Base.
// Powers "Ask Raman", concept explanations, and evidence citations.

import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  retrieveKnowledge,
  type KnowledgeMatch,
} from "@/lib/knowledge-retrieval.functions";

export type { KnowledgeMatch };

export type RetrieveOptions = {
  matchCount?: number;
  exam?: string | null;
  subject?: string | null;
  kinds?: string[] | null;
};

/**
 * One-shot retrieval — call `.mutate({ query, ... })` in chat handlers,
 * grading flows, or concept-detail panels.
 */
export function useKnowledgeRetrieval() {
  const call = useServerFn(retrieveKnowledge);
  return useMutation({
    mutationFn: async (input: { query: string } & RetrieveOptions) => {
      return call({ data: input });
    },
  });
}

/**
 * Cached retrieval keyed by (query, filters). Use in read-only surfaces
 * like a concept page that always shows the same top-N passages.
 */
export function useKnowledgeSearch(
  query: string | null | undefined,
  opts: RetrieveOptions = {},
) {
  const call = useServerFn(retrieveKnowledge);
  const trimmed = (query ?? "").trim();
  return useQuery<KnowledgeMatch[]>({
    queryKey: [
      "knowledge-search",
      trimmed,
      opts.matchCount ?? 8,
      opts.exam ?? null,
      opts.subject ?? null,
      (opts.kinds ?? []).join(","),
    ],
    enabled: trimmed.length > 2,
    staleTime: 5 * 60 * 1000,
    queryFn: async () =>
      call({
        data: {
          query: trimmed,
          matchCount: opts.matchCount,
          exam: opts.exam,
          subject: opts.subject,
          kinds: opts.kinds,
        },
      }),
  });
}
