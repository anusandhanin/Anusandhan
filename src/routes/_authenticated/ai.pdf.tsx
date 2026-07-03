// AI PDF Teacher — split-screen reading workspace. Left: PDF reader.
// Right: Raman chat, always grounded in the current page of the current PDF.
// MVP scope (Phase 4.1): upload + paged reader + page-aware chat.

import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Upload,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Send,
  Sparkles,
  X,
  FileText,
  Loader2,
  BookOpen,
  MessageSquare,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { NotebookMarkdown } from "@/components/ai/notebook-markdown";

export const Route = createFileRoute("/_authenticated/ai/pdf")({
  ssr: false, // react-pdf / pdfjs-dist use DOMMatrix — browser only.
  head: () => ({ meta: [{ title: "AI PDF Teacher — Anusandhan" }] }),
  component: PdfTeacher,
});

type UploadedPdf = {
  name: string;
  path: string; // storage path in tutor-uploads
  size: number;
  blobUrl: string; // for local rendering — bytes never re-downloaded
};

type ChatMsg = { id: string; role: "user" | "assistant"; content: string };

const BUCKET = "tutor-uploads";

type BrowserPdfReaderProps = {
  file: string;
  pageNumber: number;
  width: number;
  onLoadSuccess: (doc: { numPages: number }) => void;
  onLoadError: (error: Error) => void;
};

const BrowserPdfReader = lazy(async () => {
  const [{ Document, Page, pdfjs }] = await Promise.all([
    import("react-pdf"),
    import("react-pdf/dist/Page/AnnotationLayer.css"),
    import("react-pdf/dist/Page/TextLayer.css"),
  ]);

  // Pin worker to the installed pdfjs-dist version via CDN. This must run only
  // in the browser because pdfjs touches DOMMatrix at module evaluation time.
  pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

  return {
    default: function BrowserPdfReaderComponent({
      file,
      pageNumber,
      width,
      onLoadSuccess,
      onLoadError,
    }: BrowserPdfReaderProps) {
      return (
        <Document
          file={file}
          onLoadSuccess={onLoadSuccess}
          onLoadError={onLoadError}
          loading={
            <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading PDF…
            </div>
          }
        >
          <Page
            pageNumber={pageNumber}
            width={width}
            renderTextLayer
            renderAnnotationLayer
            className="shadow-lg"
          />
        </Document>
      );
    },
  };
});

function PdfTeacher() {
  const { user } = useAuth();
  const [pdf, setPdf] = useState<UploadedPdf | null>(null);
  const [uploading, setUploading] = useState(false);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [scale, setScale] = useState(1.1);
  const [pageInput, setPageInput] = useState("1");
  const [mobileTab, setMobileTab] = useState<"read" | "chat">("read");

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState<string>("");
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const readerWrapRef = useRef<HTMLDivElement>(null);
  const [pageWidth, setPageWidth] = useState<number>(720);

  // Track container width so pages fit nicely.
  useEffect(() => {
    if (!readerWrapRef.current) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 720;
      setPageWidth(Math.max(320, Math.min(1000, w - 32)));
    });
    ro.observe(readerWrapRef.current);
    return () => ro.disconnect();
  }, [pdf]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, streaming]);

  useEffect(() => {
    setPageInput(String(page));
  }, [page]);

  // Release the blob URL when the PDF changes/unmounts.
  useEffect(() => {
    return () => {
      if (pdf?.blobUrl) URL.revokeObjectURL(pdf.blobUrl);
    };
  }, [pdf?.blobUrl]);

  const handleFile = useCallback(async (file: File) => {
    if (!user) return;
    if (file.type !== "application/pdf") {
      toast.error("Please upload a PDF file.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error("PDF is over 20 MB. Please upload a smaller file.");
      return;
    }
    setUploading(true);
    try {
      const path = `${user.id}/${Date.now()}-${file.name.replace(/\s+/g, "_")}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
        contentType: "application/pdf",
      });
      if (error) throw error;
      const blobUrl = URL.createObjectURL(file);
      setPdf({ name: file.name, path, size: file.size, blobUrl });
      setPage(1);
      setNumPages(0);
      setMessages([]);
      setStreaming("");
      toast.success("PDF uploaded — Raman is ready.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }, [user]);

  const clearPdf = () => {
    if (pdf?.blobUrl) URL.revokeObjectURL(pdf.blobUrl);
    setPdf(null);
    setMessages([]);
    setStreaming("");
    setPage(1);
    setNumPages(0);
  };

  const gotoPage = (n: number) => {
    if (!numPages) return;
    const clamped = Math.max(1, Math.min(numPages, n));
    setPage(clamped);
  };

  const sendMessage = async (text: string) => {
    if (!text.trim() || !pdf || sending) return;
    const userMsg: ChatMsg = { id: crypto.randomUUID(), role: "user", content: text.trim() };
    setMessages((m) => [...m, userMsg]);
    setDraft("");
    setSending(true);
    setStreaming("");

    // Ground every turn in the current page. Raman's persona already knows
    // how to teach — we just tell it what the student is looking at.
    const pageContext = numPages
      ? `\n\n[Reading context — the student is currently on Page ${page} of ${numPages} of "${pdf.name}". If the question uses "this page", "here", or similar, answer about Page ${page}. If the question is about another page/section, use the attached PDF to answer.]`
      : "";

    const history = [...messages, userMsg].map((m, i, arr) => {
      const isLast = i === arr.length - 1;
      return {
        role: m.role,
        content: isLast ? `${m.content}${pageContext}` : m.content,
        // Attach the PDF only on the latest user turn to keep payloads small.
        attachments:
          isLast && m.role === "user"
            ? [{ bucket: BUCKET, path: pdf.path, name: pdf.name, mimeType: "application/pdf" }]
            : undefined,
      };
    });

    try {
      const { streamChat } = await import("@/lib/ai-client");
      let acc = "";
      const errBox: { current: { code: string; message: string } | null } = { current: null };
      await streamChat(
        { surface: "tutor", messages: history },
        {
          onDelta: (t) => {
            acc += t;
            setStreaming(acc);
          },
          onError: (e) => {
            errBox.current = e;
          },
        },
      );
      if (acc) {
        setMessages((m) => [...m, { id: crypto.randomUUID(), role: "assistant", content: acc }]);
      } else if (errBox.current) {
        toast.error(errBox.current.message);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Raman couldn't respond.");
    } finally {
      setStreaming("");
      setSending(false);
    }
  };

  const quickActions = useMemo(
    () => [
      { label: `Explain page ${page}`, prompt: `Explain page ${page} in simple language, step by step.` },
      { label: "Summarize this page", prompt: `Give me a crisp summary of page ${page}. Bullet the key ideas.` },
      { label: "Simpler please", prompt: `Explain page ${page} again, even simpler, with a real-life example.` },
      { label: "Quiz me", prompt: `Give me 3 quick MCQs from page ${page}. Reveal answers below.` },
      { label: "Key formulas", prompt: `List every formula on page ${page} with a one-line meaning.` },
    ],
    [page],
  );

  // ------------------------- EMPTY STATE -------------------------
  if (!pdf) {
    return (
      <AppShell>
        <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 text-center">
          <div className="mb-6 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5">
            <BookOpen className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Read any PDF with Raman</h1>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Upload a chapter, textbook, or paper. Raman opens it beside you and teaches every page.
          </p>
          <label
            className={`mt-8 flex w-full max-w-md cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-primary/30 bg-primary/5 px-6 py-10 transition hover:border-primary/60 hover:bg-primary/10 ${
              uploading ? "pointer-events-none opacity-70" : ""
            }`}
          >
            {uploading ? (
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            ) : (
              <Upload className="h-8 w-8 text-primary" />
            )}
            <span className="text-sm font-medium">
              {uploading ? "Uploading…" : "Click to upload a PDF"}
            </span>
            <span className="text-xs text-muted-foreground">Up to 20 MB · PDF only</span>
            <input
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </AppShell>
    );
  }

  // ------------------------- WORKSPACE -------------------------
  const readerPanel = (
    <div className="flex h-full min-h-0 flex-col bg-muted/30">
      {/* Reader toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b bg-background/60 px-3 py-2 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          <FileText className="h-4 w-4 shrink-0 text-primary" />
          <span className="truncate text-sm font-medium" title={pdf.name}>{pdf.name}</span>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={() => gotoPage(page - 1)}
            disabled={page <= 1}
            className="grid h-8 w-8 place-items-center rounded-md hover:bg-muted disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-1 text-sm">
            <input
              className="h-7 w-12 rounded border bg-background px-1 text-center text-sm tabular-nums"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/[^\d]/g, ""))}
              onBlur={() => gotoPage(Number(pageInput) || page)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  gotoPage(Number(pageInput) || page);
                  (e.target as HTMLInputElement).blur();
                }
              }}
              aria-label="Go to page"
            />
            <span className="text-muted-foreground">/ {numPages || "…"}</span>
          </div>
          <button
            onClick={() => gotoPage(page + 1)}
            disabled={!numPages || page >= numPages}
            className="grid h-8 w-8 place-items-center rounded-md hover:bg-muted disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="mx-1 h-5 w-px bg-border" />
          <button
            onClick={() => setScale((s) => Math.max(0.6, s - 0.15))}
            className="grid h-8 w-8 place-items-center rounded-md hover:bg-muted"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="w-10 text-center text-xs tabular-nums text-muted-foreground">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={() => setScale((s) => Math.min(2.4, s + 0.15))}
            className="grid h-8 w-8 place-items-center rounded-md hover:bg-muted"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <div className="mx-1 h-5 w-px bg-border" />
          <button
            onClick={clearPdf}
            className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Close PDF"
            title="Close PDF"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Reader canvas */}
      <div ref={readerWrapRef} className="flex-1 overflow-auto px-4 py-6">
        <div className="mx-auto flex justify-center">
          <Document
            file={pdf.blobUrl}
            onLoadSuccess={(d) => {
              setNumPages(d.numPages);
              setPage((p) => Math.min(p, d.numPages));
            }}
            onLoadError={(e) => toast.error(e.message || "Could not open PDF")}
            loading={
              <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading PDF…
              </div>
            }
          >
            <Page
              pageNumber={page}
              width={pageWidth * scale}
              renderTextLayer
              renderAnnotationLayer
              className="shadow-lg"
            />
          </Document>
        </div>
      </div>
    </div>
  );

  const chatPanel = (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <div className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-primary/25 to-primary/5">
          <Sparkles className="h-4 w-4 text-primary" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold leading-none">Raman</div>
          <div className="mt-1 truncate text-xs text-muted-foreground">
            Reading with you · Page {page}{numPages ? ` of ${numPages}` : ""}
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {messages.length === 0 && !streaming ? (
          <div className="mx-auto max-w-md text-center">
            <p className="text-sm text-muted-foreground">
              Ask about the current page — or try one of these.
            </p>
            <div className="mt-4 grid gap-2">
              {quickActions.map((q) => (
                <button
                  key={q.label}
                  onClick={() => void sendMessage(q.prompt)}
                  className="rounded-lg border bg-card px-3 py-2 text-left text-sm transition hover:border-primary/40 hover:bg-primary/5"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((m) => (
              <MessageBubble key={m.id} role={m.role} content={m.content} />
            ))}
            {streaming && <MessageBubble role="assistant" content={streaming} streaming />}
            {sending && !streaming && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Raman is thinking…
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t bg-background p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(draft);
          }}
          className="flex items-end gap-2 rounded-2xl border bg-card p-2 focus-within:border-primary/40"
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void sendMessage(draft);
              }
            }}
            rows={1}
            placeholder={`Ask about page ${page}…`}
            className="flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-muted-foreground"
            style={{ maxHeight: 140 }}
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
            aria-label="Send"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <AppShell>
      {/* Mobile tab switcher */}
      <div className="mb-3 flex gap-2 lg:hidden">
        <button
          onClick={() => setMobileTab("read")}
          className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium ${
            mobileTab === "read" ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground"
          }`}
        >
          <BookOpen className="mr-1 inline h-4 w-4" /> Reader
        </button>
        <button
          onClick={() => setMobileTab("chat")}
          className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium ${
            mobileTab === "chat" ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground"
          }`}
        >
          <MessageSquare className="mr-1 inline h-4 w-4" /> Raman
        </button>
      </div>

      <div className="grid h-[calc(100vh-9rem)] grid-cols-1 overflow-hidden rounded-2xl border shadow-sm lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className={`min-h-0 border-r ${mobileTab === "read" ? "" : "hidden"} lg:block`}>{readerPanel}</div>
        <div className={`min-h-0 ${mobileTab === "chat" ? "" : "hidden"} lg:block`}>{chatPanel}</div>
      </div>
    </AppShell>
  );
}

function MessageBubble({
  role,
  content,
  streaming = false,
}: {
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
}) {
  if (role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary px-3.5 py-2 text-sm text-primary-foreground whitespace-pre-wrap">
          {content}
        </div>
      </div>
    );
  }
  return (
    <div className="flex gap-2">
      <div className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary/25 to-primary/5">
        <Sparkles className="h-3.5 w-3.5 text-primary" />
      </div>
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border bg-card px-3.5 py-2.5 text-sm">
        <NotebookMarkdown text={content} className="notebook-prose--chat" />
        {streaming && <span className="ml-0.5 inline-block h-3 w-1 animate-pulse bg-primary align-middle" />}
      </div>
    </div>
  );
}
