import { useUniversalSearch } from "./use-universal-search";
import { LearningSearchBar } from "./search-bar";
import { LearningFilterChips } from "./filter-chips";
import { ResultCard } from "./result-card";
import { SearchEmptyState } from "./empty-state";

export function UniversalLearningSearch() {
  const s = useUniversalSearch();

  return (
    <section aria-label="Universal learning search" className="space-y-4">
      <LearningSearchBar value={s.query} onChange={s.setQuery} loading={s.isLoading} />
      <LearningFilterChips value={s.filter} onChange={s.setFilter} />

      {s.isEmpty ? (
        <SearchEmptyState query={s.query} />
      ) : (
        <div className="space-y-6">
          {s.grouped.map((g) => (
            <div key={g.subject} className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold tracking-tight text-foreground">
                  {g.subject}
                </h3>
                <span className="text-xs text-muted-foreground">
                  {g.items.length} {g.items.length === 1 ? "item" : "items"}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {g.items.map((item) => (
                  <ResultCard key={`${item.asset_type}:${item.id}`} item={item} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export { useUniversalSearch } from "./use-universal-search";
