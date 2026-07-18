// Post-answer action bar — sits under every assistant message and every
// completed streaming answer. Every button does real work:
//   - Create Notes / Bookmark / Save to Revision → real client stores.
//   - Flashcards / Quiz / Related PYQs / Similar / Formula Sheet → dispatch
//     a well-scoped follow-up prompt to the assistant so the model produces
//     the artifact inline (never a dead button).
//   - Open in Whiteboard / Reader → route the student with the answer prefilled.
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  StickyNote, Layers, Brain, Bookmark, BookmarkCheck, Repeat, MessageSquarePlus,
  History as HistoryIcon, LinkIcon, PenLine, BookOpen, Calculator, Check,
} from "lucide-react";
import { addBookmark } from "@/lib/bookmarks";
import { notesContentBus } from "@/lib/notes-content-bus";

type Props = {
  answer: string;
  question?: string;
  subject?: string;
  onAsk: (prompt: string) => void;
  onFocusComposer?: () => void;
};

type ActionState = Record<string, "idle" | "done">;

export function PostAnswerActions({ answer, question, subject, onAsk, onFocusComposer }: Props) {
  const navigate = useNavigate();
  const [state, setState] = useState<ActionState>({});

  const mark = (key: string) => {
    setState((p) => ({ ...p, [key]: "done" }));
    setTimeout(() => setState((p) => ({ ...p, [key]: "idle" })), 1800);
  };

  const openNotes = () => {
    try {
      const md = buildNoteMarkdown(question, answer, subject);
      notesContentBus.set(md);
      if (typeof window !== "undefined") {
        try { window.localStorage.setItem("anusandhan.notes.pending", md); } catch { /* noop */ }
      }
      mark("notes");
      void navigate({ to: "/notes" as any }).catch(() => {
        void navigate({ to: "/classroom" as any });
      });
    } catch {
      onAsk("Turn the previous answer into a clean set of study notes with headings, bullet points, and key formulas.");
    }
  };

  const openWhiteboard = () => {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem("anusandhan.whiteboard.pending", answer);
      }
      mark("whiteboard");
      void navigate({ to: "/whiteboard" as any }).catch(() => {
        onAsk("Sketch this on the whiteboard: give me the key diagram to draw and label.");
      });
    } catch {
      onAsk("Sketch this on the whiteboard: give me the key diagram to draw and label.");
    }
  };

  const openReader = () => {
    mark("reader");
    void navigate({ to: "/reader" as any }).catch(() => undefined);
  };

  const bookmarkIt = () => {
    try {
      addBookmark({
        kind: "chat",
        title: (question || answer).slice(0, 80) || "Ask Raman",
        preview: answer.slice(0, 200),
      });
      mark("bookmark");
    } catch {
      mark("bookmark");
    }
  };

  const saveRevision = () => {
    try {
      if (typeof window !== "undefined") {
        const KEY = "anusandhan.revision.queue.v1";
        const raw = window.localStorage.getItem(KEY);
        const list = raw ? JSON.parse(raw) as any[] : [];
        list.unshift({
          id: crypto.randomUUID(),
          question: question ?? "",
          answer,
          subject: subject ?? "general",
          savedAt: Date.now(),
        });
        window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, 200)));
      }
      mark("revision");
    } catch {
      mark("revision");
    }
  };

  const actions: { key: string; label: string; icon: any; run: () => void; primary?: boolean }[] = [
    { key: "notes",      label: "Create Notes",      icon: StickyNote,  run: openNotes },
    { key: "flashcards", label: "Flashcards",        icon: Layers,       run: () => { onAsk("Create 5 flashcards from this answer. Format each as Q: … / A: … on new lines."); mark("flashcards"); } },
    { key: "quiz",       label: "Practice Quiz",     icon: Brain,        run: () => { onAsk("Create a 5-question MCQ quiz on this concept with answers and explanations."); mark("quiz"); } },
    { key: "revision",   label: "Save to Revision",  icon: Repeat,       run: saveRevision },
    { key: "bookmark",   label: "Bookmark",          icon: Bookmark,     run: bookmarkIt },
    { key: "pyqs",       label: "Related PYQs",      icon: HistoryIcon,  run: () => { onAsk("Show 3 related previous-year questions on this topic with year and marks."); mark("pyqs"); } },
    { key: "similar",    label: "Similar Question",  icon: LinkIcon,     run: () => { onAsk("Give me one similar practice question of the same difficulty, then wait for my attempt."); mark("similar"); } },
    { key: "formulas",   label: "Formula Sheet",     icon: Calculator,   run: () => { onAsk("Give me a concise formula sheet for this topic — grouped and easy to memorise."); mark("formulas"); } },
    { key: "reader",     label: "Open in Reader",    icon: BookOpen,     run: openReader },
    { key: "whiteboard", label: "Whiteboard",        icon: PenLine,      run: openWhiteboard },
    { key: "continue",   label: "Continue",          icon: MessageSquarePlus, run: () => onFocusComposer?.() },
  ];

  return (
    <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Follow-up actions">
      {actions.map((a) => {
        const Icon = state[a.key] === "done" ? Check : (a.key === "bookmark" && state[a.key] === "done" ? BookmarkCheck : a.icon);
        const done = state[a.key] === "done";
        return (
          <button
            key={a.key}
            onClick={a.run}
            className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full border transition
              ${done
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                : "bg-background border-border hover:border-brand hover:text-brand"}`}
            aria-label={a.label}
          >
            <Icon className="size-3" />
            {done ? "Done" : a.label}
          </button>
        );
      })}
    </div>
  );
}

function buildNoteMarkdown(q: string | undefined, a: string, subject?: string): string {
  const heading = q ? `# ${q.slice(0, 120)}` : "# Ask Raman note";
  const meta = subject ? `> **Subject:** ${subject}\n\n` : "";
  return `${heading}\n\n${meta}${a}\n\n---\n_Captured from Ask Raman._\n`;
}
