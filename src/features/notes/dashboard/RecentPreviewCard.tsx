import { Link } from "@tanstack/react-router";
import { ArrowRight, FileText } from "lucide-react";
import type { StudyNote } from "./types";

export function RecentPreviewCard({ notes }: { notes: StudyNote[] }) {
  const items = notes.slice(0, 3);
  return (
    <section aria-labelledby="notes-recent-preview" className="mt-10">
      <div className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-canvas-line/60">
          <div>
            <h2 id="notes-recent-preview" className="font-heading text-lg font-semibold text-canvas-ink">Recent Notes</h2>
            <p className="text-[13px] text-canvas-ink/55">Latest 3</p>
          </div>
          <Link
            to="/notes/workspace"
            className="text-sm font-medium text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
          >
            See All <ArrowRight className="size-3.5" />
          </Link>
        </div>
        {items.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-canvas-ink/55">
            No notes yet — start with a topic or upload a file above.
          </div>
        ) : (
          <ul className="divide-y divide-canvas-line/50">
            {items.map((n) => (
              <li key={n.id}>
                <Link
                  to="/notes/workspace"
                  search={{ id: n.id } as never}
                  className="flex items-center gap-4 px-6 py-4 hover:bg-emerald-50/40 transition-colors"
                >
                  <div className="inline-flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 shrink-0">
                    <FileText className="size-4" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-canvas-ink truncate">{n.title}</div>
                    <div className="text-[13px] text-canvas-ink/55 truncate">{n.subject || "General"} · {(n.content || "").slice(0, 100)}</div>
                  </div>
                  <ArrowRight className="size-4 text-canvas-ink/30 shrink-0" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
