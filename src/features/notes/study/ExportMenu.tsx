import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, FileText, FileType2, FileDown, Printer, ScrollText, StickyNote } from "lucide-react";
import { toast } from "sonner";

import type { StudyNoteRow } from "./types";

type Format = "pdf" | "docx" | "md" | "print" | "revision" | "summary";

export function ExportMenu({
  open, onClose, note,
}: {
  open: boolean;
  onClose: () => void;
  note: StudyNoteRow;
}) {
  const [busy, setBusy] = useState<Format | null>(null);

  async function run(fmt: Format) {
    setBusy(fmt);
    try {
      switch (fmt) {
        case "md": {
          download(`${note.title || "note"}.md`, note.content || "", "text/markdown");
          break;
        }
        case "print": {
          window.print();
          break;
        }
        case "revision":
        case "summary": {
          const heading = fmt === "revision" ? "Revision sheet" : "One-page summary";
          const md = `# ${heading}: ${note.title}\n\n${digest(note.content, fmt === "summary" ? 400 : 900)}`;
          download(`${note.title || "note"}-${fmt}.md`, md, "text/markdown");
          break;
        }
        case "pdf": {
          const mod = await import("@/lib/pdf-export").catch(() => null);
          if (mod && "exportMarkdownToPdf" in mod && typeof (mod as { exportMarkdownToPdf?: unknown }).exportMarkdownToPdf === "function") {
            await (mod as { exportMarkdownToPdf: (a: { title: string; markdown: string }) => Promise<void> }).exportMarkdownToPdf({ title: note.title, markdown: note.content });
          } else {
            window.print();
          }
          break;
        }
        case "docx": {
          // Lightweight fallback — HTML-in-DOCX is universally readable.
          const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(note.title)}</title></head><body><h1>${escapeHtml(note.title)}</h1><pre style="white-space:pre-wrap;font-family:Georgia,serif">${escapeHtml(note.content)}</pre></body></html>`;
          download(`${note.title || "note"}.doc`, html, "application/msword");
          break;
        }
      }
      toast.success("Export ready");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(null);
      onClose();
    }
  }

  const items = [
    { id: "pdf" as const,      label: "PDF",              icon: FileText },
    { id: "docx" as const,     label: "DOCX",             icon: FileType2 },
    { id: "md" as const,       label: "Markdown",         icon: FileDown },
    { id: "print" as const,    label: "Print",            icon: Printer },
    { id: "revision" as const, label: "Revision sheet",   icon: ScrollText },
    { id: "summary" as const,  label: "One-page summary", icon: StickyNote },
  ];

  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-canvas-ink/20 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
            className="fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(520px,92vw)] rounded-2xl bg-white shadow-[0_30px_80px_-20px_rgba(15,23,42,0.35)] border border-canvas-line/60 p-6"
            role="dialog"
            aria-label="Export note"
          >
            <div className="flex items-center gap-2 mb-4">
              <span className="inline-grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                <Download className="size-4" aria-hidden />
              </span>
              <div>
                <div className="font-heading text-lg font-semibold text-canvas-ink">Export</div>
                <div className="text-[13px] text-canvas-ink/55">Choose a format for {note.title || "this note"}.</div>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {items.map((it) => {
                const Icon = it.icon;
                return (
                  <button
                    key={it.id}
                    onClick={() => run(it.id)}
                    disabled={busy !== null}
                    className="group flex flex-col items-start gap-2 rounded-xl border border-canvas-line/60 p-3 text-left hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-emerald-50/30 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <span className="inline-grid size-8 place-items-center rounded-lg bg-canvas-bg text-canvas-ink/70 group-hover:bg-white group-hover:text-emerald-700 transition-colors">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="text-[13px] font-semibold text-canvas-ink">{it.label}</span>
                    {busy === it.id ? <span className="text-[11px] text-emerald-700">Preparing…</span> : null}
                  </button>
                );
              })}
            </div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}

function download(name: string, contents: string, mime: string) {
  const blob = new Blob([contents], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 200);
}

function digest(text: string, targetChars: number): string {
  const compact = (text || "").replace(/\n{3,}/g, "\n\n").trim();
  return compact.length <= targetChars ? compact : compact.slice(0, targetChars) + "…";
}

function escapeHtml(s: string): string {
  return (s || "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]!
  ));
}
