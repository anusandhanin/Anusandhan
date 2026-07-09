// Bookmarks — placeholder shell for saved chapters, PYQs, and notifications.

import { Bookmark } from "lucide-react";
import type { ExamInfo } from "@/lib/exam-catalog";

export function BookmarksPanel({ exam }: { exam: ExamInfo }) {
  return (
    <section aria-labelledby="bookmarks-heading" className="rounded-3xl border border-border/70 bg-card p-5">
      <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
        <Bookmark className="size-3.5 text-primary" /> Bookmarks
      </div>
      <h3 id="bookmarks-heading" className="mt-1 font-heading text-xl font-bold">Your saved items · {exam.name}</h3>
      <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/30 p-8 text-center">
        <p className="text-sm text-muted-foreground">
          You haven't bookmarked anything yet. Save PYQs, syllabus topics, and notifications
          to build a personal shortlist for this exam.
        </p>
      </div>
    </section>
  );
}
