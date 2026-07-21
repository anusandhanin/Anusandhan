import { Link } from "@tanstack/react-router";
import { AlertTriangle, Sparkles } from "lucide-react";
import type { NotebookIndex } from "./derive";
import { detectGaps } from "./derive";

export function KnowledgeGaps({ idx }: { idx: NotebookIndex }) {
  const gaps = detectGaps(idx);
  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-amber-100 bg-gradient-to-br from-amber-50/60 via-white to-white p-6">
        <div className="text-xs uppercase tracking-[0.14em] text-canvas-ink/50">Knowledge gaps</div>
        <h2 className="mt-1 text-2xl font-semibold text-canvas-ink">Concepts you may have missed</h2>
        <p className="mt-2 max-w-2xl text-sm text-canvas-ink/70">
          The notebook cross-references chapters you've covered and highlights the neighbouring concepts that usually
          go together but aren't in your notes yet.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {gaps.map((g) => (
          <div key={g.id} className="rounded-2xl border border-canvas-line bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex items-center justify-center size-9 rounded-xl bg-amber-50 text-amber-700">
                <AlertTriangle className="size-4" />
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-[11px] uppercase tracking-wide text-canvas-ink/50">{g.subject} · {g.chapter}</div>
                <div className="text-base font-semibold text-canvas-ink">Missing: {g.missing}</div>
                <p className="mt-1 text-sm text-canvas-ink/70">{g.reason}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    to="/notes/workspace"
                    search={{ action: "topic", subject: g.subject, topic: g.missing } as never}
                    className="inline-flex items-center gap-1.5 rounded-full bg-canvas-ink text-white px-3 py-1.5 text-xs font-medium hover:bg-canvas-ink/90"
                  >
                    <Sparkles className="size-3.5" /> Generate missing note
                  </Link>
                  {g.seedNoteId && (
                    <Link
                      to="/notes/$noteId"
                      params={{ noteId: g.seedNoteId }}
                      className="inline-flex items-center rounded-full border border-canvas-line px-3 py-1.5 text-xs text-canvas-ink hover:border-emerald-200"
                    >
                      Open seed note
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
        {gaps.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-canvas-line bg-white p-8 text-center text-sm text-canvas-ink/60">
            No gaps detected right now — nice coverage.
          </div>
        )}
      </div>
    </div>
  );
}
