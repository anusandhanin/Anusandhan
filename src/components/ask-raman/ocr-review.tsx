// OCR review dialog — shown after image/PDF analysis when confidence is
// low OR when the student wants to verify what Raman read before asking.
// Displays extracted text, subject/question-type badges, and an editable
// textarea so the student can correct any misread characters.
import { useEffect, useRef, useState } from "react";
import { X, Check, RotateCcw, Sparkles } from "lucide-react";
import type { AnalyzeMediaResult } from "@/lib/ask-raman-media.functions";
import { SUBJECT_LABEL } from "@/lib/ask-raman-tools";

type Props = {
  open: boolean;
  result: AnalyzeMediaResult | null;
  previewUrl: string | null;
  onClose: () => void;
  onConfirm: (text: string) => void;
};

export function OcrReview({ open, result, previewUrl, onClose, onConfirm }: Props) {
  const [text, setText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { if (result) setText(result.text); }, [result]);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => textareaRef.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); if (text.trim()) onConfirm(text); }
    };
    document.addEventListener("keydown", onKey);
    return () => { clearTimeout(t); document.removeEventListener("keydown", onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, text]);

  if (!open || !result) return null;
  const subj = SUBJECT_LABEL[result.subject] ?? SUBJECT_LABEL.general;
  const conf = Math.round(result.confidence * 100);
  const confTone = result.confidence >= 0.75
    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
    : result.confidence >= 0.5
    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
    : "bg-rose-500/15 text-rose-700 dark:text-rose-300";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Review extracted question"
      className="fixed inset-0 z-50 bg-black/70 grid place-items-center p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-3xl bg-card rounded-2xl border border-border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <header className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="size-4 text-brand shrink-0" />
            <h2 className="font-semibold text-sm truncate">Confirm what Raman read</h2>
          </div>
          <button onClick={onClose} className="size-8 grid place-items-center rounded-full hover:bg-muted" aria-label="Close review">
            <X className="size-4" />
          </button>
        </header>

        <div className="grid md:grid-cols-[minmax(0,220px)_1fr] gap-0 overflow-y-auto">
          {previewUrl && (
            <div className="hidden md:block bg-muted/50 p-3 border-r border-border">
              <img src={previewUrl} alt="Uploaded question" className="w-full rounded-lg object-contain max-h-[60vh] mx-auto" />
            </div>
          )}
          <div className="p-4 min-w-0">
            <div className="flex flex-wrap gap-1.5 mb-3">
              <span className="text-[10px] font-semibold px-2 py-1 rounded-full bg-muted">
                {subj.emoji} {subj.label}
              </span>
              <span className="text-[10px] font-semibold px-2 py-1 rounded-full bg-muted">
                {result.question_type}
              </span>
              <span className={`text-[10px] font-semibold px-2 py-1 rounded-full ${confTone}`}>
                {conf}% confidence
              </span>
              {result.low_confidence && (
                <span className="text-[10px] font-semibold px-2 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  Please double-check
                </span>
              )}
            </div>
            <label className="text-xs font-semibold text-muted-foreground mb-1 block" htmlFor="ocr-text">
              Extracted text — edit if anything's wrong
            </label>
            <textarea
              id="ocr-text"
              ref={textareaRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={10}
              className="w-full min-h-[180px] rounded-lg border border-border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-brand font-mono leading-relaxed"
              aria-label="Extracted question text"
            />
            {result.notes && (
              <p className="mt-2 text-[11px] text-muted-foreground">Note: {result.notes}</p>
            )}
          </div>
        </div>

        <footer className="flex items-center justify-between gap-2 p-3 border-t border-border bg-muted/30">
          <button
            onClick={() => setText(result.text)}
            className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg hover:bg-muted"
          >
            <RotateCcw className="size-3.5" /> Reset to original
          </button>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-[10px] text-muted-foreground">⌘/Ctrl+Enter</span>
            <button
              onClick={() => onConfirm(text)}
              disabled={!text.trim()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand text-brand-foreground text-sm font-semibold disabled:opacity-40"
            >
              <Check className="size-4" /> Ask Raman
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
