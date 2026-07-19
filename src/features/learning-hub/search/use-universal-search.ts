import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { searchLearningAssets } from "@/lib/learning-assets.functions";
import type { SearchFilter, SearchResult, GroupedResults } from "./types";

function useDebounced<T>(value: T, delay = 200): T {
  const [d, setD] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setD(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return d;
}

const FILTER_TO_TYPES: Partial<Record<SearchFilter, string[]>> = {
  note: ["note", "summary", "formula_sheet", "cheat_sheet"],
  flashcards: ["flashcards"],
  quiz: ["quiz"],
  mindmap: ["mindmap"],
  infographic: ["infographic", "diagram"],
  mock: ["mock"],
  bookmark: ["bookmark"],
  upload: ["upload"],
  raman_session: ["raman_session", "raman_explanation"],
  concept: ["concept"],
};

export interface UseUniversalSearchResult {
  query: string;
  setQuery: (v: string) => void;
  filter: SearchFilter;
  setFilter: (f: SearchFilter) => void;
  results: SearchResult[];
  grouped: GroupedResults;
  isLoading: boolean;
  isEmpty: boolean;
  hasQuery: boolean;
}

export function useUniversalSearch(): UseUniversalSearchResult {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SearchFilter>("all");
  const debounced = useDebounced(query, 220);
  const search = useServerFn(searchLearningAssets);

  const types = FILTER_TO_TYPES[filter];

  const { data, isFetching } = useQuery({
    queryKey: ["learning-hub-search", debounced, filter],
    queryFn: () =>
      search({
        data: { q: debounced, types, limit: 40 },
      }),
    staleTime: 15_000,
    placeholderData: (prev) => prev,
  });

  const results = useMemo<SearchResult[]>(() => {
    const items = (data?.items ?? []) as SearchResult[];
    if (filter === "recent") {
      return [...items].sort(
        (a, b) => +new Date(b.updated_at) - +new Date(a.updated_at),
      );
    }
    return items;
  }, [data, filter]);

  const grouped = useMemo<GroupedResults>(() => {
    const map = new Map<string, SearchResult[]>();
    for (const r of results) {
      const key = r.subject?.trim() || "General";
      const arr = map.get(key) ?? [];
      arr.push(r);
      map.set(key, arr);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .map(([subject, items]) => ({ subject, items }));
  }, [results]);

  return {
    query,
    setQuery,
    filter,
    setFilter,
    results,
    grouped,
    isLoading: isFetching,
    isEmpty: !isFetching && results.length === 0,
    hasQuery: debounced.trim().length > 0,
  };
}
