// PDF Teacher — split-screen reading workspace.
// Phase 4.1: upload + paged reader + page-aware chat.
// Phase 4.2: intelligent document understanding — extracts TOC / metadata /
// headings on load, persists the canonical index to Postgres (hybrid model),
// tracks reading progress, and grounds Raman in the whole document.

import { createFileRoute, useNavigate } from "@tanstack/react-router";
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
  List,
  ListTree,
  Highlighter,
  Search,
  Bookmark,
  MoreHorizontal,
} from "lucide-react";

import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { NotebookMarkdown } from "@/components/ai/notebook-markdown";
import { CitationsPanel } from "@/components/ai/citations-panel";
import { InteractiveMessage } from "@/components/ai/interactive-message";
import {
  currentSectionFor,
  docContextForPrompt,
  ensureDocRow,
  extractDocIndex,
  loadReadingProgress,
  saveDocIndex,
  saveReadingProgress,
  type DocIndex,
} from "@/lib/pdf-index";
import {
  SelectionToolbar,
  type HighlightColor,
  type ToolbarAction,
} from "@/components/pdf/selection-toolbar";
import { SearchPanel } from "@/components/pdf/search-panel";
import { extractPdfChunks } from "@/lib/pdf-chunker";
import { indexPdfChunks } from "@/lib/pdf-search.functions";

import { writeSeed, type HandoffAction } from "@/lib/pdf-handoff";
import { addBookmark } from "@/lib/bookmarks";
import { onRamanAction, setRamanBusy } from "@/lib/raman-bus";

import { FloatingFocusButton } from "@/lib/focus-mode";
export const Route = createFileRoute("/_authenticated/ai/pdf")({
  ssr: false, // react-pdf / pdfjs-dist use DOMMatrix — browser only.
  head: () => ({ meta: [{ title: "PDF Teacher — Anusandhan" }] }),
  component: PdfTeacher,
});

type SelectionMark = {
  id: string;
  kind: "highlight" | "bookmark";
  color: string | null;
  page: number;
  selected_text: string;
  chapter_title: string | null;
  created_at: string;
};

type UploadedPdf = {
  name: string;
  path: string; // storage path in tutor-uploads
  size: number;
  blobUrl: string; // for local rendering — bytes never re-downloaded
};

type ChatMsg = { id: string; role: "user" | "assistant"; content: string; citations?: import("@/lib/ai-client").ChatCitation[] };

// Full pdfjs proxy — react-pdf hands the real object to onLoadSuccess.
type PdfDocProxy = {
  numPages: number;
  getMetadata: () => Promise<{ info?: Record<string, unknown>; metadata?: unknown }>;
  getOutline: () => Promise<unknown>;
  getPage: (n: number) => Promise<{ getTextContent: () => Promise<{ items: Array<unknown> }> }>;
  getPageIndex: (dest: unknown) => Promise<number>;
  getDestination: (name: string) => Promise<unknown>;
};

const BUCKET = "tutor-uploads";

type BrowserPdfReaderProps = {
  file: string;
  pageNumber: number;
  width: number;
  onLoadSuccess: (doc: PdfDocProxy) => void;
  onLoadError: (error: Error) => void;
};

const BrowserPdfReader = lazy(async () => {
  const [{ Document, Page, pdfjs }] = await Promise.all([
    import("react-pdf"),
    import("react-pdf/dist/Page/AnnotationLayer.css"),
    import("react-pdf/dist/Page/TextLayer.css"),
  ]);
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
          onLoadSuccess={onLoadSuccess as unknown as (doc: { numPages: number }) => void}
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
  const navigate = useNavigate();
  const [pdf, setPdf] = useState<UploadedPdf | null>(null);
  const [uploading, setUploading] = useState(false);
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [scale, setScale] = useState(1.1);
  const [pageInput, setPageInput] = useState("1");
  const [mobileTab, setMobileTab] = useState<"read" | "chat">("read");
  const [chatOpen, setChatOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  // Doc intelligence
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [docIndex, setDocIndex] = useState<DocIndex | null>(null);
  const [indexing, setIndexing] = useState(false);
  const [showToc, setShowToc] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [chunkIndexReady, setChunkIndexReady] = useState(false);
  const [chunkIndexing, setChunkIndexing] = useState(false);
  const [recentPages, setRecentPages] = useState<number[]>([]);

  // Selection + marks (Phase 4.3)
  // We keep the live Range around so we can reposition the toolbar on scroll
  // instead of dismissing it (Phase 4.3 polish: selection persistence).
  const [selection, setSelection] = useState<{ text: string; rect: DOMRect; range: Range } | null>(null);
  const [marks, setMarks] = useState<SelectionMark[]>([]);
  const sendAbortRef = useRef<AbortController | null>(null);


  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState<string>("");
  const [streamingCitations, setStreamingCitations] = useState<import("@/lib/ai-client").ChatCitation[]>([]);
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const readerWrapRef = useRef<HTMLDivElement>(null);
  const [pageWidth, setPageWidth] = useState<number>(720);
  useEffect(() => { setRamanBusy(sending); }, [sending]);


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

  useEffect(() => {
    return () => {
      if (pdf?.blobUrl) URL.revokeObjectURL(pdf.blobUrl);
    };
  }, [pdf?.blobUrl]);

  // Global keyboard navigation for the reader. Works anywhere on the page
  // except when typing in inputs / textareas / contenteditable. Adds
  // ←/→, j/k, PageUp/PageDown, Home/End for page nav, and t for TOC.
  const gotoPageRef = useRef<(n: number) => void>(() => {});
  useEffect(() => {
    if (!pdf) return;
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const go = gotoPageRef.current;
      switch (e.key) {
        case "ArrowLeft":
        case "PageUp":
        case "k":
          e.preventDefault(); go(page - 1); break;
        case "ArrowRight":
        case "PageDown":
        case "j":
        case " ":
          e.preventDefault(); go(page + 1); break;
        case "Home":
          e.preventDefault(); go(1); break;
        case "End":
          if (numPages) { e.preventDefault(); go(numPages); }
          break;
        case "t":
        case "T":
          e.preventDefault(); setShowToc((v) => !v); break;
        case "/":
        case "f":
        case "F":
          e.preventDefault(); setShowSearch((v) => !v); break;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pdf, page, numPages]);



  // Debounced reading-progress persistence.
  useEffect(() => {
    if (!user || !documentId) return;
    const currentSection = currentSectionFor(docIndex, page);
    const t = setTimeout(() => {
      void saveReadingProgress({
        userId: user.id,
        documentId,
        currentPage: page,
        currentSectionId: currentSection?.id ?? null,
        recentPages,
      });
    }, 800);
    return () => clearTimeout(t);
  }, [user, documentId, docIndex, page, recentPages]);

  // Load persisted highlights + bookmarks for the current doc.
  useEffect(() => {
    if (!user || !documentId) { setMarks([]); return; }
    let cancelled = false;
    void (async () => {
      const client = supabase as unknown as {
        from: (t: string) => {
          select: (c: string) => {
            eq: (k: string, v: string) => {
              order: (c: string, o: { ascending: boolean }) => Promise<{ data: SelectionMark[] | null; error: unknown }>;
            };
          };
        };
      };
      const { data, error } = await client.from("pdf_selection_marks")
        .select("id, kind, color, page, selected_text, chapter_title, created_at")
        .eq("document_id", documentId)
        .order("created_at", { ascending: false });
      if (cancelled) return;
      if (error) { console.error("[pdf-marks] load", error); return; }
      setMarks(data ?? []);
    })();
    return () => { cancelled = true; };
  }, [user, documentId]);

  // Selection detection inside the reader panel.
  useEffect(() => {
    if (!pdf) return;
    const container = readerWrapRef.current;
    if (!container) return;
    let rafId = 0;
    function pickup() {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) { setSelection(null); return; }
      const text = sel.toString().trim();
      if (text.length < 2) { setSelection(null); return; }
      const range = sel.getRangeAt(0);
      const anchor = range.commonAncestorContainer;
      const node: Node | null = anchor.nodeType === 1 ? (anchor as Element) : anchor.parentElement;
      if (!node || !container!.contains(node)) { setSelection(null); return; }
      const rect = range.getBoundingClientRect();
      if (rect.width < 2 && rect.height < 2) { setSelection(null); return; }
      setSelection({ text, rect, range: range.cloneRange() });
    }
    function onMouseUp() { setTimeout(pickup, 0); }
    function onKeyUp(e: KeyboardEvent) {
      if (e.shiftKey || e.key.startsWith("Arrow")) setTimeout(pickup, 0);
    }
    // Polish: keep the toolbar attached to the passage as the user scrolls
    // instead of nuking it. rAF-throttled to stay at 60fps.
    function onScroll() {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        setSelection((prev) => {
          if (!prev) return prev;
          const r = prev.range.getBoundingClientRect();
          if (r.width < 2 && r.height < 2) return null; // scrolled entirely off-screen / range died
          if (r.top === prev.rect.top && r.left === prev.rect.left) return prev;
          return { ...prev, rect: r };
        });
      });
    }
    container.addEventListener("mouseup", onMouseUp);
    container.addEventListener("keyup", onKeyUp);
    container.addEventListener("touchend", onMouseUp);
    container.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      container.removeEventListener("mouseup", onMouseUp);
      container.removeEventListener("keyup", onKeyUp);
      container.removeEventListener("touchend", onMouseUp);
      container.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pdf]);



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
      setDocIndex(null);
      setDocumentId(null);
      setRecentPages([1]);
      toast.success("PDF uploaded — Raman is reading it now.");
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
    setDocIndex(null);
    setDocumentId(null);
    setRecentPages([]);
    setShowToc(false);
    setShowSearch(false);
    setChunkIndexReady(false);
    setChunkIndexing(false);
    setSelection(null);
    setMarks([]);
  };

  const gotoPage = useCallback((n: number) => {
    if (!numPages) return;
    const clamped = Math.max(1, Math.min(numPages, n));
    setPage(clamped);
    setRecentPages((prev) => {
      if (prev[prev.length - 1] === clamped) return prev;
      return [...prev.slice(-19), clamped];
    });
  }, [numPages]);
  useEffect(() => { gotoPageRef.current = gotoPage; }, [gotoPage]);


  // Runs when the PDF proxy is available. Loads any cached index; otherwise
  // extracts and persists in the background so we never block the UI.
  const handlePdfLoaded = useCallback(async (proxy: PdfDocProxy) => {
    setNumPages(proxy.numPages);
    setPage((p) => Math.min(p, proxy.numPages));
    if (!user || !pdf) return;
    try {
      const { documentId: docId, existing } = await ensureDocRow({
        userId: user.id,
        storagePath: pdf.path,
        fileName: pdf.name,
        fileSize: pdf.size,
      });
      setDocumentId(docId);

      // Restore last reading position for this document.
      const progress = await loadReadingProgress(user.id, docId);
      if (progress?.current_page && progress.current_page > 1) {
        setPage(Math.min(progress.current_page, proxy.numPages));
        if (Array.isArray(progress.recent_pages)) setRecentPages(progress.recent_pages);
      }

      // Extract or reuse the structural index.
      let effectiveIndex: DocIndex;
      if (existing) {
        setDocIndex(existing);
        effectiveIndex = existing;
      } else {
        setIndexing(true);
        const idx = await extractDocIndex(proxy);
        await saveDocIndex(user.id, docId, idx);
        const withId: DocIndex = { documentId: docId, ...idx };
        setDocIndex(withId);
        effectiveIndex = withId;
        const found = idx.sections.length;
        if (found > 0) toast.success(`Raman mapped ${found} section${found === 1 ? "" : "s"} in this PDF.`);
      }

      // Semantic index — resume from persisted state if it's already built.
      const docClient = supabase as unknown as {
        from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { maybeSingle: () => Promise<{ data: { chunk_count?: number; indexed_at?: string | null } | null }> } } };
      };
      const { data: docRow } = await docClient.from("pdf_documents")
        .select("chunk_count, indexed_at")
        .eq("id", docId)
        .maybeSingle();
      if (docRow?.indexed_at && (docRow.chunk_count ?? 0) > 0) {
        setChunkIndexReady(true);
      } else {
        // Fire-and-forget chunk build so the reader stays responsive.
        setChunkIndexing(true);
        void (async () => {
          try {
            const chunks = await extractPdfChunks(proxy, effectiveIndex);
            if (chunks.length === 0) { setChunkIndexReady(true); return; }
            await indexPdfChunks({ data: { documentId: docId, replace: true, chunks } });
            setChunkIndexReady(true);
            toast.success(`Search ready — ${chunks.length} passages indexed.`);
          } catch (e) {
            console.error("[pdf-search] index failed", e);
            toast.error("Couldn't build search index — try again by reopening the PDF.");
          } finally {
            setChunkIndexing(false);
          }
        })();
      }
    } catch (e) {
      console.error("[pdf-index] failed", e);
    } finally {
      setIndexing(false);
    }
  }, [user, pdf]);

  const currentSection = useMemo(() => currentSectionFor(docIndex, page), [docIndex, page]);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || !pdf) return;
    // Polish: rapid selections shouldn't jam the pipe. Cancel the in-flight
    // turn's UI updates and start a fresh one instead of blocking.
    sendAbortRef.current?.abort();
    const controller = new AbortController();
    sendAbortRef.current = controller;

    const userMsg: ChatMsg = { id: crypto.randomUUID(), role: "user", content: text.trim() };
    setMessages((m) => [...m, userMsg]);
    setDraft("");
    setSending(true);
    setStreaming("");
    setStreamingCitations([]);

    const docContext = docContextForPrompt(docIndex, page);
    const pageContext = numPages
      ? `[Reading context — the student is on page ${page} of ${numPages} of "${pdf.name}"${
          currentSection ? `, in "${currentSection.title}"` : ""
        }. If the question uses "this page/here/this chapter", answer about that. If the question names another chapter/section/topic, use the document intelligence below and the attached PDF.]`
      : "";
    const groundingBlock = [pageContext, docContext].filter(Boolean).join("\n\n");

    const history = [...messages, userMsg].map((m, i, arr) => {
      const isLast = i === arr.length - 1;
      return {
        role: m.role,
        content: isLast && groundingBlock ? `${m.content}\n\n${groundingBlock}` : m.content,
        attachments:
          isLast && m.role === "user"
            ? [{ bucket: BUCKET, path: pdf.path, name: pdf.name, mimeType: "application/pdf" }]
            : undefined,
      };
    });

    try {
      const { streamChat } = await import("@/lib/ai-client");
      let acc = "";
      let capturedCites: import("@/lib/ai-client").ChatCitation[] = [];
      const errBox: { current: { code: string; message: string } | null } = { current: null };
      await streamChat(
        { surface: "tutor", messages: history },
        {
          onDelta: (t) => {
            if (controller.signal.aborted) return;
            acc += t;
            setStreaming(acc);
          },
          onCitations: (c) => {
            if (controller.signal.aborted) return;
            capturedCites = c;
            setStreamingCitations(c);
          },
          onError: (e) => { errBox.current = e; },
        },
      );
      if (controller.signal.aborted) return;
      if (acc) {
        setMessages((m) => [...m, { id: crypto.randomUUID(), role: "assistant", content: acc, citations: capturedCites.length > 0 ? capturedCites : undefined }]);
      } else if (errBox.current) {
        toast.error(errBox.current.message);
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        toast.error(e instanceof Error ? e.message : "Raman couldn't respond.");
      }
    } finally {
      if (sendAbortRef.current === controller) {
        setStreaming("");
        setStreamingCitations([]);
        setSending(false);
        sendAbortRef.current = null;
      }
    }
  }, [pdf, docIndex, page, numPages, currentSection, messages]);


  // Chip pipeline — any chip dispatched via raman-bus runs here.
  useEffect(() => onRamanAction(({ prompt }) => { void sendMessage(prompt); }), [sendMessage]);

  const quickActions = useMemo(() => {
    const chapterLabel = currentSection?.title;
    const base = [
      { label: `Explain page ${page}`, prompt: `Explain page ${page} in simple language, step by step.` },
      { label: "Summarize this page", prompt: `Give me a crisp summary of page ${page}. Bullet the key ideas.` },
    ];
    if (chapterLabel) {
      base.push({
        label: `Explain "${truncate(chapterLabel, 32)}"`,
        prompt: `Explain the chapter "${chapterLabel}" from this book — cover the main ideas in the order the author presents them, with one worked example.`,
      });
    }
    base.push(
      { label: "Simpler please", prompt: `Explain page ${page} again, even simpler, with a real-life example.` },
      { label: "Quiz me", prompt: `Give me 3 quick MCQs from page ${page}. Reveal answers below.` },
      { label: "Key formulas", prompt: `List every formula on page ${page} with a one-line meaning.` },
    );
    if (docIndex && docIndex.sections.length > 0) {
      base.push({ label: "Table of contents", prompt: "Give me the full table of contents of this document with a one-line summary next to each chapter." });
    }
    return base;
  }, [page, currentSection, docIndex]);

  // -------------- Selection toolbar action handler --------------
  const handleToolbarAction = useCallback(async (action: ToolbarAction, color?: HighlightColor) => {
    if (!selection || !pdf) return;
    const text = selection.text;
    const chapterTitle = currentSection?.title ?? null;
    const ctx = `\n\n[Selected passage from "${pdf.name}", page ${page}${chapterTitle ? `, "${chapterTitle}"` : ""}:\n"""${text}"""]`;

    // AI actions — funnel through existing chat pipeline.
    const aiPrompts: Partial<Record<ToolbarAction, string>> = {
      explain:   `Explain this passage clearly, building intuition first, then the precise idea, with one small example.${ctx}`,
      simplify:  `Rewrite this passage in the simplest possible language a school student could understand, without losing meaning.${ctx}`,
      translate: `Translate this passage into Hindi (Devanagari). Keep technical terms in English in brackets where useful.${ctx}`,
      summarize: `Summarize this passage in 4-6 tight bullets, then one "Key takeaway" line.${ctx}`,
      ask:       `The student selected this passage and wants to discuss it. Acknowledge briefly, then ask one focused question back to guide them.${ctx}`,
    };
    if (aiPrompts[action]) {
      setMobileTab("chat");
      setSelection(null);
      window.getSelection()?.removeAllRanges();
      await sendMessage(aiPrompts[action]!);
      return;
    }

    // Studio handoffs — seed the destination module then navigate.
    const handoffMap: Partial<Record<ToolbarAction, HandoffAction>> = {
      notes: "notes", flashcards: "flashcards", quiz: "quiz", mindmap: "mindmap",
    };
    const to = handoffMap[action];
    if (to) {
      writeSeed({
        action: to,
        selection: text,
        page,
        chapterTitle,
        docTitle: pdf.name,
        docPath: pdf.path,
      });
      setSelection(null);
      window.getSelection()?.removeAllRanges();
      const routes: Record<HandoffAction, string> = {
        notes: "/notes/workspace",
        flashcards: "/ai/flashcards-studio",
        quiz: "/ai/quiz-generator",
        mindmap: "/mind-maps",
      };
      toast.success(`Opening ${to === "mindmap" ? "Mind Map" : to.charAt(0).toUpperCase() + to.slice(1)} with your selection…`);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      void navigate({ to: routes[to] as any });
      return;
    }

    if (action === "copy") {
      try {
        await navigator.clipboard.writeText(text);
        toast.success("Copied to clipboard");
      } catch { toast.error("Couldn't copy — clipboard blocked"); }
      setSelection(null);
      return;
    }

    if (action === "bookmark" || action === "highlight") {
      if (!user || !documentId) {
        toast.error("Bookmark will save once the document finishes loading.");
        return;
      }
      const row = {
        user_id: user.id,
        document_id: documentId,
        kind: action,
        color: action === "highlight" ? (color ?? "yellow") : null,
        page,
        selected_text: text,
        chapter_title: chapterTitle,
      };
      // Optimistic UI: paint immediately, reconcile on server response, roll
      // back on failure. Feels instant even on flaky networks.
      const tempId = `temp-${crypto.randomUUID()}`;
      const optimistic: SelectionMark = {
        id: tempId,
        kind: action,
        color: row.color,
        page,
        selected_text: text,
        chapter_title: chapterTitle,
        created_at: new Date().toISOString(),
      };
      setMarks((prev) => [optimistic, ...prev]);
      setSelection(null);
      window.getSelection()?.removeAllRanges();
      if (action === "bookmark") {
        addBookmark({
          kind: "pdf",
          title: chapterTitle ? `${chapterTitle} · p.${page}` : `${pdf.name} · p.${page}`,
          preview: text.slice(0, 200),
        });
        toast.success("Bookmarked — syncing to your library");
      } else {
        toast.success("Highlighted");
      }
      const client = supabase as unknown as {
        from: (t: string) => { insert: (r: unknown) => { select: () => { single: () => Promise<{ data: SelectionMark | null; error: unknown }> } } };
      };
      const { data, error } = await client.from("pdf_selection_marks").insert(row).select().single();
      if (error) {
        console.error(error);
        // Rollback the optimistic entry so the UI matches persisted truth.
        setMarks((prev) => prev.filter((m) => m.id !== tempId));
        toast.error("Couldn't save — please try again");
        return;
      }
      if (data) {
        setMarks((prev) => prev.map((m) => (m.id === tempId ? data : m)));
      }
    }
  }, [selection, pdf, page, currentSection, user, documentId, navigate]);



  // ------------------------- EMPTY STATE -------------------------
  if (!pdf) {
    return (
      <AppShell>
      <FloatingFocusButton module="pdf" />
        <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 text-center">
          <div className="mb-6 grid h-16 w-16 place-items-center rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
            <BookOpen className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Read any PDF with Raman</h1>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Upload a chapter, textbook, or paper. Raman reads the whole document — chapters, sections, formulas — and teaches beside you.
          </p>
          <label
            className={`mt-8 flex w-full max-w-md cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-sky-400/40 bg-sky-500/5 px-6 py-10 transition hover:border-sky-500/70 hover:bg-sky-500/10 ${
              uploading ? "pointer-events-none opacity-70" : ""
            }`}
          >
            {uploading ? (
              <Loader2 className="h-8 w-8 animate-spin text-sky-500" />
            ) : (
              <Upload className="h-8 w-8 text-sky-500" />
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
    <div className="relative flex h-full min-h-0 flex-col bg-muted/20">
      {/* Reader toolbar — Kindle-quiet */}
      <div className="flex items-center gap-1 border-b border-border/60 bg-background/70 px-3 py-2 backdrop-blur">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <FileText className="h-4 w-4 shrink-0 text-sky-500" />
          <span className="truncate text-sm font-medium" title={pdf.name}>{pdf.name}</span>
          {indexing && (
            <span className="ml-1 hidden items-center gap-1 text-[11px] text-muted-foreground sm:inline-flex">
              <Loader2 className="h-3 w-3 animate-spin" /> mapping…
            </span>
          )}
        </div>
        <button
          onClick={() => setShowSearch(true)}
          className="grid h-9 w-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Search"
          title="Search ( / )"
        >
          <Search className="h-4 w-4" />
        </button>
        <button
          onClick={() => setShowToc((v) => !v)}
          className={`grid h-9 w-9 place-items-center rounded-md hover:bg-muted ${showToc ? "text-sky-600 dark:text-sky-400" : "text-muted-foreground hover:text-foreground"}`}
          aria-label="Table of contents"
          title="Contents (T)"
        >
          <ListTree className="h-4 w-4" />
        </button>
        <button
          onClick={() => {
            if (!documentId) return;
            addBookmark({ kind: "pdf", title: `${pdf.name} · p.${page}`, preview: currentSection?.title });
            toast.success("Bookmarked");
          }}
          className="grid h-9 w-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Bookmark this page"
          title="Bookmark"
        >
          <Bookmark className="h-4 w-4" />
        </button>
        <div className="relative">
          <button
            onClick={() => setMoreOpen((v) => !v)}
            className="grid h-9 w-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="More"
            title="More"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
          {moreOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMoreOpen(false)} />
              <div className="absolute right-0 top-full z-20 mt-1 w-56 rounded-xl border border-border/60 bg-card p-2 shadow-sm">
                <div className="mb-1 flex items-center justify-between px-2 py-1 text-xs text-muted-foreground">
                  <span>Zoom</span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setScale((s) => Math.max(0.6, s - 0.15))} className="grid h-7 w-7 place-items-center rounded-md hover:bg-muted" aria-label="Zoom out">
                      <ZoomOut className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-10 text-center tabular-nums">{Math.round(scale * 100)}%</span>
                    <button onClick={() => setScale((s) => Math.min(2.4, s + 0.15))} className="grid h-7 w-7 place-items-center rounded-md hover:bg-muted" aria-label="Zoom in">
                      <ZoomIn className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {marks.length > 0 && (
                  <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground">
                    <Highlighter className="h-3.5 w-3.5" /> {marks.length} highlight{marks.length === 1 ? "" : "s"}
                  </div>
                )}
                <button
                  onClick={() => { setMoreOpen(false); clearPdf(); }}
                  className="mt-1 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" /> Close document
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Page nav — quiet strip below toolbar */}
      <div className="flex items-center justify-center gap-2 border-b border-border/40 bg-background/40 px-3 py-1.5 text-xs text-muted-foreground">
        <button
          onClick={() => gotoPage(page - 1)}
          disabled={page <= 1}
          className="grid h-7 w-7 place-items-center rounded-md hover:bg-muted disabled:opacity-40"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <div className="flex items-center gap-1">
          <input
            className="h-6 w-10 rounded border border-border/60 bg-background px-1 text-center tabular-nums"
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
          <span>/ {numPages || "…"}</span>
        </div>
        <button
          onClick={() => gotoPage(page + 1)}
          disabled={!numPages || page >= numPages}
          className="grid h-7 w-7 place-items-center rounded-md hover:bg-muted disabled:opacity-40"
          aria-label="Next page"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>




      {/* Reader canvas */}
      <div ref={readerWrapRef} className="flex-1 overflow-auto px-6 sm:px-10 py-8 sm:py-12 [&_.react-pdf__Page]:shadow-[0_4px_24px_-8px_rgba(15,23,42,0.15)] [&_.react-pdf__Page]:rounded-md">
        <div className="mx-auto flex justify-center">
          <Suspense
            fallback={
              <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading PDF…
              </div>
            }
          >
            <BrowserPdfReader
              file={pdf.blobUrl}
              pageNumber={page}
              width={pageWidth * scale}
              onLoadSuccess={handlePdfLoaded}
              onLoadError={(e) => toast.error(e.message || "Could not open PDF")}
            />
          </Suspense>
        </div>
      </div>

      {/* TOC drawer — overlays the reader on the left */}
      {showToc && (
        <div className="absolute inset-y-0 left-0 z-20 flex w-72 max-w-[85%] flex-col border-r bg-background shadow-xl">
          <div className="flex items-center gap-2 border-b px-3 py-2">
            <List className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold leading-none">Contents</div>
              <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {docIndex?.title ?? pdf.name}
              </div>
            </div>
            <button
              onClick={() => setShowToc(false)}
              className="grid h-7 w-7 place-items-center rounded-md hover:bg-muted"
              aria-label="Close contents"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 text-sm">
            {indexing && !docIndex && (
              <div className="flex items-center gap-2 px-2 py-3 text-xs text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" /> Reading the document structure…
              </div>
            )}
            {!indexing && (!docIndex || docIndex.sections.length === 0) && (
              <div className="px-2 py-3 text-xs text-muted-foreground">
                No embedded outline detected. Ask Raman "Give me a table of contents" and it will build one from the pages.
              </div>
            )}
            {docIndex?.sections.map((s) => {
              const active = currentSection?.id === s.id;
              return (
                <button
                  key={s.id ?? `${s.sort_order}-${s.title}`}
                  onClick={() => {
                    if (s.page_start) gotoPage(s.page_start);
                    setShowToc(false);
                  }}
                  className={`flex w-full items-start justify-between gap-2 rounded-md px-2 py-1.5 text-left transition hover:bg-muted ${
                    active ? "bg-primary/10 text-primary" : ""
                  }`}
                  style={{ paddingLeft: `${0.5 + Math.max(0, s.level - 1) * 0.75}rem` }}
                >
                  <span className={`truncate ${s.level === 1 ? "font-medium" : ""}`}>{s.title}</span>
                  {s.page_start && (
                    <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">p.{s.page_start}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  const chatPanel = (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <div className="grid h-8 w-8 place-items-center rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold leading-none">Raman</div>
          <div className="mt-1 truncate text-xs text-muted-foreground">
            {currentSection ? (
              <>Reading “{truncate(currentSection.title, 40)}” · Page {page}{numPages ? ` / ${numPages}` : ""}</>
            ) : (
              <>Reading with you · Page {page}{numPages ? ` of ${numPages}` : ""}</>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {messages.length === 0 && !streaming ? (
          <div className="mx-auto max-w-md text-center">
            <p className="text-sm text-muted-foreground">
              Ask about the current page, a chapter, or a specific topic anywhere in the book.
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
              <div key={m.id} className="space-y-2">
                <MessageBubble role={m.role} content={m.content} id={m.id} onAction={(p) => void sendMessage(p)} />
                {m.role === "assistant" && m.citations && m.citations.length > 0 ? (
                  <CitationsPanel citations={m.citations} />
                ) : null}
              </div>
            ))}
            {streaming && (
              <div className="space-y-2">
                <MessageBubble role="assistant" content={streaming} streaming id="__stream" />
                {streamingCitations.length > 0 ? <CitationsPanel citations={streamingCitations} /> : null}
              </div>
            )}
            {sending && !streaming && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Raman is thinking…
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        )}
      </div>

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
            placeholder={currentSection ? `Ask about "${truncate(currentSection.title, 24)}"…` : `Ask about page ${page}…`}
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
      <PageCanvas>
      <div className="relative h-[calc(100dvh-8rem)] overflow-hidden rounded-2xl border border-border/60">
        {/* Reader — full width, always visible */}
        <div className="h-full min-h-0">{readerPanel}</div>

        {/* Floating Raman toggle */}
        <button
          onClick={() => setChatOpen((v) => !v)}
          className="absolute bottom-4 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-sky-500 px-4 py-2.5 text-sm font-medium text-white shadow-md hover:bg-sky-600 transition-colors"
          aria-label={chatOpen ? "Close Raman" : "Ask Raman"}
        >
          {chatOpen ? <X className="h-4 w-4" /> : <MessageSquare className="h-4 w-4" />}
          <span>{chatOpen ? "Close" : "Ask Raman"}</span>
        </button>

        {/* Right slide-over chat — hidden by default */}
        {chatOpen && (
          <>
            <div
              className="absolute inset-0 z-20 bg-black/20 backdrop-blur-[1px] animate-in fade-in duration-200 lg:hidden"
              onClick={() => setChatOpen(false)}
            />
            <aside className="absolute inset-y-0 right-0 z-20 flex w-full max-w-md flex-col border-l border-border/60 bg-background shadow-lg animate-in slide-in-from-right duration-200">
              <div className="flex items-center justify-between border-b border-border/60 px-3 py-2">
                <div className="text-sm font-medium">Raman</div>
                <button
                  onClick={() => setChatOpen(false)}
                  className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1">{chatPanel}</div>
            </aside>
          </>
        )}
      </div>

      {selection && (
        <SelectionToolbar
          rect={selection.rect}
          selection={selection.text}
          onAction={handleToolbarAction}
          onDismiss={() => { setSelection(null); window.getSelection()?.removeAllRanges(); }}
        />
      )}
      <SearchPanel
        open={showSearch}
        onClose={() => setShowSearch(false)}
        documentId={documentId}
        docIndex={docIndex}
        indexingReady={chunkIndexReady && !chunkIndexing}
        currentPage={page}
        onJumpToPage={(p) => { gotoPage(p); setMobileTab("read"); }}
      />
          </PageCanvas>
    </AppShell>

  );
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function MessageBubble({
  id,
  role,
  content,
  streaming = false,
  onAction,
}: {
  id: string;
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
  onAction?: (prompt: string) => void;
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
      <div className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">
        <Sparkles className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border bg-card px-3.5 py-2.5 text-sm">
        <InteractiveMessage
          id={id}
          text={content}
          streaming={streaming}
          onAction={onAction}
          MarkdownComponent={NotebookChatMarkdown}
        />
        {streaming && <span className="ml-0.5 inline-block h-3 w-1 animate-pulse bg-primary align-middle" />}
      </div>
    </div>
  );
}

function NotebookChatMarkdown({ text }: { text: string; className?: string }) {
  return <NotebookMarkdown text={text} className="notebook-prose--chat" />;
}
