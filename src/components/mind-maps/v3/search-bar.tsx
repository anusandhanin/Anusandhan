/**
 * Mind Maps V3 — global search palette.
 *
 * cmd/ctrl-K style command palette over the map's nodes. Emits both the
 * target node id and the ancestor chain so the parent can expand
 * collapsed parents, pulse the destination, and keep breadcrumbs visible.
 */
import * as React from "react";
import {
  CommandDialog, CommandInput, CommandList, CommandItem, CommandEmpty, CommandGroup,
} from "@/components/ui/command";
import { searchNodes, type SearchHit } from "@/lib/mind-maps/v3/search";
import type { GraphNode } from "@/lib/mind-maps/v3/graph";
import { Search } from "lucide-react";

export interface MapSearchBarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  root: GraphNode;
  onJump: (hit: SearchHit) => void;
}

export function MapSearchBar({ open, onOpenChange, root, onJump }: MapSearchBarProps) {
  const [q, setQ] = React.useState("");

  const hits = React.useMemo(() => searchNodes(root, q, 30), [root, q]);

  React.useEffect(() => {
    if (!open) setQ("");
  }, [open]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <div className="flex items-center border-b px-3">
        <Search className="h-4 w-4 mr-2 text-muted-foreground" aria-hidden />
        <CommandInput
          value={q}
          onValueChange={setQ}
          placeholder="Search nodes…"
          className="flex-1"
        />
      </div>
      <CommandList>
        <CommandEmpty>{q.trim() ? "No matches." : "Start typing to search."}</CommandEmpty>
        {hits.length > 0 && (
          <CommandGroup heading={`${hits.length} match${hits.length === 1 ? "" : "es"}`}>
            {hits.map((h) => (
              <CommandItem
                key={h.id}
                value={`${h.title} ${h.breadcrumb.join(" ")}`}
                onSelect={() => { onJump(h); onOpenChange(false); }}
                className="flex flex-col items-start gap-0.5"
              >
                <HighlightedTitle title={h.title} start={h.matchStart} end={h.matchEnd} />
                {h.breadcrumb.length > 0 && (
                  <span className="text-[11px] text-muted-foreground truncate">
                    {h.breadcrumb.join(" › ")}
                  </span>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}

function HighlightedTitle({ title, start, end }: { title: string; start: number; end: number }) {
  if (start < 0 || end <= start) return <span className="text-sm">{title}</span>;
  return (
    <span className="text-sm">
      {title.slice(0, start)}
      <mark className="bg-amber-100 text-amber-900 rounded px-0.5">{title.slice(start, end)}</mark>
      {title.slice(end)}
    </span>
  );
}
