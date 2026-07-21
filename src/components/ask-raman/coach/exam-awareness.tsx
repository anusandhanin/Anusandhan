// Ask Raman — Exam Awareness tags below an answer.

import { ScrollText } from "lucide-react";
import type { ExamAwarenessTag } from "@/lib/ask-raman/coach";

const TAG_LABEL: Record<ExamAwarenessTag, string> = {
  "frequent": "Frequently tested",
  "high-weight": "High-weight topic",
  "recent-pyq": "Recent PYQ trend",
  "priority": "Revision priority",
};

export function ExamAwareness({ tags, note, exam }: { tags: ExamAwarenessTag[]; note: string; exam?: string }) {
  if (!tags.length) return null;
  return (
    <div className="mt-3 rounded-2xl border border-border/60 bg-card/60 px-3 py-2.5">
      <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground inline-flex items-center gap-1.5">
        <ScrollText className="size-3.5" /> Exam awareness {exam && <span className="text-muted-foreground/70 normal-case tracking-normal font-normal">· {exam}</span>}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {tags.map((t) => (
          <span key={t} className="text-[11px] px-2 py-0.5 rounded-full bg-brand-soft text-brand font-medium">{TAG_LABEL[t]}</span>
        ))}
      </div>
      <p className="text-[12px] text-muted-foreground mt-1">{note}</p>
    </div>
  );
}
