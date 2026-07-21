import { memo } from "react";
import { Sparkle } from "lucide-react";
import type { ConversationMemory } from "@/lib/ask-raman/conversation-memory";
import type { Artifact } from "@/lib/ask-raman/artifacts";

export type ConversationSummaryProps = {
  memory: ConversationMemory;
  artifacts: Artifact[];
  attachments: number;
};

function count(arts: Artifact[], kind: Artifact["kind"]) {
  return arts.filter((a) => a.kind === kind).length;
}

function ConversationSummaryImpl({ memory, artifacts, attachments }: ConversationSummaryProps) {
  const notes = count(artifacts, "notes");
  const flashcards = count(artifacts, "flashcards");
  const mindmaps = count(artifacts, "mindmap");
  const quizzes = count(artifacts, "quiz");
  const items = [
    notes && { label: `${notes} Note${notes === 1 ? "" : "s"}`, icon: "📝" },
    mindmaps && { label: `${mindmaps} Mind Map${mindmaps === 1 ? "" : "s"}`, icon: "🗺️" },
    flashcards && { label: `${flashcards} Flashcard${flashcards === 1 ? "" : "s"}`, icon: "🃏" },
    quizzes && { label: `${quizzes} Quiz${quizzes === 1 ? "" : "zes"}`, icon: "❓" },
    attachments && { label: `${attachments} File${attachments === 1 ? "" : "s"}`, icon: "📎" },
    memory.concepts.length && { label: `${memory.concepts.length} Key Concept${memory.concepts.length === 1 ? "" : "s"}`, icon: "🧠" },
  ].filter(Boolean) as { label: string; icon: string }[];

  if (!items.length && !memory.subject) return null;

  return (
    <div className="mb-5 rounded-2xl border border-border/60 bg-card/60 px-4 py-3" aria-label="Conversation memory">
      <div className="flex items-center gap-2 mb-1.5">
        <Sparkle className="size-3.5 text-brand" />
        <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">This conversation contains</div>
      </div>
      {(memory.subject || memory.chapter) && (
        <div className="text-[13px] text-foreground/85 mb-2">
          {memory.subject}{memory.chapter ? ` · ${memory.chapter}` : ""}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {items.map((i) => (
          <span key={i.label} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-muted text-[12px] text-foreground/80">
            <span aria-hidden>{i.icon}</span>{i.label}
          </span>
        ))}
      </div>
    </div>
  );
}
export const ConversationSummary = memo(ConversationSummaryImpl);
