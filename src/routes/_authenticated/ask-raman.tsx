import { createFileRoute } from "@tanstack/react-router";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles, Send, Paperclip, Plus, Trash2, Lightbulb, X,
  Camera, ImagePlus, FileText, Mic, Keyboard, Search, Pin, PinOff,
  MessageSquare, Pencil, Check, ChevronRight, History as HistoryIcon,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { CitationsPanel } from "@/components/ai/citations-panel";
import { InteractiveMessage } from "@/components/ai/interactive-message";
import {
  DOUBT_MODES, type DoubtMode, type DoubtThread, type DoubtMessage,
  loadDoubts, saveDoubts,
} from "@/lib/doubt-solver";
import { streamChat, type ChatCitation, type ChatTurn } from "@/lib/ai-client";
import { recordLearningEvent, syncMissionProgress } from "@/lib/learning-engine";
import { onRamanAction, setRamanBusy } from "@/lib/raman-bus";
import { useRamanContext } from "@/lib/raman-context";
import { CameraCapture } from "@/components/ask-raman/camera-capture";
import { OcrReview } from "@/components/ask-raman/ocr-review";
import { AnswerDocument } from "@/components/ask-raman/answer-document";
import {
  ASK_RAMAN_ACCEPT, compressImage, fileToDataUrl, isImage, isPdf, validateSize,
  SUBJECT_LABEL,
} from "@/lib/ask-raman-tools";
import { analyzeAskRamanMedia, type AnalyzeMediaResult } from "@/lib/ask-raman-media.functions";
import { ConversationWorkspaceHero } from "@/components/ask-raman/hero/ConversationWorkspaceHero";
import { EmptyCanvas, type ContinueItem } from "@/components/ask-raman/empty-canvas";
import { UniversalActionBar } from "@/components/ask-raman/universal-action-bar";
import { MessageFooter } from "@/components/ask-raman/message-footer";
import { InlineArtifact } from "@/components/ask-raman/inline-artifact";
import { ArtifactSidebar } from "@/components/ask-raman/artifact-sidebar";
import {
  type Artifact, type ArtifactKind, listArtifacts, deleteArtifact, updateArtifact,
} from "@/lib/ask-raman/artifacts";
import { generateArtifact } from "@/lib/ask-raman/generators";
import { addBookmark } from "@/lib/bookmarks";
import { buildIntelligence } from "@/lib/ask-raman/intelligence";
import { addConcepts, getMemory, patchMemory, pushTimeline, saveWorkspace, type ConversationMemory } from "@/lib/ask-raman/conversation-memory";
import { isWeak } from "@/lib/ask-raman/learning-memory";
import { ContextChips } from "@/components/ask-raman/intelligence/context-chips";
import { ConfidenceBadge } from "@/components/ask-raman/intelligence/confidence-badge";
import { SourcePanel } from "@/components/ask-raman/intelligence/source-panel";
import { RelatedConcepts } from "@/components/ask-raman/intelligence/related-concepts";
import { AdaptiveSuggestions } from "@/components/ask-raman/intelligence/adaptive-suggestions";
import { WeakConceptBanner } from "@/components/ask-raman/intelligence/weak-concept-banner";
import { UploadBanner } from "@/components/ask-raman/intelligence/upload-banner";
import { ConversationSummary } from "@/components/ask-raman/intelligence/conversation-summary";
import { LearningTimeline } from "@/components/ask-raman/intelligence/learning-timeline";
import { ConversationSearch } from "@/components/ask-raman/intelligence/conversation-search";
import { MemoryActions } from "@/components/ask-raman/intelligence/memory-actions";
import { ExplainAnswer } from "@/components/ask-raman/intelligence/explain-answer";
import {
  buildCoachSnapshot, checkMilestones, detectGaps, examAwareness, insights,
  markStudyActivity, motivation, nextStep, type Milestone,
} from "@/lib/ask-raman/coach";
import { SmartNextStep } from "@/components/ask-raman/coach/smart-next-step";
import { DifficultySwitch } from "@/components/ask-raman/coach/difficulty-switch";
import { LearningGap } from "@/components/ask-raman/coach/learning-gap";
import { RevisionCoach } from "@/components/ask-raman/coach/revision-coach";
import { ExamAwareness } from "@/components/ask-raman/coach/exam-awareness";
import { PersonalInsights } from "@/components/ask-raman/coach/personal-insights";
import { MotivationStrip } from "@/components/ask-raman/coach/motivation";
import { StudySessionMode } from "@/components/ask-raman/coach/study-session-mode";
import { SmartMilestoneToast } from "@/components/ask-raman/coach/smart-milestones";
import { SessionWrapUp } from "@/components/ask-raman/coach/session-wrap-up";
import type { StudySession } from "@/lib/ask-raman/study-session";
import { findByTitle as findLearningMemory } from "@/lib/ask-raman/learning-memory";
import { CoachPanelSkeleton, ThinkingShimmer } from "@/components/ask-raman/skeletons";
import { ShortcutsDialog } from "@/components/ask-raman/shortcuts-dialog";
import { trackRaman } from "@/lib/ask-raman/analytics";

// Lazy-load the collapsible Learning Coach panel — trims initial bundle.
const LearningCoachPanel = lazy(() =>
  import("@/components/ask-raman/coach/learning-coach-panel").then((m) => ({ default: m.LearningCoachPanel })),
);

const MODE_LS = "anusandhan.raman.mode.v1";

// Extend the persisted thread with a pinned flag without breaking the store.
type PinnedThread = DoubtThread & { pinned?: boolean };

export const Route = createFileRoute("/_authenticated/ask-raman")({
  head: () => ({
    meta: [
      { title: "Ask Raman — Anusandhan" },
      {
        name: "description",
        content:
          "Ask Raman anything — snap a photo, upload a worksheet, speak, or type. Get step-by-step, exam-ready explanations grounded in your syllabus.",
      },
      { property: "og:title", content: "Ask Raman — Anusandhan" },
      {
        property: "og:description",
        content:
          "Your always-on study companion. Ask by text, image, voice, or PDF and get grounded answers with citations.",
      },
    ],
  }),
  component: AskRaman,
});

const PLACEHOLDERS = [
  "Ask any question…",
  "Paste a problem…",
  "Describe your homework…",
  "Type a doubt from today's class…",
  "Snap a photo of the question…",
];

const SMART_CHIPS: { label: string; prompt: string }[] = [
  { label: "Explain simpler", prompt: "Explain that in simpler words, as if I'm hearing it for the first time." },
  { label: "Give an example", prompt: "Give one concrete example that makes this idea click." },
  { label: "Common mistakes", prompt: "What are the most common mistakes students make on this, and how do I avoid them?" },
  { label: "Quick recap", prompt: "Summarize the key points in 5 short bullets I can revise in a minute." },
  { label: "Practice this", prompt: "Give me 3 exam-style practice questions on this concept with quick answers." },
];

function AskRaman() {
  const [threads, setThreads] = useState<PinnedThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [mode, setMode] = useState<DoubtMode>("step");
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [streamingAnswer, setStreamingAnswer] = useState("");
  const [streamingCitations, setStreamingCitations] = useState<ChatCitation[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [listening, setListening] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [ocrOpen, setOcrOpen] = useState(false);
  const [ocrResult, setOcrResult] = useState<AnalyzeMediaResult | null>(null);
  const [ocrPreviewUrl, setOcrPreviewUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingDataUrl, setPendingDataUrl] = useState<string | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  const ctx = useRamanContext();
  const active = threads.find((t) => t.id === activeId) || null;
  const isEmpty = !active || active.messages.length === 0;

  // Learning artifacts for the active thread.
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [streamingArtifact, setStreamingArtifact] = useState<{ messageId: string; kind: ArtifactKind; text: string } | null>(null);
  const refreshArtifacts = useCallback((threadId: string | null) => {
    setArtifacts(threadId ? listArtifacts(threadId) : []);
  }, []);
  useEffect(() => { refreshArtifacts(activeId); }, [activeId, refreshArtifacts]);

  // Per-thread conversation memory (subject, concepts, timeline, workspace state).
  const [memory, setMemory] = useState<ConversationMemory | null>(null);
  useEffect(() => {
    if (!activeId) { setMemory(null); return; }
    setMemory(getMemory(activeId));
  }, [activeId]);
  const refreshMemory = useCallback(() => {
    if (activeId) setMemory(getMemory(activeId));
  }, [activeId]);
  const artifactsByMessage = useMemo(() => {
    const map = new Map<string, Partial<Record<ArtifactKind, Artifact>>>();
    for (const a of artifacts) {
      const bucket = map.get(a.messageId) ?? {};
      bucket[a.kind] = a;
      map.set(a.messageId, bucket);
    }
    return map;
  }, [artifacts]);

  // Coach snapshot — pure derivation from memory + artifacts + messages.
  const coachSnapshot = useMemo(() => buildCoachSnapshot({
    memory, artifacts, messages: active?.messages ?? [],
    subject: ctx.chapter?.stage, chapter: ctx.chapter?.label,
  }), [memory, artifacts, active?.messages, ctx.chapter?.stage, ctx.chapter?.label]);

  // Milestone celebrations — checked after activity, one toast at a time.
  const [milestone, setMilestone] = useState<Milestone | null>(null);
  useEffect(() => {
    const found = checkMilestones({
      memory, artifacts, messages: active?.messages ?? [],
      subject: ctx.chapter?.stage, chapter: ctx.chapter?.label,
    });
    if (found.length && !milestone) setMilestone(found[0]);
  }, [memory, artifacts, active?.messages, ctx.chapter?.stage, ctx.chapter?.label, milestone]);

  // Session wrap-up dialog.
  const [wrapSession, setWrapSession] = useState<StudySession | null>(null);

  useEffect(() => {
    const t = loadDoubts() as PinnedThread[];
    setThreads(t);
    if (t.length) setActiveId(t[0].id);
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(MODE_LS) as DoubtMode | null;
      if (saved) setMode(saved);
    }
  }, []);
  useEffect(() => { saveDoubts(threads); }, [threads]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [active?.messages.length, busy]);
  useEffect(() => { setRamanBusy(busy); }, [busy]);
  useEffect(() => {
    if (typeof window !== "undefined") localStorage.setItem(MODE_LS, mode);
  }, [mode]);
  useEffect(() => {
    const id = setInterval(() => setPlaceholderIdx((i) => (i + 1) % PLACEHOLDERS.length), 3500);
    return () => clearInterval(id);
  }, []);
  useEffect(() => { textareaRef.current?.focus(); }, [activeId]);

  const newThread = () => {
    const t: PinnedThread = {
      id: crypto.randomUUID(), title: "New question",
      messages: [], createdAt: Date.now(), updatedAt: Date.now(),
    };
    setThreads([t, ...threads]);
    setActiveId(t.id);
    setSidebarOpen(false);
    pushTimeline(t.id, { kind: "started", label: "Started a new question" });
    setTimeout(() => { refreshMemory(); textareaRef.current?.focus(); }, 0);
  };

  const removeThread = (id: string) => {
    const next = threads.filter((t) => t.id !== id);
    setThreads(next);
    if (activeId === id) setActiveId(next[0]?.id ?? null);
  };

  const togglePin = (id: string) => {
    setThreads((prev) => prev.map((t) => t.id === id ? { ...t, pinned: !t.pinned } : t));
  };

  const startRename = (t: PinnedThread) => {
    setRenamingId(t.id);
    setRenameValue(t.title);
  };
  const commitRename = () => {
    if (!renamingId) return;
    setThreads((prev) => prev.map((t) => t.id === renamingId ? { ...t, title: renameValue.trim() || t.title } : t));
    setRenamingId(null);
  };

  const send = useCallback(async (
    override?: string,
    extraFiles?: File[],
    attach?: { imageDataUrl?: string; ocr?: { subject?: string; subjectLabel?: string; confidence?: number; extractedText?: string } },
  ) => {
    if (busy) return;
    const text = override ?? input;
    const attachFiles = extraFiles ?? files;
    if (!text.trim() && attachFiles.length === 0) return;
    let cur = active;
    if (!cur) {
      cur = { id: crypto.randomUUID(), title: text.slice(0, 40) || "New question", messages: [], createdAt: Date.now(), updatedAt: Date.now() };
      setThreads((p) => [cur!, ...p]);
      setActiveId(cur.id);
    }
    const userMsg: DoubtMessage = {
      id: crypto.randomUUID(), role: "user", text, mode,
      attachments: attachFiles.map((f) => ({ name: f.name, type: f.type })),
      metadata: (attach?.imageDataUrl || attach?.ocr) ? { imageDataUrl: attach?.imageDataUrl, ocr: attach?.ocr } : null,
      createdAt: Date.now(),
    };
    setThreads((prev) => prev.map((t) => t.id === cur!.id
      ? { ...t, title: t.messages.length ? t.title : (text.slice(0, 40) || "New question"), messages: [...t.messages, userMsg], updatedAt: Date.now() }
      : t));
    const q = text;
    if (override == null) setInput("");
    if (!extraFiles) setFiles([]);
    setStreamingAnswer("");
    setStreamingCitations([]);
    setBusy(true);

    let answer = "";
    let capturedCitations: ChatCitation[] = [];
    try {
      const { supabase: sb } = await import("@/integrations/supabase/client");
      const { data: u } = await sb.auth.getUser();
      const uidUser = u.user?.id;
      const attachments: { bucket: string; path: string; name: string; mimeType: string }[] = [];
      if (uidUser) for (const f of attachFiles) {
        const path = `${uidUser}/ask-raman-${Date.now()}-${f.name}`;
        const { error } = await sb.storage.from("tutor-uploads").upload(path, f);
        if (!error) attachments.push({ bucket: "tutor-uploads", path, name: f.name, mimeType: f.type || "application/octet-stream" });
      }
      const prior: ChatTurn[] = cur.messages.slice(-10).map((m) => ({
        role: m.role,
        content: m.text,
      }));
      await streamChat({
        surface: "doubt",
        mode,
        messages: [
          ...prior,
          {
            role: "user",
            content: q || "(see attached material)",
            attachments: attachments.length ? attachments : undefined,
          },
        ],
      }, {
        onDelta: (delta) => {
          answer += delta;
          setStreamingAnswer((prev) => prev + delta);
        },
        onCitations: (citations) => {
          capturedCitations = citations;
          setStreamingCitations(citations);
        },
        onError: (err) => {
          if (!answer.trim()) answer = `Sorry — ${err.message}`;
        },
      });
    } catch (e: any) {
      answer = e?.message ? `Sorry — ${e.message}` : "Sorry — Raman couldn't answer this right now.";
    }
    const aiMsg: DoubtMessage = {
      id: crypto.randomUUID(), role: "assistant",
      text: answer || "Sorry — Raman couldn't answer this right now.",
      mode,
      metadata: capturedCitations.length > 0 ? { citations: capturedCitations } : null,
      createdAt: Date.now(),
    };
    setThreads((prev) => prev.map((t) => t.id === cur!.id
      ? { ...t, messages: [...t.messages, aiMsg], updatedAt: Date.now() }
      : t));
    setStreamingAnswer("");
    setBusy(false);
    // Persist memory: subject/chapter from Raman context, concepts extracted, upload timeline.
    try {
      const intel = buildIntelligence({
        message: aiMsg, question: q, attachments: attachFiles.length,
        subject: ctx.chapter?.stage, chapter: ctx.chapter?.label,
      });
      patchMemory(cur!.id, {
        subject: ctx.chapter?.stage,
        chapter: ctx.chapter?.label,
        attachments: (getMemory(cur!.id).attachments || 0) + attachFiles.length,
      });
      if (intel.related.length) addConcepts(cur!.id, intel.related);
      if (attachFiles.length) pushTimeline(cur!.id, { kind: "upload", label: `Uploaded ${attachFiles.length} file${attachFiles.length === 1 ? "" : "s"}` });
      if (intel.related[0]) pushTimeline(cur!.id, { kind: "concept", label: `Discussed ${intel.related[0]}` });
      refreshMemory();
      markStudyActivity();
    } catch { /* memory is best-effort */ }
    setTimeout(() => textareaRef.current?.focus(), 0);
    void (async () => {
      await recordLearningEvent({
        event_type: "doubt_solved",
        source: "ask-raman",
        subtopic: mode,
        metadata: { thread_id: cur!.id, attachments: attachFiles.length },
      });
      await syncMissionProgress();
    })();
  }, [active, busy, files, input, mode, ctx.chapter?.stage, ctx.chapter?.label, refreshMemory]);

  useEffect(() => onRamanAction(({ prompt }) => { void send(prompt); }), [send]);

  const analyzeAndReview = useCallback(async (raw: File) => {
    setAnalyzeError(null);
    const sizeErr = validateSize(raw);
    if (sizeErr) { setAnalyzeError(sizeErr); return; }
    setAnalyzing(true);
    try {
      const compressed = isImage(raw) && !isPdf(raw) ? await compressImage(raw) : raw;
      const dataUrl = await fileToDataUrl(compressed);
      const preview = URL.createObjectURL(compressed);
      if (ocrPreviewUrl) URL.revokeObjectURL(ocrPreviewUrl);
      setOcrPreviewUrl(preview);
      setPendingFile(compressed);
      setPendingDataUrl(isImage(compressed) ? dataUrl : null);
      const result = await analyzeAskRamanMedia({ data: { data_url: dataUrl, filename: compressed.name } });
      setOcrResult(result);
      setOcrOpen(true);
    } catch (e: any) {
      setAnalyzeError(e?.message ?? "Raman couldn't read that file. You can still send it as an attachment.");
      setFiles((p) => [...p, raw]);
    } finally {
      setAnalyzing(false);
    }
  }, [ocrPreviewUrl]);

  const confirmOcr = useCallback((text: string) => {
    setOcrOpen(false);
    const file = pendingFile;
    const dataUrl = pendingDataUrl;
    const subject = ocrResult?.subject;
    const subjectLabel = SUBJECT_LABEL[subject ?? "general"]?.label ?? "General";
    const confidence = ocrResult?.confidence;
    const extractedText = text.trim();
    setPendingFile(null);
    setPendingDataUrl(null);
    const prompt = extractedText || "Please help me with the attached file.";
    void send(prompt, file ? [file] : [], {
      imageDataUrl: dataUrl ?? undefined,
      ocr: { subject, subjectLabel, confidence, extractedText },
    });
  }, [pendingFile, pendingDataUrl, ocrResult]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleFileAdd = (list: FileList | null, autoSend = false) => {
    if (!list || !list.length) return;
    const arr = Array.from(list);
    if (autoSend) {
      // Route images/PDFs through OCR review so the student sees what Raman
      // read before the model answers. Anything else falls back to a direct send.
      const first = arr[0];
      if (first && (isImage(first) || isPdf(first))) {
        void analyzeAndReview(first);
        return;
      }
      const label = "Help me with this file.";
      void send(input.trim() || label, arr);
    } else {
      setFiles((p) => [...p, ...arr]);
      setTimeout(() => textareaRef.current?.focus(), 0);
    }
  };

  const startVoice = () => {
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      alert("Voice input isn't supported in this browser. Try Chrome or Edge.");
      return;
    }
    if (listening) { recognitionRef.current?.stop(); return; }
    const rec = new SR();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.continuous = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (ev: any) => {
      let text = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) text += ev.results[i][0].transcript;
      setInput(text);
    };
    recognitionRef.current = rec;
    rec.start();
  };

  // Dynamic suggestions
  const suggestions = useMemo(() => buildSuggestions(ctx, threads), [ctx, threads]);
  const groupedThreads = useMemo(() => groupThreads(threads, historyQuery), [threads, historyQuery]);

  const runSuggestion = (prompt: string) => {
    void send(prompt);
  };

  return (
    <AppShell>
      <PageCanvas>
        <div className="grid lg:grid-cols-[280px_1fr] gap-4 -mt-2">
          {/* Sidebar */}
          <aside className={`${sidebarOpen ? "fixed inset-0 z-40 bg-background p-4" : "hidden"} lg:relative lg:block lg:inset-auto lg:p-0`}
            aria-label="Ask Raman conversations">
            <div className="bg-card border border-border rounded-2xl p-3 h-full lg:max-h-[calc(100vh-7rem)] overflow-y-auto flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                  <HistoryIcon className="size-3.5" /> History
                </span>
                <button onClick={() => setSidebarOpen(false)} className="lg:hidden size-7 grid place-items-center rounded-full hover:bg-muted" aria-label="Close conversations"><X className="size-4" /></button>
              </div>
              <button onClick={newThread} className="w-full mb-3 px-3 py-2 rounded-xl bg-brand text-brand-foreground text-sm font-semibold flex items-center gap-2 justify-center">
                <Plus className="size-4" /> New question
              </button>
              <label className="relative mb-3 block">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                <input
                  type="search"
                  value={historyQuery}
                  onChange={(e) => setHistoryQuery(e.target.value)}
                  placeholder="Search history"
                  aria-label="Search conversation history"
                  className="w-full pl-8 pr-2 py-1.5 rounded-lg bg-muted text-xs outline-none focus:ring-2 focus:ring-brand"
                />
              </label>
              <div className="flex-1 space-y-3">
                {threads.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-6">Your questions will appear here.</p>
                )}
                {groupedThreads.map((g) => g.items.length > 0 && (
                  <div key={g.key}>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-1 mb-1 flex items-center gap-1">
                      {g.key === "Pinned" && <Pin className="size-3" />}
                      {g.key}
                    </div>
                    <div className="space-y-0.5">
                      {g.items.map((t) => (
                        <div key={t.id}
                          className={`group flex items-center gap-1 px-2 py-1.5 rounded-lg text-sm ${activeId === t.id ? "bg-brand-soft text-brand" : "hover:bg-muted"}`}>
                          {renamingId === t.id ? (
                            <>
                              <input
                                autoFocus
                                value={renameValue}
                                onChange={(e) => setRenameValue(e.target.value)}
                                onBlur={commitRename}
                                onKeyDown={(e) => { if (e.key === "Enter") commitRename(); if (e.key === "Escape") setRenamingId(null); }}
                                className="flex-1 min-w-0 bg-background border border-border rounded px-1.5 py-0.5 text-xs outline-none focus:ring-2 focus:ring-brand"
                                aria-label="Rename conversation"
                              />
                              <button onClick={commitRename} className="size-6 grid place-items-center rounded hover:bg-background" aria-label="Save name"><Check className="size-3" /></button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => { setActiveId(t.id); setSidebarOpen(false); }}
                                className="flex-1 min-w-0 flex items-center gap-2 text-left"
                                aria-label={`Open ${t.title}`}
                              >
                                <MessageSquare className="size-3.5 shrink-0" />
                                <span className="truncate">{t.title}</span>
                              </button>
                              <div className="flex items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                                <button onClick={() => togglePin(t.id)} className="size-6 grid place-items-center rounded hover:bg-background" aria-label={t.pinned ? "Unpin" : "Pin"}>
                                  {t.pinned ? <PinOff className="size-3" /> : <Pin className="size-3" />}
                                </button>
                                <button onClick={() => startRename(t)} className="size-6 grid place-items-center rounded hover:bg-background" aria-label="Rename"><Pencil className="size-3" /></button>
                                <button onClick={() => removeThread(t.id)} className="size-6 grid place-items-center rounded hover:bg-background" aria-label={`Delete ${t.title}`}><Trash2 className="size-3" /></button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                {threads.length > 0 && groupedThreads.every((g) => g.items.length === 0) && (
                  <p className="text-xs text-muted-foreground text-center py-4">No matches for "{historyQuery}".</p>
                )}
              </div>
              {/* Learning journey + search for the active thread */}
              {active && memory && (
                <div className="mt-4 space-y-3">
                  <ConversationSearch
                    messages={active.messages}
                    artifacts={artifacts}
                    concepts={memory.concepts}
                    onJump={(target) => {
                      if (target.kind === "message") {
                        document.getElementById(target.id)?.scrollIntoView({ behavior: "smooth", block: "center" });
                      } else if (target.kind === "artifact") {
                        document.getElementById(`artifact-${target.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                      } else {
                        void send(`Remind me — what was ${target.label} about?`);
                      }
                    }}
                  />
                  <LearningTimeline events={memory.timeline} />
                  <Suspense fallback={<CoachPanelSkeleton />}>
                    <LearningCoachPanel
                      snapshot={coachSnapshot}
                      onRevise={(title) => { trackRaman("coach_action_used", { action: "revise", title }); void send(`Give me a 5-minute revision of ${title}: 6 bullets + 3 rapid MCQs.`); }}
                      onWork={(title) => { trackRaman("coach_action_used", { action: "work", title }); void send(`Explain ${title} again from scratch at my level, then give me 3 practice questions.`); }}
                    />
                  </Suspense>
                  <StudySessionMode
                    topic={ctx.chapter?.label ?? memory.concepts[0]}
                    onPrompt={(p) => void send(p)}
                    onWrap={(s) => setWrapSession(s)}
                  />
                </div>
              )}
              {!active && (
                <div className="mt-4">
                  <Suspense fallback={<div className="h-24 rounded-2xl bg-muted/40 animate-pulse" aria-hidden />}>
                    <LearningCoachPanel snapshot={coachSnapshot} />
                  </Suspense>
                </div>
              )}
            </div>
          </aside>

          {/* Main */}
          <section className="min-w-0" aria-label="Ask Raman">
            <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 mb-6 sm:flex sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <button className="lg:hidden size-9 shrink-0 grid place-items-center rounded-full bg-muted transition hover:bg-muted/70" onClick={() => setSidebarOpen(true)} aria-label="Open history">
                  <HistoryIcon className="size-4" />
                </button>
                <div className="size-11 shrink-0 rounded-2xl bg-brand-soft text-brand grid place-items-center">
                  <Lightbulb className="size-5" />
                </div>
                <div className="min-w-0">
                  <h1 className="font-heading text-[22px] leading-tight font-semibold tracking-tight truncate">Ask Raman</h1>
                  <p className="text-[13px] text-muted-foreground truncate">Your calm study companion — snap, speak, or type.</p>
                </div>
              </div>
              <button onClick={newThread} className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-muted hover:bg-brand-soft hover:text-brand transition">
                <Plus className="size-3.5" /> New question
              </button>
            </header>

            {/* Conversation workspace hero — only when idle so it doesn't
                compete with an active answer document. */}
            {isEmpty && (
              <div className="mb-6">
                <ConversationWorkspaceHero
                  threadCount={threads.length}
                  lastConversationTitle={threads[0]?.title ?? null}
                  recentThreads={threads.slice(0, 6).map((t) => ({ id: t.id, title: t.title }))}
                  suggestions={suggestions.map((s) => ({ icon: s.icon, label: s.label, prompt: s.prompt }))}
                  onOpenThread={(id) => { setActiveId(id); setSidebarOpen(false); }}
                  onNewThread={newThread}
                  onPickSuggestion={runSuggestion}
                  onPhoto={() => setCameraOpen(true)}
                  onImage={() => imageInputRef.current?.click()}
                  onPdf={() => pdfInputRef.current?.click()}
                  onVoice={startVoice}
                  onType={() => textareaRef.current?.focus()}
                  onOpenHistory={() => setSidebarOpen(true)}
                  listening={listening}
                  busy={busy}
                />
              </div>
            )}

            {/* Answer modes — always visible, no horizontal scroll */}
            <div className="mb-4">
              <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">Answer style</div>
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Answer style">
                {DOUBT_MODES.map((m) => {
                  const selected = mode === m.id;
                  return (
                    <button key={m.id} onClick={() => setMode(m.id)}
                      role="tab"
                      aria-selected={selected}
                      title={m.desc}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12.5px] font-medium transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 ${selected ? "bg-foreground text-background shadow-sm" : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
                      <span aria-hidden>{m.icon}</span>{m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Conversation memory summary — visible whenever this thread has state. */}
            {!isEmpty && memory && (
              <ConversationSummary
                memory={memory}
                artifacts={artifacts}
                attachments={active!.messages.reduce((n, m) => n + (m.attachments?.length ?? 0), 0)}
              />
            )}

            {/* Reading surface — feels like a study document, not a chat log */}
            <div className="bg-card/40 border border-border/50 rounded-3xl px-4 sm:px-8 py-6 sm:py-8 min-h-[52vh] max-h-[68vh] overflow-y-auto space-y-8 scroll-smooth" aria-live="polite"
                 onScroll={(e) => { if (activeId) saveWorkspace(activeId, { scrollTop: e.currentTarget.scrollTop }); }}>

              {isEmpty ? (
                <EmptyCanvas
                  chapter={ctx.chapter?.label}
                  exam={ctx.exam?.name}
                  threads={threads.map((t) => ({
                    id: t.id,
                    title: t.title,
                    subject: ctx.chapter?.stage ?? null,
                    updatedAt: t.updatedAt || t.createdAt,
                    resourceCount: t.messages.filter((m) => m.role === "assistant").length,
                    pinned: t.pinned,
                  }))}
                  continueItems={buildContinueItems(threads, ctx)}
                  onPickPrompt={(p) => runSuggestion(p)}
                  onPickChip={(topic) => runSuggestion(`Explain ${topic} clearly with an example, then give one practice question.`)}
                  onOpenThread={(id) => { setActiveId(id); setSidebarOpen(false); }}
                  onPinThread={togglePin}
                  onRenameThread={(id, title) => setThreads((prev) => prev.map((t) => t.id === id ? { ...t, title } : t))}
                  onDeleteThread={removeThread}
                  onUploadClick={(kind) => {
                    if (kind === "camera") setCameraOpen(true);
                    else if (kind === "image" || kind === "paste") imageInputRef.current?.click();
                    else if (kind === "pdf" || kind === "doc") pdfInputRef.current?.click();
                  }}
                  onDropFiles={(fs) => handleFileAdd(toFileList(fs), true)}
                />
              ) : active!.messages.map((m, idx) => (
                <div id={m.id} key={m.id} className="animate-in fade-in duration-200">
                  {m.role === "user" ? (
                    <UserMessage message={m} />
                  ) : (() => {
                    const priorQ = findQuestionFor(active!.messages, m.id);
                    const intel = buildIntelligence({
                      message: m, question: priorQ, artifacts,
                      subject: ctx.chapter?.stage, chapter: ctx.chapter?.label,
                    });
                    const primaryConcept = intel.related[0] || ctx.chapter?.label;
                    const weak = primaryConcept ? isWeak(primaryConcept, ctx.chapter?.stage) : false;
                    const isLast = idx === active!.messages.length - 1;
                    return (
                    <div className="max-w-[760px] mx-auto">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/80 inline-flex items-center gap-1.5">
                          <Lightbulb className="size-3 text-brand" /> Raman
                          {m.mode && <span className="text-muted-foreground/60 normal-case tracking-normal font-normal">· {m.mode.replace(/-/g, " ")}</span>}
                        </div>
                        <ConfidenceBadge confidence={intel.confidence} reasoning={intel.reasoning} />
                        <ContextChips chips={intel.chips} />
                      </div>
                      <AnswerDocument
                        id={m.id}
                        text={m.text}
                        mode={m.mode}
                        onAction={(p) => void send(p)}
                        progress={isLast ? { mastery: 68, xp: 8, nextReview: "tomorrow" } : undefined}
                        footer={
                          <>
                            <SourcePanel sources={intel.sources} defaultOpen={false} />
                            {weak && primaryConcept && (
                              <WeakConceptBanner concept={primaryConcept} onGenerate={(kind) => void send(
                                kind === "mindmap" ? `Create a mind map for ${primaryConcept}.` :
                                kind === "flashcards" ? `Make 8 flashcards on ${primaryConcept}.` :
                                `Give me a 5-question quiz on ${primaryConcept}.`
                              )} />
                            )}
                            <ExplainAnswer
                              reasoning={intel.reasoning}
                              sourceCount={intel.sources.length}
                              contextSummary={[ctx.chapter?.stage, ctx.chapter?.label].filter(Boolean).join(" · ")}
                              related={intel.related}
                            />
                            <MessageFooter
                              answer={m.text}
                              question={priorQ}
                              onBookmark={() => {
                                try {
                                  addBookmark({
                                    kind: "chat",
                                    title: (priorQ || m.text).slice(0, 80) || "Ask Raman",
                                    preview: m.text.slice(0, 200),
                                  });
                                } catch { /* ignore */ }
                              }}
                              onRegenerate={() => { void send(priorQ ?? "Please answer that again with more detail."); }}
                              onContinue={() => textareaRef.current?.focus()}
                              onReact={() => undefined}
                            />
                            <UniversalActionBar
                              answer={m.text}
                              question={priorQ}
                              ctx={{
                                threadId: active!.id,
                                messageId: m.id,
                                subject: ctx.chapter?.stage,
                                chapter: ctx.chapter?.label,
                                concept: primaryConcept,
                              }}
                              existing={artifactsByMessage.get(m.id) ?? {}}
                              onCreated={(a) => {
                                setArtifacts((prev) => [a, ...prev.filter((x) => x.id !== a.id)]);
                                pushTimeline(active!.id, { kind: a.kind as any, label: `Generated ${a.kind}: ${a.title}` });
                                refreshMemory();
                              }}
                              onDeleted={(id) => setArtifacts((prev) => prev.filter((x) => x.id !== id))}
                              onOpen={(a) => {
                                const el = document.getElementById(`artifact-${a.id}`);
                                el?.scrollIntoView({ behavior: "smooth", block: "center" });
                              }}
                              onBookmark={() => {
                                try {
                                  addBookmark({
                                    kind: "chat",
                                    title: (priorQ || m.text).slice(0, 80) || "Ask Raman",
                                    preview: m.text.slice(0, 200),
                                  });
                                } catch { /* ignore */ }
                              }}
                            />
                            {primaryConcept && (
                              <MemoryActions
                                concept={primaryConcept}
                                summary={m.text.slice(0, 240)}
                                subject={ctx.chapter?.stage}
                                chapter={ctx.chapter?.label}
                                threadId={active!.id}
                                messageId={m.id}
                                onSaved={() => { pushTimeline(active!.id, { kind: "concept", label: `Saved ${primaryConcept} to Learning Memory` }); refreshMemory(); }}
                              />
                            )}
                            <RelatedConcepts
                              concepts={intel.related}
                              onOpen={(c) => void send(`Explain ${c} in the context of ${ctx.chapter?.label ?? "this topic"} with one worked example.`)}
                            />
                            {/* Inline artifacts for this message */}
                            {(artifacts.filter((a) => a.messageId === m.id)).map((a) => (
                              <div id={`artifact-${a.id}`} key={a.id}>
                                <InlineArtifact
                                  artifact={a}
                                  streaming={streamingArtifact?.messageId === m.id && streamingArtifact?.kind === a.kind}
                                  streamingText={streamingArtifact?.text}
                                  onRegenerate={async () => {
                                    setStreamingArtifact({ messageId: m.id, kind: a.kind, text: "" });
                                    try {
                                      const next = await generateArtifact(a.kind, {
                                        threadId: active!.id, messageId: m.id,
                                        answer: m.text, question: priorQ,
                                        subject: ctx.chapter?.stage, chapter: ctx.chapter?.label,
                                      }, {
                                        onDelta: (d) => setStreamingArtifact((prev) => prev ? { ...prev, text: prev.text + d } : prev),
                                      });
                                      deleteArtifact(a.id);
                                      setArtifacts((prev) => [next, ...prev.filter((x) => x.id !== a.id)]);
                                    } finally {
                                      setStreamingArtifact(null);
                                    }
                                  }}
                                  onDeleted={(id) => setArtifacts((prev) => prev.filter((x) => x.id !== id))}
                                />
                              </div>
                            ))}
                            {/* Adaptive follow-ups */}
                            {isLast && (
                              <AdaptiveSuggestions
                                suggestions={intel.followUps.length ? intel.followUps : SMART_CHIPS}
                                onPick={(p) => void send(p)}
                              />
                            )}
                            {/* Coach layer — only on the latest assistant reply */}
                            {isLast && (() => {
                              const step = nextStep({
                                memory, artifacts, messages: active!.messages,
                                subject: ctx.chapter?.stage, chapter: ctx.chapter?.label,
                                lastAnswer: m.text, lastConcept: primaryConcept,
                              });
                              const gaps = detectGaps(`${priorQ ?? ""} ${m.text}`);
                              const exam = examAwareness(`${priorQ ?? ""} ${m.text}`);
                              const memHit = primaryConcept ? findLearningMemory(primaryConcept, ctx.chapter?.stage) : null;
                              const dueForRevision = memHit && !memHit.weak
                                && memHit.strength >= 0.35
                                && (Date.now() - memHit.updatedAt) >= 2 * 86_400_000;
                              const insightItems = insights({
                                memory, artifacts, messages: active!.messages,
                                subject: ctx.chapter?.stage, chapter: ctx.chapter?.label,
                              });
                              const motiv = motivation({
                                memory, artifacts, messages: active!.messages,
                                subject: ctx.chapter?.stage, chapter: ctx.chapter?.label,
                              });
                              return (
                                <>
                                  {step && <SmartNextStep step={step} onPick={(p) => void send(p)} />}
                                  {gaps.length > 0 && <LearningGap gaps={gaps} onPick={(p) => void send(p)} />}
                                  {dueForRevision && primaryConcept && (
                                    <RevisionCoach topic={primaryConcept} onPick={(p) => void send(p)} />
                                  )}
                                  {exam && <ExamAwareness tags={exam.tags} note={exam.note} exam={ctx.exam?.name} />}
                                  <DifficultySwitch question={priorQ} onRegenerate={(p) => void send(p)} />
                                  {insightItems.length > 0 && (
                                    <div className="mt-3 rounded-2xl border border-border/60 bg-card/40 px-3 py-2.5">
                                      <div className="text-[10.5px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5">Your progress</div>
                                      <PersonalInsights items={insightItems} />
                                    </div>
                                  )}
                                  {motiv && <MotivationStrip message={motiv} />}
                                </>
                              );
                            })()}
                          </>
                        }
                      />
                    </div>
                    );
                  })()}
                </div>
              ))}
              {busy && (
                <div className="max-w-[760px] mx-auto animate-in fade-in duration-200">
                  <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/80 mb-2 inline-flex items-center gap-1.5">
                    <Lightbulb className="size-3 text-brand" /> Raman
                  </div>
                  {streamingAnswer ? (
                    <>
                      <InteractiveMessage
                        id="ask-raman-streaming"
                        text={streamingAnswer}
                        onAction={(p) => void send(p)}
                      />
                      {streamingCitations.length > 0 ? <CitationsPanel citations={streamingCitations} className="mt-3" /> : null}
                    </>
                  ) : (
                    <div className="flex items-center gap-2 text-[13px] text-muted-foreground" aria-label="Raman is thinking">
                      <span className="size-1.5 bg-brand rounded-full animate-pulse" />
                      <span className="size-1.5 bg-brand rounded-full animate-pulse [animation-delay:150ms]" />
                      <span className="size-1.5 bg-brand rounded-full animate-pulse [animation-delay:300ms]" />
                      <span className="ml-1">Thinking…</span>
                    </div>
                  )}
                </div>
              )}
              <div ref={bottomRef} />
            </div>


            {/* Contextual suggestion chips under composer */}
            {!isEmpty && suggestions.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Suggested questions">
                {suggestions.slice(0, 4).map((s) => (
                  <button
                    key={s.prompt}
                    onClick={() => runSuggestion(s.prompt)}
                    className="text-xs px-3 py-1.5 rounded-full bg-muted hover:bg-brand-soft hover:text-brand border border-transparent transition"
                  >
                    {s.icon} {s.label}
                  </button>
                ))}
              </div>
            )}

            {/* Awareness of already-uploaded material in this thread */}
            {active && (() => {
              const uploaded = active.messages.flatMap((m) => m.attachments ?? []);
              return uploaded.length ? <UploadBanner files={uploaded} /> : null;
            })()}

            {/* Composer — the hero */}
            <div className="mt-4 bg-card border border-border/70 rounded-3xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)] focus-within:border-brand/50 focus-within:shadow-[0_1px_2px_rgba(15,23,42,0.04),0_10px_28px_-10px_rgba(59,130,246,0.18)] transition">
              {files.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {files.map((f, i) => (
                    <span key={i} className="text-[11px] px-2.5 py-1 rounded-full bg-muted flex items-center gap-1.5">
                      <Paperclip className="size-3" /> {f.name}
                      <button onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`} className="ml-0.5 opacity-60 hover:opacity-100"><X className="size-3" /></button>
                    </span>
                  ))}
                </div>
              )}
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
                onPaste={(e) => {
                  const items = Array.from(e.clipboardData?.files ?? []);
                  if (items.length) { e.preventDefault(); handleFileAdd(e.clipboardData!.files); }
                }}
                rows={2}
                aria-label="Ask Raman a question"
                placeholder={PLACEHOLDERS[placeholderIdx]}
                className="w-full resize-none bg-transparent outline-none text-[15px] leading-relaxed placeholder:text-muted-foreground/70 min-h-[56px] max-h-40"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    className="h-9 px-2.5 inline-flex items-center gap-1.5 rounded-xl text-[12px] text-muted-foreground hover:bg-muted hover:text-foreground transition"
                    aria-label="Take a photo"
                    title="Take a photo"
                  >
                    <Camera className="size-4" /> <span className="hidden sm:inline">Photo</span>
                  </button>
                  <label className="h-9 px-2.5 inline-flex items-center gap-1.5 rounded-xl text-[12px] text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer" aria-label="Attach file" title="Attach image or PDF">
                    <Paperclip className="size-4" /> <span className="hidden sm:inline">Attach</span>
                    <input type="file" multiple className="hidden"
                      accept={ASK_RAMAN_ACCEPT}
                      onChange={(e) => handleFileAdd(e.target.files)} />
                  </label>
                  <button
                    type="button"
                    onClick={startVoice}
                    className={`h-9 px-2.5 inline-flex items-center gap-1.5 rounded-xl text-[12px] transition ${listening ? "bg-red-50 text-red-600 dark:bg-red-500/10" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                    aria-label={listening ? "Stop voice input" : "Start voice input"}
                    aria-pressed={listening}
                    title="Voice input"
                  >
                    <Mic className={`size-4 ${listening ? "animate-pulse" : ""}`} /> <span className="hidden sm:inline">{listening ? "Listening" : "Voice"}</span>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline text-[11px] text-muted-foreground">Enter to send · Shift + Enter for a new line</span>
                  <button onClick={() => void send()} disabled={busy || (!input.trim() && files.length === 0)}
                    aria-label="Send question to Raman"
                    className="h-10 px-4 inline-flex items-center gap-1.5 rounded-xl bg-brand text-brand-foreground text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-110 transition">
                    <Send className="size-4" /> Ask
                  </button>
                </div>
              </div>
            </div>

            {/* Hidden inputs for hero action tiles */}
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden"
              onChange={(e) => { handleFileAdd(e.target.files, true); e.target.value = ""; }} />
            <input ref={imageInputRef} type="file" accept={ASK_RAMAN_ACCEPT} multiple className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void analyzeAndReview(f);
                e.target.value = "";
              }} />
            <input ref={pdfInputRef} type="file" accept="application/pdf,.pdf" multiple className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void analyzeAndReview(f);
                e.target.value = "";
              }} />

            {/* Analyzing / error banners */}
            {analyzing && (
              <div className="fixed inset-x-0 bottom-4 mx-auto max-w-sm bg-card border border-border rounded-full px-4 py-2 text-xs shadow-lg flex items-center gap-2 z-40" role="status">
                <span className="size-2 rounded-full bg-brand animate-pulse" />
                Reading your file…
              </div>
            )}
            {analyzeError && !analyzing && (
              <div role="alert" className="mt-2 text-xs px-3 py-2 rounded-lg bg-amber-500/10 text-amber-800 dark:text-amber-200 border border-amber-500/30">
                {analyzeError}
                <button onClick={() => setAnalyzeError(null)} className="ml-2 underline" aria-label="Dismiss">Dismiss</button>
              </div>
            )}
          </section>
        </div>
      </PageCanvas>

      <CameraCapture
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => { setCameraOpen(false); void analyzeAndReview(file); }}
      />
      <OcrReview
        open={ocrOpen}
        result={ocrResult}
        previewUrl={ocrPreviewUrl}
        onClose={() => { setOcrOpen(false); setPendingFile(null); }}
        onConfirm={confirmOcr}
      />
      {milestone && <SmartMilestoneToast milestone={milestone} onClose={() => setMilestone(null)} />}
      {wrapSession && (
        <SessionWrapUp
          session={wrapSession}
          snapshot={coachSnapshot}
          concepts={memory?.concepts ?? []}
          resources={artifacts.map((a) => a.title)}
          onExport={async () => {
            if (!active) { setWrapSession(null); return; }
            const last = [...active.messages].reverse().find((m) => m.role === "assistant");
            try {
              const a = await generateArtifact("notes", {
                threadId: active.id,
                messageId: last?.id ?? active.messages[active.messages.length - 1]?.id ?? active.id,
                answer: last?.text ?? "Session summary",
                question: `Wrap-up of ${wrapSession.durationMin}-minute session on ${wrapSession.topic ?? "study"}`,
                subject: ctx.chapter?.stage,
                chapter: ctx.chapter?.label,
              });
              setArtifacts((prev) => [a, ...prev.filter((x) => x.id !== a.id)]);
              pushTimeline(active.id, { kind: "summary", label: `Exported session summary` });
              refreshMemory();
            } catch { /* export is best-effort */ }
            setWrapSession(null);
          }}
          onClose={() => setWrapSession(null)}
        />
      )}
    </AppShell>
  );
}

function toFileList(files: File[]): FileList {
  const dt = new DataTransfer();
  for (const f of files) dt.items.add(f);
  return dt.files;
}

function buildContinueItems(threads: PinnedThread[], ctx: ReturnType<typeof useRamanContext>): ContinueItem[] {
  const out: ContinueItem[] = [];
  const subject = ctx.chapter?.stage ?? ctx.exam?.name ?? "Study";
  for (const t of threads.slice(0, 4)) {
    if (!t.messages.length) continue;
    const progress = Math.min(100, 20 + t.messages.length * 12);
    out.push({
      id: t.id,
      topic: t.title,
      subject,
      lastOpened: new Date(t.updatedAt || t.createdAt).toLocaleDateString(),
      progress,
      prompt: `Continue where we left off on: ${t.title}`,
    });
  }
  return out;
}



// Given a message list and an assistant message id, return the text of the
// user question that immediately precedes it (used for note titles / bookmarks).
function findQuestionFor(messages: DoubtMessage[], assistantId: string): string | undefined {
  const i = messages.findIndex((m) => m.id === assistantId);
  if (i <= 0) return undefined;
  for (let j = i - 1; j >= 0; j--) if (messages[j].role === "user") return messages[j].text;
  return undefined;
}

/* ---------------- User Message (light, right-aligned, with image + OCR) ---------------- */

function UserMessage({ message }: { message: DoubtMessage }) {
  const img = message.metadata?.imageDataUrl;
  const ocr = message.metadata?.ocr;
  const [showOcr, setShowOcr] = useState(false);
  const confidencePct = ocr?.confidence != null ? Math.round(ocr.confidence * 100) : null;
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] sm:max-w-[70%] space-y-2">
        {img && (
          <div className="rounded-2xl overflow-hidden border border-border/60 bg-card">
            <img src={img} alt="Uploaded question" className="block w-full max-h-72 object-contain bg-muted/30" />
            {(ocr?.subjectLabel || confidencePct != null) && (
              <div className="flex items-center gap-2 px-3 py-2 text-[11.5px] text-muted-foreground border-t border-border/50 bg-card">
                {ocr?.subjectLabel && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-soft text-brand font-medium">
                    {ocr.subjectLabel}
                  </span>
                )}
                {confidencePct != null && (
                  <span className="tabular-nums">Read with {confidencePct}% confidence</span>
                )}
                {ocr?.extractedText && (
                  <button
                    type="button"
                    onClick={() => setShowOcr((v) => !v)}
                    className="ml-auto text-brand hover:underline"
                    aria-expanded={showOcr}
                  >
                    {showOcr ? "Hide" : "View"} extracted text
                  </button>
                )}
              </div>
            )}
            {showOcr && ocr?.extractedText && (
              <div className="px-3 py-2 border-t border-border/50 bg-muted/30 text-[12.5px] whitespace-pre-wrap font-mono text-foreground/90">
                {ocr.extractedText}
              </div>
            )}
          </div>
        )}
        {message.attachments && message.attachments.length > 0 && !img && (
          <div className="flex flex-wrap gap-1.5 justify-end">
            {message.attachments.map((a, i) => (
              <span key={i} className="text-[10.5px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">📎 {a.name}</span>
            ))}
          </div>
        )}
        {message.text && (
          <div className="rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed bg-muted/70 text-foreground whitespace-pre-wrap">
            {message.text}
          </div>
        )}
      </div>
    </div>
  );
}


type TileProps = {
  onPhoto: () => void;
  onImage: () => void;
  onPdf: () => void;
  onVoice: () => void;
  onType: () => void;
  listening: boolean;
};

function ActionTiles({ onPhoto, onImage, onPdf, onVoice, onType, listening }: TileProps) {
  const tiles = [
    { key: "photo", label: "Take Photo",     icon: Camera,    hint: "Snap a question",    onClick: onPhoto },
    { key: "image", label: "Upload Image",   icon: ImagePlus, hint: "JPG or PNG",         onClick: onImage },
    { key: "pdf",   label: "Upload PDF",     icon: FileText,  hint: "Worksheet or notes", onClick: onPdf },
    { key: "voice", label: listening ? "Listening…" : "Ask by Voice", icon: Mic, hint: "Speak your doubt", onClick: onVoice },
    { key: "type",  label: "Type Question",  icon: Keyboard,  hint: "Write it out",       onClick: onType },
  ];
  return (
    <div className="mb-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
      {tiles.map((t) => {
        const Icon = t.icon;
        const active = t.key === "voice" && listening;
        return (
          <button
            key={t.key}
            onClick={t.onClick}
            className={`group text-left bg-card border rounded-2xl p-3.5 transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 ${active ? "border-red-300 bg-red-50 dark:bg-red-500/5" : "border-border/70 hover:border-brand/40 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_-14px_rgba(15,23,42,0.25)]"}`}
          >
            <div className={`size-9 rounded-xl grid place-items-center mb-2.5 transition ${active ? "bg-red-100 text-red-600 dark:bg-red-500/15" : "bg-brand-soft text-brand group-hover:scale-[1.04]"}`}>
              <Icon className="size-[18px]" />
            </div>
            <div className="font-semibold text-[13.5px] leading-tight text-foreground">{t.label}</div>
            <div className="text-[11.5px] text-muted-foreground mt-1">{t.hint}</div>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Empty State ---------------- */

type Difficulty = "Easy" | "Medium" | "Hard";
type Suggestion = { icon: string; label: string; prompt: string; hint?: string; time?: string; difficulty?: Difficulty };

function EmptyState({
  suggestions,
  onSuggest,
  chapter,
  exam,
}: {
  suggestions: Suggestion[];
  onSuggest: (prompt: string) => void;
  chapter?: string;
  exam?: string;
}) {
  return (
    <div className="py-6">
      <div className="text-center mb-7">
        <div className="size-14 mx-auto rounded-2xl bg-brand-soft text-brand grid place-items-center mb-3">
          <Sparkles className="size-6" />
        </div>
        <h2 className="font-heading text-[22px] font-semibold tracking-tight">What would you like to learn?</h2>
        <p className="text-[13px] text-muted-foreground mt-1.5">
          {chapter ? <>Continuing <span className="font-semibold text-foreground">{chapter}</span>{exam ? <> · {exam}</> : null}</> : "Pick an action above, or try one of these."}
        </p>
      </div>
      <div className="max-w-3xl mx-auto">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-1.5">
          <Lightbulb className="size-3" /> Suggested for you
        </div>
        <div className="grid sm:grid-cols-2 gap-2.5">
          {suggestions.map((s) => {
            const diffTone =
              s.difficulty === "Hard" ? "bg-rose-50 text-rose-600 dark:bg-rose-500/10"
              : s.difficulty === "Medium" ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10"
              : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10";
            return (
              <button
                key={s.prompt}
                onClick={() => onSuggest(s.prompt)}
                className="group text-left bg-card border border-border/70 rounded-2xl p-4 hover:border-brand/40 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-16px_rgba(15,23,42,0.28)] transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              >
                <div className="flex items-start gap-3">
                  <div className="size-10 shrink-0 rounded-xl bg-muted/70 grid place-items-center text-lg">{s.icon}</div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[14px] leading-snug text-foreground line-clamp-2">{s.label}</div>
                    {s.hint && <div className="text-[12px] text-muted-foreground mt-1 line-clamp-1">{s.hint}</div>}
                    <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                      {s.difficulty && <span className={`text-[10.5px] font-medium px-2 py-0.5 rounded-full ${diffTone}`}>{s.difficulty}</span>}
                      {s.time && <span className="text-[10.5px] text-muted-foreground px-2 py-0.5 rounded-full bg-muted/60">⏱ {s.time}</span>}
                    </div>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground/60 group-hover:text-brand group-hover:translate-x-0.5 transition shrink-0" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Suggestions & History helpers ---------------- */

function buildSuggestions(ctx: ReturnType<typeof useRamanContext>, threads: PinnedThread[]): Suggestion[] {
  const out: Suggestion[] = [];
  const chapter = ctx.chapter?.label;
  const subject = ctx.chapter?.stage;
  const exam = ctx.exam?.name;

  if (threads[0]?.messages.length) {
    out.push({ icon: "↩️", label: `Continue: ${threads[0].title}`, prompt: `Continue where we left off on: ${threads[0].title}`, hint: "Pick up where you left off", time: "1 min", difficulty: "Easy" });
  }
  if (chapter) {
    out.push({ icon: "📘", label: `Key concept from ${chapter}`, prompt: `Explain the most important concept from ${chapter} with an example.`, hint: "With a clear example", time: "2 min", difficulty: "Easy" });
    out.push({ icon: "🧪", label: `Practice problem on ${chapter}`, prompt: `Give me one practice problem on ${chapter} with a step-by-step solution.`, hint: "Step-by-step solution", time: "5 min", difficulty: "Medium" });
    out.push({ icon: "📝", label: `Quick revision of ${chapter}`, prompt: `Revise ${chapter} in 5 bullet points I can remember before an exam.`, hint: "5 bullet-point recap", time: "3 min", difficulty: "Easy" });
  }
  if (subject) {
    out.push({ icon: "📐", label: `Formula sheet for ${subject}`, prompt: `Give me a formula sheet for ${subject} organised by topic.`, hint: "Organised by topic", time: "2 min", difficulty: "Easy" });
  }
  if (exam) {
    out.push({ icon: "🎯", label: `Common ${exam} mistakes`, prompt: `What are common mistakes students make on ${chapter ?? "this topic"} in ${exam}?`, hint: "Avoid the usual traps", time: "3 min", difficulty: "Medium" });
  }

  // Universal fallbacks — always clickable, never dead
  const fallback: Suggestion[] = [
    { icon: "∫",  label: "Solve ∫x² sin(x) dx",        prompt: "Solve ∫x² sin(x) dx step-by-step.",                                    hint: "Integration by parts",     time: "4 min", difficulty: "Hard" },
    { icon: "🌤️", label: "Why is the sky blue?",        prompt: "Why is the sky blue? Explain simply.",                                 hint: "Rayleigh scattering, plain", time: "2 min", difficulty: "Easy" },
    { icon: "🌱", label: "Explain photosynthesis",      prompt: "Explain photosynthesis simply for a school student.",                  hint: "Simple explanation",       time: "2 min", difficulty: "Easy" },
    { icon: "⚖️", label: "Newton's Third Law",          prompt: "Explain Newton's Third Law in exam-answer format with marking scheme.", hint: "Exam-answer format",       time: "3 min", difficulty: "Medium" },
  ];
  for (const f of fallback) {
    if (out.length >= 6) break;
    if (!out.some((x) => x.prompt === f.prompt)) out.push(f);
  }
  return out.slice(0, 6);
}

function groupThreads(threads: PinnedThread[], query: string) {
  const q = query.trim().toLowerCase();
  const filtered = q ? threads.filter((t) =>
    t.title.toLowerCase().includes(q) ||
    t.messages.some((m) => m.text.toLowerCase().includes(q))
  ) : threads;

  const now = Date.now();
  const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
  const startOfYesterday = new Date(startOfToday); startOfYesterday.setDate(startOfYesterday.getDate() - 1);
  const startOf7d = new Date(startOfToday); startOf7d.setDate(startOf7d.getDate() - 7);

  const pinned: PinnedThread[] = [];
  const today: PinnedThread[] = [];
  const yesterday: PinnedThread[] = [];
  const week: PinnedThread[] = [];
  const earlier: PinnedThread[] = [];

  for (const t of filtered) {
    if (t.pinned) { pinned.push(t); continue; }
    const u = t.updatedAt || t.createdAt;
    if (u >= startOfToday.getTime()) today.push(t);
    else if (u >= startOfYesterday.getTime()) yesterday.push(t);
    else if (u >= startOf7d.getTime()) week.push(t);
    else earlier.push(t);
  }
  const sortRecent = (a: PinnedThread, b: PinnedThread) => (b.updatedAt || 0) - (a.updatedAt || 0);
  void now;
  return [
    { key: "Pinned",   items: pinned.sort(sortRecent) },
    { key: "Today",    items: today.sort(sortRecent) },
    { key: "Yesterday", items: yesterday.sort(sortRecent) },
    { key: "This week", items: week.sort(sortRecent) },
    { key: "Earlier",  items: earlier.sort(sortRecent) },
  ];
}
