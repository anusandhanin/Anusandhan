/**
 * Mind Maps V4 — Dedicated command palette.
 *
 * ⌘/Ctrl+K. Searches nodes, relationships, formulas, PYQs, and
 * misconceptions. Emits a `PaletteHit` back to the route which handles
 * navigation and pulse animation.
 */

import { useEffect, useMemo, useState } from "react";
import { GitBranchPlus, HelpCircle, History, Sigma, Sparkles, Type } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

export type PaletteCategory = "node" | "edge" | "formula" | "pyq" | "misconception";

export interface PaletteItem {
  id: string;
  category: PaletteCategory;
  title: string;
  subtitle?: string;
  keywords?: string[];
  nodeId?: string;
}

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: PaletteItem[];
  onSelect: (item: PaletteItem) => void;
}

const CAT_META: Record<PaletteCategory, { label: string; icon: React.FC<{ className?: string }> }> = {
  node: { label: "Nodes", icon: Type },
  edge: { label: "Relationships", icon: GitBranchPlus },
  formula: { label: "Formulas", icon: Sigma },
  pyq: { label: "PYQs", icon: History },
  misconception: { label: "Misconceptions", icon: HelpCircle },
};

export function CommandPalette({ open, onOpenChange, items, onSelect }: CommandPaletteProps) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<PaletteCategory, PaletteItem[]>();
    items.forEach((item) => {
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.subtitle?.toLowerCase().includes(q) &&
        !item.keywords?.some((k) => k.toLowerCase().includes(q))
      )
        return;
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    });
    return Array.from(map.entries());
  }, [items, query]);

  const empty = grouped.length === 0;

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder="Search nodes, relationships, formulas, PYQs…"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        {empty && (
          <CommandEmpty>
            <div className="flex flex-col items-center gap-2 py-6 text-sm text-muted-foreground">
              <Sparkles className="size-4" />
              Nothing matches yet — try a topic name or keyword.
            </div>
          </CommandEmpty>
        )}
        {grouped.map(([cat, list]) => {
          const meta = CAT_META[cat];
          const Icon = meta.icon;
          return (
            <CommandGroup key={cat} heading={meta.label}>
              {list.map((item) => (
                <CommandItem
                  key={`${cat}:${item.id}`}
                  value={`${item.title} ${item.subtitle ?? ""} ${item.keywords?.join(" ") ?? ""}`}
                  onSelect={() => {
                    onSelect(item);
                    onOpenChange(false);
                  }}
                  className="gap-2"
                >
                  <Icon className="size-3.5 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm text-foreground">{item.title}</div>
                    {item.subtitle && (
                      <div className="truncate text-xs text-muted-foreground">{item.subtitle}</div>
                    )}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          );
        })}
      </CommandList>
    </CommandDialog>
  );
}
