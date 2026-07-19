import { Search, Maximize2, Minimize2, X, Focus } from "lucide-react";
import type { NodeState } from "./types";
import { STATE_COLOR } from "./node-visuals";

const FILTERS: Array<{ id: NodeState | "all"; label: string }> = [
  { id: "all", label: "All" },
  { id: "mastered", label: "Mastered" },
  { id: "learning", label: "Learning" },
  { id: "weak", label: "Weak" },
  { id: "not_started", label: "Not started" },
];

export function GraphToolbar({
  search,
  onSearch,
  filter,
  onFilter,
  onExpandAll,
  onCollapseAll,
  focused,
  onExitFocus,
}: {
  search: string;
  onSearch: (v: string) => void;
  filter: NodeState | "all";
  onFilter: (v: NodeState | "all") => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  focused: boolean;
  onExitFocus: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative flex-1 min-w-[220px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search nodes…"
          className="w-full h-9 rounded-full border border-border/70 bg-background pl-9 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        {search && (
          <button
            aria-label="Clear"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-muted"
            onClick={() => onSearch("")}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div className="flex items-center gap-1">
        {FILTERS.map((f) => {
          const active = f.id === filter;
          const dot = f.id === "all" ? null : STATE_COLOR[f.id].dot;
          return (
            <button
              key={f.id}
              onClick={() => onFilter(f.id)}
              className={`h-8 px-3 rounded-full text-xs inline-flex items-center gap-1.5 transition-colors ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted"
              }`}
            >
              {dot && <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />}
              {f.label}
            </button>
          );
        })}
      </div>
      <div className="ml-auto flex items-center gap-1">
        {focused && (
          <button
            onClick={onExitFocus}
            className="h-8 px-3 rounded-full text-xs bg-muted/60 hover:bg-muted inline-flex items-center gap-1.5"
          >
            <Focus className="h-3.5 w-3.5" /> Exit focus
          </button>
        )}
        <button
          onClick={onExpandAll}
          className="h-8 w-8 rounded-full hover:bg-muted inline-flex items-center justify-center"
          aria-label="Expand all"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
        <button
          onClick={onCollapseAll}
          className="h-8 w-8 rounded-full hover:bg-muted inline-flex items-center justify-center"
          aria-label="Collapse all"
        >
          <Minimize2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
