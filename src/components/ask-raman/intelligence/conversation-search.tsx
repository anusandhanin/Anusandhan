import { memo, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { DoubtMessage } from "@/lib/doubt-solver";
import type { Artifact } from "@/lib/ask-raman/artifacts";

export type ConversationSearchProps = {
  messages: DoubtMessage[];
  artifacts: Artifact[];
  concepts: string[];
  onJump: (target: { kind: "message" | "artifact" | "concept"; id: string; label: string }) => void;
};

type Result = { kind: "message" | "artifact" | "concept"; id: string; label: string; snippet?: string };

function ConversationSearchImpl({ messages, artifacts, concepts, onJump }: ConversationSearchProps) {
  const [q, setQ] = useState("");
  const results = useMemo<Result[]>(() => {
    const query = q.trim().toLowerCase();
    if (!query) return [];
    const out: Result[] = [];
    for (const m of messages) {
      const t = m.text.toLowerCase();
      const idx = t.indexOf(query);
      if (idx >= 0) {
        out.push({
          kind: "message", id: m.id,
          label: (m.role === "user" ? "You" : "Raman") + ": " + m.text.slice(Math.max(0, idx - 20), idx + 80),
        });
      }
      if (out.length > 30) break;
    }
    for (const a of artifacts) {
      if (a.title.toLowerCase().includes(query) || a.content.toLowerCase().includes(query)) {
        out.push({ kind: "artifact", id: a.id, label: `${a.kind}: ${a.title}` });
      }
    }
    for (const c of concepts) {
      if (c.toLowerCase().includes(query)) out.push({ kind: "concept", id: c, label: c });
    }
    return out.slice(0, 20);
  }, [q, messages, artifacts, concepts]);

  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-2" aria-label="Search this conversation">
      <label className="relative block">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search this conversation…"
          aria-label="Search within conversation"
          className="w-full pl-8 pr-8 py-1.5 rounded-lg bg-muted text-[12.5px] outline-none focus:ring-2 focus:ring-brand"
        />
        {q && (
          <button onClick={() => setQ("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
            <X className="size-3.5" />
          </button>
        )}
      </label>
      {q && (
        <ul className="mt-2 max-h-64 overflow-y-auto space-y-0.5" role="listbox">
          {results.length === 0 ? (
            <li className="text-[12px] text-muted-foreground px-2 py-1.5">No matches.</li>
          ) : results.map((r) => (
            <li key={`${r.kind}-${r.id}`}>
              <button
                onClick={() => onJump(r)}
                className="w-full text-left text-[12px] px-2 py-1.5 rounded-lg hover:bg-muted transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              >
                <span className="text-[10px] uppercase tracking-widest text-muted-foreground mr-1.5">{r.kind}</span>
                <span className="text-foreground/85">{r.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
export const ConversationSearch = memo(ConversationSearchImpl);
