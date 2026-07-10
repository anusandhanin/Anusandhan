import { useEffect } from "react";

export type ReaderShortcutHandlers = {
  onAskRaman?: () => void;
  onQuiz?: () => void;
  onFlashcards?: () => void;
  onHighlight?: () => void;
  onMindMap?: () => void;
  onCommandPalette?: () => void;
  onEscape?: () => void;
};

/**
 * Phase C — Keyboard shortcuts for the immersive reader.
 * Ignores keystrokes when a text input, textarea, or contentEditable is focused,
 * so typing in notes and prompts never triggers actions.
 */
export function useReaderShortcuts(handlers: ReaderShortcutHandlers) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const editable =
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      // Ctrl/Cmd+K — command palette (works even in inputs)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        handlers.onCommandPalette?.();
        return;
      }

      if (e.key === "Escape") {
        handlers.onEscape?.();
        return;
      }

      if (editable || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;

      switch (e.key.toLowerCase()) {
        case "r": handlers.onAskRaman?.(); break;
        case "q": handlers.onQuiz?.(); break;
        case "f": handlers.onFlashcards?.(); break;
        case "h": handlers.onHighlight?.(); break;
        case "m": handlers.onMindMap?.(); break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handlers]);
}
