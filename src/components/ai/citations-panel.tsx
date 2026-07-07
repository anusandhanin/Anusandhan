// Slice 7 — Sources panel for Raman chat.
// Renders the citations returned by /api/ai/chat next to an assistant reply.

import type { ChatCitation } from "@/lib/ai-client";
import { BookOpen } from "lucide-react";

type Props = {
  citations: ChatCitation[];
  className?: string;
};

function pageLabel(c: ChatCitation): string {
  if (!c.page_start) return "";
  if (c.page_end && c.page_end !== c.page_start) return `p.${c.page_start}–${c.page_end}`;
  return `p.${c.page_start}`;
}

export function CitationsPanel({ citations, className }: Props) {
  if (!citations || citations.length === 0) return null;
  return (
    <div
      className={`mt-3 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs ${className ?? ""}`}
      aria-label="Sources"
    >
      <div className="mb-1.5 flex items-center gap-1.5 font-medium text-muted-foreground">
        <BookOpen className="h-3.5 w-3.5" />
        <span>Sources ({citations.length})</span>
      </div>
      <ol className="space-y-1">
        {citations.map((c, i) => {
          const label = c.title || c.document_title || c.kind;
          const doc = c.document_title && c.title ? c.document_title : null;
          const page = pageLabel(c);
          return (
            <li key={c.id} className="flex gap-2 leading-snug">
              <span className="shrink-0 tabular-nums text-muted-foreground">[{i + 1}]</span>
              <span className="min-w-0 flex-1">
                <span className="font-medium text-foreground">{label}</span>
                {doc ? <span className="text-muted-foreground"> — {doc}</span> : null}
                {page ? <span className="ml-1 text-muted-foreground">({page})</span> : null}
                <span className="ml-1 text-muted-foreground/70">
                  · {Math.round(c.similarity * 100)}%
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
