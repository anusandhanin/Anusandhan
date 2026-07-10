import { useEffect, useMemo, useState } from "react";
import { Command } from "cmdk";
import {
  Sparkles, BookOpen, ListChecks, FileText, Wand2, Bookmark, Hash, X,
} from "lucide-react";

export type PaletteHeading = { id: string; text: string; level: number };

export type PaletteAction = {
  id: string;
  label: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
};

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  headings: PaletteHeading[];
  onJumpHeading: (id: string) => void;
  onAskRaman: () => void;
  onQuiz: () => void;
  onFlashcards: () => void;
  onMindMap: () => void;
  onSummarize: () => void;
  onBookmark: () => void;
};

/**
 * Phase C — Reader Command Palette (Ctrl/Cmd+K).
 * Renders headings, quick AI commands, and bookmark actions in one searchable list.
 * Pure client component; no data fetches on open.
 */
export function ReaderCommandPalette({
  open, onOpenChange, headings,
  onJumpHeading, onAskRaman, onQuiz, onFlashcards, onMindMap, onSummarize, onBookmark,
}: Props) {
  const [q, setQ] = useState("");

  useEffect(() => { if (!open) setQ(""); }, [open]);

  const actions: PaletteAction[] = useMemo(() => [
    { id: "ask",      label: "Ask Raman about this page",  hint: "R",     icon: Sparkles,   run: onAskRaman },
    { id: "quiz",     label: "Generate a quiz",             hint: "Q",     icon: ListChecks, run: onQuiz },
    { id: "cards",    label: "Generate flashcards",         hint: "F",     icon: BookOpen,   run: onFlashcards },
    { id: "mindmap",  label: "Generate a mind map",         hint: "M",     icon: Wand2,      run: onMindMap },
    { id: "summary",  label: "Summarize this note",         hint: "",      icon: FileText,   run: onSummarize },
    { id: "bookmark", label: "Bookmark this note",          hint: "",      icon: Bookmark,   run: onBookmark },
  ], [onAskRaman, onQuiz, onFlashcards, onMindMap, onSummarize, onBookmark]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reader command palette"
      className="fixed inset-0 z-[70] flex items-start justify-center pt-[12vh] px-4 bg-background/70 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onOpenChange(false); }}
    >
      <div className="w-full max-w-xl rounded-2xl border border-border bg-popover shadow-2xl overflow-hidden reader-glass">
        <Command loop label="Reader command palette" shouldFilter>
          <div className="flex items-center gap-2 border-b border-border/60 px-3">
            <Hash className="size-4 text-muted-foreground" />
            <Command.Input
              autoFocus
              value={q}
              onValueChange={setQ}
              placeholder="Search headings, run an AI action…"
              className="flex-1 h-11 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
            />
            <button
              onClick={() => onOpenChange(false)}
              aria-label="Close palette"
              className="text-muted-foreground hover:text-foreground p-1"
            >
              <X className="size-4" />
            </button>
          </div>
          <Command.List className="max-h-[52vh] overflow-y-auto p-2">
            <Command.Empty className="px-3 py-6 text-sm text-muted-foreground">
              No matches.
            </Command.Empty>

            <Command.Group heading="AI Actions" className="text-[10px] uppercase tracking-wide text-muted-foreground">
              {actions.map((a) => (
                <Command.Item
                  key={a.id}
                  value={a.label}
                  onSelect={() => { onOpenChange(false); a.run(); }}
                  className="flex items-center gap-2 px-2 py-2 rounded-md text-sm cursor-pointer data-[selected=true]:bg-muted"
                >
                  <a.icon className="size-4 text-brand" />
                  <span className="flex-1">{a.label}</span>
                  {a.hint && (
                    <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground border border-border/60">
                      {a.hint}
                    </kbd>
                  )}
                </Command.Item>
              ))}
            </Command.Group>

            {headings.length > 0 && (
              <Command.Group heading="Jump to heading" className="text-[10px] uppercase tracking-wide text-muted-foreground mt-2">
                {headings.map((h) => (
                  <Command.Item
                    key={h.id}
                    value={`heading ${h.text}`}
                    onSelect={() => { onOpenChange(false); onJumpHeading(h.id); }}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-md text-sm cursor-pointer data-[selected=true]:bg-muted"
                    style={{ paddingLeft: `${0.5 + (h.level - 1) * 0.75}rem` }}
                  >
                    <Hash className="size-3.5 text-muted-foreground" />
                    <span className="truncate">{h.text}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
