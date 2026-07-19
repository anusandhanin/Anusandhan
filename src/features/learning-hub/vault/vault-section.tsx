import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { ResultCard } from "../search/result-card";
import type { UnifiedAsset } from "@/lib/learning-assets.functions";
import { SearchEmptyState } from "../search/empty-state";

interface Props {
  title: string;
  hint?: string;
  items: UnifiedAsset[];
  emptyLabel?: string;
  seeAllTo?: string;
}

export function VaultSection({ title, hint, items, emptyLabel, seeAllTo }: Props) {
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
          {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
        </div>
        {seeAllTo && items.length > 0 && (
          <Link
            to={seeAllTo}
            className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
          >
            See all <ArrowRight className="h-3 w-3" />
          </Link>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/60 bg-card/40 p-8 text-center text-sm text-muted-foreground">
          {emptyLabel ?? "Nothing here yet."}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ResultCard key={`${item.asset_type}:${item.id}`} item={item} />
          ))}
        </div>
      )}
    </section>
  );
}

export { SearchEmptyState };
