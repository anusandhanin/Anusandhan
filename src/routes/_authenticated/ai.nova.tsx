import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { loadGame, xpForLevel, levelForXp, type GameState } from "@/lib/gamification";
import {
  Sparkles,
  Send,
  Plus,
  MessageSquare,
  Bot,
  Trash2,
  Copy,
  RefreshCw,
  Paperclip,
  Image as ImageIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Check,
  FileText,
  X,
  UploadCloud,
  Menu,
  Search,
  Pin,
  PinOff,
  Pencil,
  Folder,
  FolderPlus,
  ChevronDown,
  ChevronRight,
  Mic,
  Sun,
  Moon,
  MoreHorizontal,
  Zap,
  Flame,
  Trophy,
  Target,
  Star,
  BookOpenCheck,
  Layers,
  Network,
  Circle,
  CheckCircle2,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { MarkdownView } from "@/components/ai/markdown-view";
import { CitationsPanel } from "@/components/ai/citations-panel";
import { PyqInsightPanel } from "@/components/ai/pyq-insight-panel";
import { InteractiveMessage } from "@/components/ai/interactive-message";
import { RamanContinueCard, pickRecommended, deriveTopic } from "@/components/ai/shared/raman-continue-card";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { supabase } from "@/integrations/supabase/client";
import {
  recordLearningEvent,
  bumpChallengeProgress,
  syncMissionProgress,
} from "@/lib/learning-engine";
import { toast } from "sonner";
import { onRamanAction, setRamanBusy } from "@/lib/raman-bus";
import {
  THINKING_MESSAGES,
  READING_MESSAGES,
  UPLOAD_MESSAGES,
  LONG_REQUEST_LINES,
  friendlyError,
  pickEncouragement,
  useElapsedSeconds,
  useRotatingMessage,
} from "@/lib/ai-microcopy";

export const Route = createFileRoute("/_authenticated/ai/nova")({
  head: () => ({
    meta: [
      { title: "Raman AI Tutor — Anusandhan" },
      {
        name: "description",
        content: "Chat with Raman, your AI learning companion for any subject.",
      },
    ],
  }),
  component: NovaTutor,
});

type Attachment = { name: string; path: string; type: string; size: number };
type Msg = {
  id: string;
  role: string;
  content: string;
  created_at: string;
  attachments?: Attachment[] | null;
  metadata?: {
    citations?: import("@/lib/ai-client").ChatCitation[];
    pyq_insight?: import("@/lib/ai-client").PyqInsight;
  } | null;
};
type Session = { id: string; title: string; updated_at: string; created_at: string };

const SUGGESTED = [
  {
    title: "Explain a concept",
    subtitle: "Break it down step by step",
    icon: "📘",
    prompt: "Explain the concept of ",
    tint: "from-blue-500/15 to-blue-500/5",
    ring: "hover:border-blue-400/60",
    dot: "bg-blue-500",
  },
  {
    title: "Summarize this PDF",
    subtitle: "Pull out the key ideas",
    icon: "📄",
    prompt: "Summarize this PDF: ",
    tint: "from-cyan-500/15 to-cyan-500/5",
    ring: "hover:border-cyan-400/60",
    dot: "bg-cyan-500",
  },
  {
    title: "Solve a math problem",
    subtitle: "Show every working step",
    icon: "➗",
    prompt: "Solve this problem: ",
    tint: "from-sky-500/15 to-sky-500/5",
    ring: "hover:border-sky-400/60",
    dot: "bg-sky-500",
  },
  {
    title: "Practice questions",
    subtitle: "Test what you've learned",
    icon: "🎯",
    prompt: "Give me practice questions on ",
    tint: "from-rose-500/15 to-rose-500/5",
    ring: "hover:border-rose-400/60",
    dot: "bg-rose-500",
  },
  {
    title: "Generate notes",
    subtitle: "Crisp, structured study notes",
    icon: "📝",
    prompt: "Generate study notes on ",
    tint: "from-violet-500/15 to-violet-500/5",
    ring: "hover:border-violet-400/60",
    dot: "bg-violet-500",
  },
  {
    title: "Quiz me",
    subtitle: "MCQs with answers",
    icon: "🧠",
    prompt: "Create 5 quiz questions on ",
    tint: "from-pink-500/15 to-pink-500/5",
    ring: "hover:border-pink-400/60",
    dot: "bg-pink-500",
  },
  {
    title: "Create flashcards",
    subtitle: "Spaced-repetition ready",
    icon: "🗂",
    prompt: "Create flashcards on ",
    tint: "from-orange-500/15 to-orange-500/5",
    ring: "hover:border-orange-400/60",
    dot: "bg-orange-500",
  },
  {
    title: "Generate a mind map",
    subtitle: "Visualize the topic",
    icon: "🗺",
    prompt: "Generate a mind map for ",
    tint: "from-emerald-500/15 to-emerald-500/5",
    ring: "hover:border-emerald-400/60",
    dot: "bg-emerald-500",
  },
  {
    title: "Create an infographic",
    subtitle: "One-glance summary",
    icon: "📊",
    prompt: "Create an infographic about ",
    tint: "from-teal-500/15 to-teal-500/5",
    ring: "hover:border-teal-400/60",
    dot: "bg-teal-500",
  },
  {
    title: "Build a study plan",
    subtitle: "Day-by-day schedule",
    icon: "📅",
    prompt: "Build a study plan for ",
    tint: "from-green-500/15 to-green-500/5",
    ring: "hover:border-green-400/60",
    dot: "bg-green-500",
  },
];

const SUBJECT_SUGGESTIONS = [
  "Physics",
  "Chemistry",
  "Mathematics",
  "Programming",
  "SSC",
  "UPSC",
  "JEE",
  "NEET",
];

const IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const DOC_TYPES = ["application/pdf"];

const LS_META = "raman-chat-meta-v1"; // { pinned: string[], folders: {id,name}[], sessionFolder: {sid:fid} }

type ChatMeta = {
  pinned: string[];
  folders: { id: string; name: string }[];
  sessionFolder: Record<string, string>;
  expandedFolders: Record<string, boolean>;
};

const defaultMeta: ChatMeta = { pinned: [], folders: [], sessionFolder: {}, expandedFolders: {} };

function normalizeMime(name: string, type?: string | null) {
  const lower = name.toLowerCase();
  if (type === "image/jpg") return "image/jpeg";
  if (type && type !== "application/octet-stream") return type;
  if (/\.pdf$/i.test(lower)) return "application/pdf";
  if (/\.jpe?g$/i.test(lower)) return "image/jpeg";
  if (/\.png$/i.test(lower)) return "image/png";
  if (/\.webp$/i.test(lower)) return "image/webp";
  return type || "application/octet-stream";
}

function isRetryableAIError(code: string) {
  return ["network", "timeout", "rate_limited", "upstream", "unknown"].includes(code);
}

function loadMeta(): ChatMeta {
  if (typeof window === "undefined") return defaultMeta;
  try {
    const raw = localStorage.getItem(LS_META);
    if (!raw) return defaultMeta;
    return { ...defaultMeta, ...JSON.parse(raw) };
  } catch {
    return defaultMeta;
  }
}
function saveMeta(m: ChatMeta) {
  try {
    localStorage.setItem(LS_META, JSON.stringify(m));
  } catch {
    /* noop */
  }
}

export function NovaTutor() {
  const { user } = useAuth();
  const { theme, toggle: toggleTheme } = useTheme();
  const qc = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [pendingFiles, setPendingFiles] = useState<Attachment[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [streamingText, setStreamingText] = useState<string>("");
  const [streamingCitations, setStreamingCitations] = useState<import("@/lib/ai-client").ChatCitation[]>([]);
  const capturedCitesRef = useRef<import("@/lib/ai-client").ChatCitation[]>([]);
  const [streamingPyq, setStreamingPyq] = useState<import("@/lib/ai-client").PyqInsight | null>(null);
  const capturedPyqRef = useRef<import("@/lib/ai-client").PyqInsight | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ name: string; pct: number } | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [meta, setMeta] = useState<ChatMeta>(loadMeta);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [isReading, setIsReading] = useState(false);
  const [game, setGame] = useState<GameState | null>(null);
  const [dailyGoalDone, setDailyGoalDone] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setGame(loadGame());
    try {
      const raw = localStorage.getItem("raman-daily-goal-v1");
      if (raw) setDailyGoalDone(JSON.parse(raw));
    } catch {
      /* noop */
    }
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("raman-daily-goal-v1", JSON.stringify(dailyGoalDone));
    } catch {
      /* noop */
    }
  }, [dailyGoalDone]);
  const todayKey = new Date().toISOString().slice(0, 10);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);
  const recognitionRef = useRef<{ stop: () => void; start: () => void; abort: () => void } | null>(
    null,
  );
  const voiceBaseRef = useRef("");

  useEffect(() => saveMeta(meta), [meta]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const SR =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .webkitSpeechRecognition;
    setVoiceSupported(!!SR);
    return () => recognitionRef.current?.abort?.();
  }, []);

  const toggleVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      return;
    }
    const W = window as unknown as {
      SpeechRecognition?: new () => unknown;
      webkitSpeechRecognition?: new () => unknown;
    };
    const Ctor = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!Ctor) {
      toast.error("Voice input is not supported in this browser.");
      return;
    }
    try {
      const rec = new Ctor() as {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: (e: {
          resultIndex: number;
          results: { isFinal: boolean; 0: { transcript: string } }[];
        }) => void;
        onerror: (e: { error: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
        abort: () => void;
      };
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = navigator.language || "en-US";
      voiceBaseRef.current = draft ? draft + (draft.endsWith(" ") ? "" : " ") : "";
      rec.onresult = (e) => {
        let interim = "";
        let finalText = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) finalText += r[0].transcript;
          else interim += r[0].transcript;
        }
        if (finalText) voiceBaseRef.current += finalText + " ";
        setDraft(voiceBaseRef.current + interim);
      };
      rec.onerror = (e) => {
        if (e.error === "not-allowed") toast.error("Microphone permission denied.");
        else if (e.error !== "aborted" && e.error !== "no-speech")
          toast.error("Voice input error.");
        setIsListening(false);
      };
      rec.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        textareaRef.current?.focus();
      };
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      toast.error("Could not start voice input.");
    }
  };

  const { data: sessions = [] } = useQuery({
    queryKey: ["nova-sessions", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_tutor_sessions")
        .select("*")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data as Session[];
    },
  });

  useEffect(() => {
    if (!activeId && sessions.length) setActiveId(sessions[0].id);
  }, [sessions, activeId]);

  const { data: messages = [] } = useQuery({
    queryKey: ["nova-messages", activeId],
    enabled: !!activeId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_tutor_messages")
        .select("*")
        .eq("session_id", activeId!)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as Msg[];
    },
  });

  // Only auto-scroll when the user is already near the bottom, so we never
  // steal scroll from someone reading an earlier reply mid-stream.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom < 160) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages, streamingText]);


  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 200) + "px";
  }, [draft]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, [activeId]);

  // Close action menu on outside click
  useEffect(() => {
    if (!menuOpenId) return;
    const onClick = () => setMenuOpenId(null);
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, [menuOpenId]);

  const newSession = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from("ai_tutor_sessions")
        .insert({ user_id: user!.id, title: "Untitled chat" })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (s) => {
      setActiveId(s.id);
      setMobileSidebarOpen(false);
      qc.invalidateQueries({ queryKey: ["nova-sessions"] });
    },
  });

  const deleteSession = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("ai_tutor_sessions").delete().eq("id", id);
      return id;
    },
    onSuccess: (id) => {
      setMeta((m) => {
        const sf = { ...m.sessionFolder };
        delete sf[id];
        return { ...m, pinned: m.pinned.filter((x) => x !== id), sessionFolder: sf };
      });
      if (activeId === id) setActiveId(null);
      qc.invalidateQueries({ queryKey: ["nova-sessions"] });
    },
  });

  const renameSession = useMutation({
    mutationFn: async ({ id, title }: { id: string; title: string }) => {
      await supabase.from("ai_tutor_sessions").update({ title }).eq("id", id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["nova-sessions"] }),
  });

  const runAIStream = useCallback(
    async (
      history: { role: "user" | "assistant"; content: string; attachments?: Attachment[] }[],
    ) => {
      setStreamingText("");
      setStreamingCitations([]);
      capturedCitesRef.current = [];
      setStreamingPyq(null);
      capturedPyqRef.current = null;
      setRetryAttempt(0);
      const hasAttachments = history.some((h) => (h.attachments?.length ?? 0) > 0);
      setIsReading(hasAttachments);
      let acc = "";
      const errBox: { current: { code: string; message: string } | null } = { current: null };

      const { streamChat } = await import("@/lib/ai-client");
      const payload = history.map((m) => ({
        role: m.role,
        content: m.content,
        attachments: (m.attachments ?? []).map((a) => ({
          bucket: "tutor-uploads",
          path: a.path,
          name: a.name,
          mimeType: normalizeMime(a.name, a.type),
        })),
      }));

      const MAX_ATTEMPTS = 3;
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        errBox.current = null;
        acc = "";
        setRetryAttempt(attempt);
        setStreamingText("");
        await streamChat(
          { surface: "tutor", messages: payload },
          {
            onDelta: (t) => {
              acc += t;
              if (acc) setIsReading(false);
              setStreamingText(acc);
            },
            onCitations: (cites) => {
              capturedCitesRef.current = cites;
              setStreamingCitations(cites);
            },
            onPyqInsight: (insight) => {
              capturedPyqRef.current = insight;
              setStreamingPyq(insight);
            },
            onError: (e) => {
              errBox.current = e;
            },
          },
        );
        const currentErr = errBox.current as { code: string; message: string } | null;
        if (!currentErr || acc) break;
        if (!isRetryableAIError(currentErr.code) || attempt === MAX_ATTEMPTS - 1) break;
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
      }
      setIsReading(false);
      const finalErr = errBox.current as { code: string; message: string } | null;
      if (finalErr && !acc) {
        const err = new Error(
          finalErr.message || "Raman couldn't respond. Please try again.",
        ) as Error & { code?: string };
        err.code = finalErr.code;
        throw err;
      }
      if (!acc) {
        const err = new Error("Empty response") as Error & { code?: string };
        err.code = "empty";
        throw err;
      }
      return acc;
    },
    [],
  );

  const send = useMutation({
    mutationFn: async ({
      content,
      attachments,
    }: {
      content: string;
      attachments: Attachment[];
    }) => {
      let sid = activeId;
      if (!sid) {
        const { data } = await supabase
          .from("ai_tutor_sessions")
          .insert({ user_id: user!.id, title: content.slice(0, 40) || "New chat with Raman" })
          .select()
          .single();
        sid = data!.id;
        setActiveId(sid);
      }
      await supabase.from("ai_tutor_messages").insert({
        session_id: sid!,
        user_id: user!.id,
        role: "user",
        content,
        attachments: attachments as never,
      });
      qc.invalidateQueries({ queryKey: ["nova-messages", sid] });
      void (async () => {
        await recordLearningEvent({
          event_type: "raman_message",
          source: "nova",
          metadata: { session_id: sid, has_attachments: (attachments?.length ?? 0) > 0 },
        });
        await bumpChallengeProgress("tutor");
        await syncMissionProgress();
      })();
      const history = [
        ...messages.map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
          attachments: (m.attachments ?? undefined) as Attachment[] | undefined,
        })),
        { role: "user" as const, content, attachments },
      ];
      const reply = await runAIStream(history);
      if (reply) {
        await supabase.from("ai_tutor_messages").insert({
          session_id: sid!,
          user_id: user!.id,
          role: "assistant",
          content: reply,
          metadata: ({ ...(capturedCitesRef.current.length > 0 ? { citations: capturedCitesRef.current } : {}), ...(capturedPyqRef.current ? { pyq_insight: capturedPyqRef.current } : {}) }) as never,
        });
      }
      // Auto-title from first user prompt if the session still has a default name
      if (messages.length === 0 && content && content !== "(attached files)") {
        const smart = content.replace(/\s+/g, " ").trim().slice(0, 60);
        await supabase
          .from("ai_tutor_sessions")
          .update({ title: smart, updated_at: new Date().toISOString() })
          .eq("id", sid!);
      } else {
        await supabase
          .from("ai_tutor_sessions")
          .update({ updated_at: new Date().toISOString() })
          .eq("id", sid!);
      }
      setStreamingText("");
    },
    onSuccess: () => {
      setDraft("");
      setPendingFiles([]);
      setRetryAttempt(0);
      qc.invalidateQueries({ queryKey: ["nova-messages", activeId] });
      qc.invalidateQueries({ queryKey: ["nova-sessions"] });
      const cheer = pickEncouragement();
      if (cheer) toast(cheer, { duration: 2200 });
    },
    onError: (err: Error & { code?: string }, vars) => {
      // Keep the user's typed input and attachments so they can retry.
      setStreamingText("");
      setRetryAttempt(0);
      if (!draft && vars?.content && vars.content !== "(attached files)") setDraft(vars.content);
      qc.invalidateQueries({ queryKey: ["nova-messages", activeId] });
      const fe = friendlyError(err.code, err.message);
      toast.error(fe.title, {
        description: fe.body,
        duration: 9000,
        action: {
          label: "Retry",
          onClick: () => send.mutate(vars),
        },
      });
    },
  });

  const regenerate = useMutation({
    mutationFn: async (msg: Msg) => {
      const idx = messages.findIndex((m) => m.id === msg.id);
      const history = messages.slice(0, idx).map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
        attachments: (m.attachments ?? undefined) as Attachment[] | undefined,
      }));
      await supabase.from("ai_tutor_messages").delete().eq("id", msg.id);
      qc.invalidateQueries({ queryKey: ["nova-messages", activeId] });
      const reply = await runAIStream(history);
      if (reply) {
        await supabase.from("ai_tutor_messages").insert({
          session_id: activeId!,
          user_id: user!.id,
          role: "assistant",
          content: reply,
          metadata: ({ ...(capturedCitesRef.current.length > 0 ? { citations: capturedCitesRef.current } : {}), ...(capturedPyqRef.current ? { pyq_insight: capturedPyqRef.current } : {}) }) as never,
        });
      }
      setStreamingText("");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["nova-messages", activeId] }),
  });

  const uploadFiles = async (files: File[]) => {
    if (!user) return;
    const uploaded: Attachment[] = [];
    for (const f of files) {
      const ok =
        IMAGE_TYPES.includes(normalizeMime(f.name, f.type)) ||
        DOC_TYPES.includes(normalizeMime(f.name, f.type));
      if (!ok) {
        toast.error(`${f.name}: only PDF, JPG, JPEG, PNG, WEBP allowed`);
        continue;
      }
      if (f.size > 20 * 1024 * 1024) {
        toast.error(`${f.name}: max 20MB`);
        continue;
      }
      setUploadProgress({ name: f.name, pct: 10 });
      const path = `${user.id}/${Date.now()}-${f.name}`;
      // simulated progress while we await upload
      const tick = setInterval(
        () => setUploadProgress((p) => (p ? { ...p, pct: Math.min(90, p.pct + 12) } : p)),
        180,
      );
      const { error } = await supabase.storage.from("tutor-uploads").upload(path, f);
      clearInterval(tick);
      if (error) {
        setUploadProgress(null);
        toast.error(`Failed to upload ${f.name}`);
        continue;
      }
      setUploadProgress({ name: f.name, pct: 100 });
      setTimeout(() => setUploadProgress(null), 350);
      uploaded.push({ name: f.name, path, type: normalizeMime(f.name, f.type), size: f.size });
    }
    if (uploaded.length) {
      setPendingFiles((p) => [...p, ...uploaded]);
      toast.success(`${uploaded.length} file${uploaded.length > 1 ? "s" : ""} attached`);
    }
  };

  const handleUpload = (files: FileList | null) => {
    if (!files) return;
    uploadFiles(Array.from(files));
  };

  const onDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current++;
    if (e.dataTransfer.types.includes("Files")) setIsDragging(true);
  };
  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current--;
    if (dragCounter.current <= 0) {
      setIsDragging(false);
      dragCounter.current = 0;
    }
  };
  const onDragOver = (e: React.DragEvent) => e.preventDefault();
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    dragCounter.current = 0;
    const files = Array.from(e.dataTransfer.files);
    if (files.length) uploadFiles(files);
  };

  const copyMsg = async (m: Msg) => {
    await navigator.clipboard.writeText(m.content);
    setCopiedId(m.id);
    setTimeout(() => setCopiedId(null), 1000);

  };

  const submit = () => {
    const content = draft.trim();
    if ((!content && !pendingFiles.length) || send.isPending) return;
    send.mutate({ content: content || "(attached files)", attachments: pendingFiles });
  };

  // Chip pipeline — chips anywhere in the app arrive as raman:action events.
  useEffect(() => {
    return onRamanAction(({ prompt }) => {
      if (send.isPending) return;
      try { send.mutate({ content: prompt, attachments: [] }); }
      catch { toast.error("Couldn't run that action."); setRamanBusy(false); }
    });
  }, [send]);

  useEffect(() => { setRamanBusy(send.isPending); }, [send.isPending]);


  const togglePin = (id: string) =>
    setMeta((m) => ({
      ...m,
      pinned: m.pinned.includes(id) ? m.pinned.filter((x) => x !== id) : [id, ...m.pinned],
    }));

  const moveToFolder = (sid: string, fid: string | null) =>
    setMeta((m) => {
      const sf = { ...m.sessionFolder };
      if (fid) sf[sid] = fid;
      else delete sf[sid];
      return { ...m, sessionFolder: sf };
    });

  const createFolder = () => {
    const name = prompt("Folder name");
    if (!name?.trim()) return;
    setMeta((m) => ({
      ...m,
      folders: [...m.folders, { id: crypto.randomUUID(), name: name.trim() }],
    }));
  };

  const deleteFolder = (fid: string) => {
    if (!confirm("Delete folder? Chats inside will move back to All chats.")) return;
    setMeta((m) => {
      const sf = { ...m.sessionFolder };
      Object.keys(sf).forEach((k) => {
        if (sf[k] === fid) delete sf[k];
      });
      return { ...m, folders: m.folders.filter((f) => f.id !== fid), sessionFolder: sf };
    });
  };

  const toggleFolder = (fid: string) =>
    setMeta((m) => ({
      ...m,
      expandedFolders: { ...m.expandedFolders, [fid]: !m.expandedFolders[fid] },
    }));

  // Filter + group sessions
  const { pinnedList, folderGroups, unfiledGroups } = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const filtered = term ? sessions.filter((s) => s.title.toLowerCase().includes(term)) : sessions;

    const pinnedSet = new Set(meta.pinned);
    const pinnedList: Session[] = meta.pinned
      .map((id) => filtered.find((s) => s.id === id))
      .filter((x): x is Session => !!x);

    const folderGroups = meta.folders.map((f) => ({
      folder: f,
      sessions: filtered.filter((s) => !pinnedSet.has(s.id) && meta.sessionFolder[s.id] === f.id),
    }));

    const unfiled = filtered.filter((s) => !pinnedSet.has(s.id) && !meta.sessionFolder[s.id]);

    const today: Session[] = [];
    const week: Session[] = [];
    const older: Session[] = [];
    const now = Date.now();
    for (const s of unfiled) {
      const age = now - new Date(s.updated_at).getTime();
      if (age < 86_400_000) today.push(s);
      else if (age < 7 * 86_400_000) week.push(s);
      else older.push(s);
    }
    return {
      pinnedList,
      folderGroups,
      unfiledGroups: { today, week, older },
    };
  }, [sessions, meta, searchTerm]);

  const SessionRow = ({ s }: { s: Session }) => {
    const isPinned = meta.pinned.includes(s.id);
    const isActive = activeId === s.id;
    const isRenaming = renamingId === s.id;
    return (
      <div
        className={`group relative flex items-center gap-2 px-2.5 py-2 rounded-xl cursor-pointer text-sm transition ${
          isActive ? "bg-brand-soft text-brand" : "hover:bg-muted text-foreground"
        }`}
        onClick={() => {
          if (isRenaming) return;
          setActiveId(s.id);
          setMobileSidebarOpen(false);
        }}
      >
        <MessageSquare className="size-4 shrink-0 opacity-60" />
        {isRenaming ? (
          <input
            autoFocus
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onBlur={() => {
              if (renameDraft.trim() && renameDraft !== s.title) {
                renameSession.mutate({ id: s.id, title: renameDraft.trim() });
              }
              setRenamingId(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") setRenamingId(null);
            }}
            className="flex-1 bg-background border border-border rounded px-1.5 py-0.5 text-sm outline-none focus:border-brand"
          />
        ) : (
          <span className="truncate flex-1">{s.title}</span>
        )}
        {isPinned && !isRenaming && <Pin className="size-3 text-brand shrink-0" />}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpenId(menuOpenId === s.id ? null : s.id);
          }}
          className="opacity-0 group-hover:opacity-100 transition shrink-0 size-6 grid place-items-center rounded hover:bg-background/60"
          aria-label="Chat options"
        >
          <MoreHorizontal className="size-3.5" />
        </button>
        {menuOpenId === s.id && (
          <div
            className="absolute right-2 top-full mt-1 z-20 w-48 bg-popover border border-border rounded-xl shadow-lg py-1 text-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => {
                togglePin(s.id);
                setMenuOpenId(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted text-left"
            >
              {isPinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
              {isPinned ? "Unpin" : "Pin chat"}
            </button>
            <button
              onClick={() => {
                setRenamingId(s.id);
                setRenameDraft(s.title);
                setMenuOpenId(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted text-left"
            >
              <Pencil className="size-3.5" /> Rename
            </button>
            {meta.folders.length > 0 && (
              <div className="border-t border-border my-1 pt-1">
                <div className="px-3 py-1 text-[10px] uppercase text-muted-foreground font-semibold">
                  Move to folder
                </div>
                {meta.folders.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => {
                      moveToFolder(s.id, f.id);
                      setMenuOpenId(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted text-left"
                  >
                    <Folder className="size-3.5" /> {f.name}
                  </button>
                ))}
                {meta.sessionFolder[s.id] && (
                  <button
                    onClick={() => {
                      moveToFolder(s.id, null);
                      setMenuOpenId(null);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted text-left text-muted-foreground"
                  >
                    <X className="size-3.5" /> Remove from folder
                  </button>
                )}
              </div>
            )}
            <div className="border-t border-border my-1" />
            <button
              onClick={() => {
                setMenuOpenId(null);
                if (confirm("Delete this chat?")) deleteSession.mutate(s.id);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-muted text-left text-destructive"
            >
              <Trash2 className="size-3.5" /> Delete
            </button>
          </div>
        )}
      </div>
    );
  };

  const xp = game?.xp ?? 0;
  const level = levelForXp(xp);
  const xpFloor = xpForLevel(level);
  const xpCeil = xpForLevel(level + 1);
  const xpPct =
    xpCeil > xpFloor ? Math.min(100, Math.round(((xp - xpFloor) / (xpCeil - xpFloor)) * 100)) : 0;
  const streak = game?.streak ?? 0;
  const displayName =
    (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "Learner";
  const initial = displayName[0]?.toUpperCase() ?? "A";

  const DAILY_GOALS = [
    { id: "study_20", label: "Study 20 minutes" },
    { id: "one_quiz", label: "Take 1 quiz" },
    { id: "ask_raman", label: "Ask Raman a question" },
  ];
  const goalKey = (id: string) => `${todayKey}:${id}`;
  const goalDone = (id: string) => !!dailyGoalDone[goalKey(id)];
  const toggleGoal = (id: string) =>
    setDailyGoalDone((p) => ({ ...p, [goalKey(id)]: !p[goalKey(id)] }));
  const goalsCompleted = DAILY_GOALS.filter((g) => goalDone(g.id)).length;

  const QUICK_ACTIONS: {
    icon: typeof Bot;
    label: string;
    onClick?: () => void;
    to?: string;
    tint: string;
  }[] = [
    {
      icon: Bot,
      label: "Ask Raman",
      onClick: () => {
        newSession.mutate();
        textareaRef.current?.focus();
      },
      tint: "from-blue-500 to-indigo-500",
    },
    {
      icon: UploadCloud,
      label: "Upload PDF",
      onClick: () => fileInputRef.current?.click(),
      tint: "from-sky-500 to-cyan-500",
    },
    {
      icon: FileText,
      label: "Generate Notes",
      to: "/ai/notes",
      tint: "from-emerald-500 to-teal-500",
    },
    {
      icon: BookOpenCheck,
      label: "Create Quiz",
      to: "/ai/quiz-studio",
      tint: "from-amber-500 to-orange-500",
    },
    {
      icon: Layers,
      label: "Flashcards",
      to: "/ai/flashcards-studio",
      tint: "from-fuchsia-500 to-pink-500",
    },
    {
      icon: Network,
      label: "Mind Map",
      to: "/ai/mind-maps",
      tint: "from-violet-500 to-purple-500",
    },
  ];

  const SidebarInner = (
    <div className="h-full w-full sm:w-72 flex flex-col min-h-0 rounded-3xl border border-border/60 bg-card p-3 overflow-hidden">
      {/* Compact profile row — no gradients, no stat pyramid */}
      <div className="flex items-center gap-2.5 px-1 pb-3">
        <div className="size-8 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 grid place-items-center text-xs font-semibold shrink-0">
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium truncate text-foreground">{displayName}</div>
          <div className="text-[11px] text-muted-foreground tabular-nums">
            Level {level} · {streak}d streak
          </div>
        </div>
        <button
          onClick={toggleTheme}
          className="size-8 rounded-lg hover:bg-muted grid place-items-center text-muted-foreground transition-colors shrink-0"
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
      </div>

      {/* New chat — single primary action */}
      <button
        onClick={() => newSession.mutate()}
        className="flex items-center justify-center gap-2 w-full h-10 rounded-full bg-brand text-brand-foreground font-medium text-sm hover:opacity-95 active:scale-[0.98] transition mb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <Plus className="size-4" /> New chat
      </button>

      {/* Search */}
      <div className="relative mb-3">
        <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search chats"
          aria-label="Search chats"
          className="w-full bg-muted/40 border border-border/60 rounded-xl pl-9 pr-3 h-9 text-xs focus:outline-none focus:border-ring focus:ring-2 focus:ring-ring/30 transition-colors"
        />
      </div>

      <div className="overflow-y-auto flex-1 -mr-1 pr-1 space-y-4">
        {/* Favorites */}
        {pinnedList.length > 0 && (
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold px-2 mb-1 flex items-center gap-1">
              <Star className="size-3" /> Favorites
            </div>
            <div className="space-y-0.5">
              {pinnedList.map((s) => (
                <SessionRow key={s.id} s={s} />
              ))}
            </div>
          </div>
        )}

        {/* Study Collections (Folders) */}
        <div>
          <div className="flex items-center justify-between px-1 mb-1.5">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
              Collections
            </span>
            <button
              onClick={createFolder}
              className="text-muted-foreground hover:text-foreground transition-colors"
              title="New collection"
              aria-label="New collection"
            >
              <FolderPlus className="size-3.5" />
            </button>
          </div>
          {folderGroups.length === 0 && (
            <div className="px-1.5">
              <div className="text-[11px] text-muted-foreground mb-1.5">
                Group chats by subject:
              </div>
              <div className="flex flex-wrap gap-1">
                {SUBJECT_SUGGESTIONS.map((name) => (
                  <button
                    key={name}
                    onClick={() =>
                      setMeta((m) => ({
                        ...m,
                        folders: [...m.folders, { id: crypto.randomUUID(), name }],
                      }))
                    }
                    className="text-[10.5px] px-2 py-0.5 rounded-full border border-border/60 bg-transparent hover:border-ring hover:text-foreground transition-colors"
                  >
                    + {name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {folderGroups.map((g) => (
            <div key={g.folder.id} className="mb-1">
              <div className="flex items-center gap-1 px-1.5 mb-1 group/folder">
                <button
                  onClick={() => toggleFolder(g.folder.id)}
                  className="flex items-center gap-1 text-[11px] font-semibold flex-1 hover:text-foreground transition-colors"
                >
                  {meta.expandedFolders[g.folder.id] !== false ? (
                    <ChevronDown className="size-3" />
                  ) : (
                    <ChevronRight className="size-3" />
                  )}
                  <Folder className="size-3.5" />
                  <span className="truncate">{g.folder.name}</span>
                  <span className="text-muted-foreground font-normal">({g.sessions.length})</span>
                </button>
                <button
                  onClick={() => deleteFolder(g.folder.id)}
                  className="opacity-0 group-hover/folder:opacity-100 transition text-muted-foreground hover:text-destructive"
                  title="Delete collection"
                  aria-label="Delete collection"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
              {meta.expandedFolders[g.folder.id] !== false && (
                <div className="space-y-0.5 ml-1">
                  {g.sessions.length ? (
                    g.sessions.map((s) => <SessionRow key={s.id} s={s} />)
                  ) : (
                    <div className="text-[11px] text-muted-foreground px-3 py-1">Empty</div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Chats grouped by recency */}
        {[
          { label: "Today", list: unfiledGroups.today },
          { label: "Previous 7 days", list: unfiledGroups.week },
          { label: "Older", list: unfiledGroups.older },
        ].map((g) =>
          g.list.length ? (
            <div key={g.label}>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold px-2 mb-1">
                {g.label}
              </div>
              <div className="space-y-0.5">
                {g.list.map((s) => (
                  <SessionRow key={s.id} s={s} />
                ))}
              </div>
            </div>
          ) : null,
        )}

        {!sessions.length && (
          <div className="text-center text-xs text-muted-foreground p-4">
            No chats yet. Start a new conversation with Raman.
          </div>
        )}
        {sessions.length > 0 &&
          !pinnedList.length &&
          folderGroups.every((g) => g.sessions.length === 0) &&
          !unfiledGroups.today.length &&
          !unfiledGroups.week.length &&
          !unfiledGroups.older.length &&
          searchTerm && (
            <div className="text-center text-xs text-muted-foreground p-3">
              No chats match "{searchTerm}".
            </div>
          )}
      </div>
    </div>
  );

  // Right-side desktop context: attachments in current chat, outline of assistant messages,
  // and cross-tool recommendations. Rendered only on lg+ via AppShell's desktopContext slot.
  const currentAttachments: Attachment[] = useMemo(() => {
    const seen = new Set<string>();
    const out: Attachment[] = [];
    for (const m of messages) {
      for (const a of m.attachments ?? []) {
        if (seen.has(a.path)) continue;
        seen.add(a.path);
        out.push(a);
      }
    }
    return out;
  }, [messages]);

  const outline = useMemo(() => {
    const items: { id: string; text: string; level: number }[] = [];
    for (const m of messages) {
      if (m.role !== "assistant") continue;
      const lines = m.content.split("\n");
      for (const line of lines) {
        const h = /^(#{1,3})\s+(.+?)\s*$/.exec(line);
        if (h)
          items.push({
            id: m.id + ":" + items.length,
            text: h[2].replace(/[*_`]/g, ""),
            level: h[1].length,
          });
      }
    }
    return items.slice(0, 20);
  }, [messages]);

  const desktopContext = (
    <TutorContextPanel
      attachments={currentAttachments}
      outline={outline}
      hasChat={!!messages.length}
      onQuickAction={(prompt: string) => {
        setDraft(prompt);
        textareaRef.current?.focus();
      }}
    />
  );

  return (
    <AppShell desktopContext={desktopContext} desktopContextTitle="Study context">
      <div
        className="flex h-[calc(100dvh-9.5rem-env(safe-area-inset-bottom))] lg:h-[calc(100vh-7rem)] gap-3 relative"
        onDragEnter={onDragEnter}
        onDragLeave={onDragLeave}
        onDragOver={onDragOver}
        onDrop={onDrop}
      >
        {/* Desktop sidebar */}
        <aside
          className={`hidden lg:block ${sidebarOpen ? "w-80" : "w-0"} transition-all duration-300 overflow-hidden shrink-0`}
        >
          {SidebarInner}
        </aside>

        {/* Mobile sidebar */}
        {mobileSidebarOpen && (
          <div
            className="lg:hidden fixed inset-0 z-40 bg-black/40 animate-in fade-in"
            onClick={() => setMobileSidebarOpen(false)}
          >
            <div
              className="absolute left-0 top-0 bottom-0 w-80 max-w-[86vw] p-2 animate-in slide-in-from-left"
              onClick={(e) => e.stopPropagation()}
            >
              {SidebarInner}
            </div>
          </div>
        )}

        {/* Main */}
        <section className="flex-1 bg-card border border-border rounded-3xl flex flex-col min-h-0 overflow-hidden relative">
          {isDragging && (
            <div className="absolute inset-0 z-30 bg-brand-soft/90 backdrop-blur-sm border-4 border-dashed border-brand rounded-3xl grid place-items-center pointer-events-none">
              <div className="text-center">
                <UploadCloud className="size-12 mx-auto text-brand mb-2" />
                <p className="text-lg font-bold text-brand">Drop PDFs or images to attach</p>
                <p className="text-xs text-muted-foreground mt-1">PDF, JPG, JPEG, PNG up to 20MB</p>
              </div>
            </div>
          )}

          <header className="px-3 sm:px-6 py-3 border-b border-border/60 flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden size-9 rounded-lg hover:bg-muted grid place-items-center shrink-0"
              aria-label="Open sidebar"
            >
              <Menu className="size-4" />
            </button>
            <button
              onClick={() => setSidebarOpen((s) => !s)}
              className="hidden lg:grid size-9 rounded-lg hover:bg-muted place-items-center shrink-0"
              aria-label="Toggle sidebar"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="size-4" />
              ) : (
                <PanelLeftOpen className="size-4" />
              )}
            </button>
            <div className="size-8 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 grid place-items-center shrink-0">
              <Bot className="size-4" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="font-heading font-semibold text-sm sm:text-base truncate">
                {sessions.find((s) => s.id === activeId)?.title ?? "Raman"}
              </h1>
            </div>

            <button
              onClick={toggleTheme}
              className="size-9 rounded-lg hover:bg-muted grid place-items-center shrink-0 text-muted-foreground transition-colors"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
          </header>

          <div ref={scrollRef} className="flex-1 overflow-y-auto scroll-smooth">
            {!messages.length && !send.isPending ? (
              <div className="reading-column px-4 sm:px-6 pt-10 pb-8 animate-in fade-in duration-500 stack">
                <div className="stack">
                  <div className="size-12 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 grid place-items-center">
                    <Bot className="size-5" />
                  </div>
                  <h2 className="font-heading text-2xl sm:text-3xl font-semibold leading-tight text-balance">
                    What would you like to learn today?
                  </h2>
                  <p className="text-base text-muted-foreground leading-relaxed text-pretty">
                    Ask a question, share a PDF, or pick a starting point below.
                  </p>
                </div>

                {/* Continue Learning */}
                <ContinueLearning lastChat={sessions[0]} onOpenChat={(id) => setActiveId(id)} />

                {/* Three quiet starters */}
                <div className="flex flex-wrap gap-2 pt-2">
                  {SUGGESTED.slice(0, 3).map((p) => (
                    <button
                      key={p.title}
                      onClick={() => {
                        setDraft(p.prompt);
                        textareaRef.current?.focus();
                      }}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full border border-border/60 bg-transparent text-sm text-foreground/90 hover:border-border hover:bg-muted/60 transition-colors"
                    >
                      <span className="leading-none">{p.icon}</span>
                      <span>{p.title}</span>
                    </button>
                  ))}
                  <details className="relative">
                    <summary className="list-none inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-border/60 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer transition-colors">
                      More <ChevronDown className="size-3.5" />
                    </summary>
                    <div className="absolute z-20 mt-2 min-w-64 rounded-2xl border border-border/60 bg-card p-1.5 shadow-sm">
                      {SUGGESTED.slice(3).map((p) => (
                        <button
                          key={p.title}
                          onClick={() => {
                            setDraft(p.prompt);
                            textareaRef.current?.focus();
                          }}
                          className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm hover:bg-muted/60 transition-colors"
                        >
                          <span>{p.icon}</span>
                          <span>{p.title}</span>
                        </button>
                      ))}
                    </div>
                  </details>
                </div>
              </div>
            ) : (
              <div className="reading-column px-4 sm:px-6 py-8 sm:py-10 space-y-8 sm:space-y-10">
                {messages.map((m, i) => {
                  const isLast = i === messages.length - 1;
                  const prevUser = m.role === "assistant"
                    ? [...messages.slice(0, i)].reverse().find((x) => x.role === "user")?.content
                    : undefined;
                  return (
                    <div key={m.id}>
                      <MessageRow
                        m={m}
                        copied={copiedId === m.id}
                        onCopy={() => copyMsg(m)}
                        onRegenerate={() => regenerate.mutate(m)}
                        onAction={(prompt) => send.mutate({ content: prompt, attachments: [] })}
                        showContinue={isLast && m.role === "assistant" && !send.isPending && (m.content?.length ?? 0) > 200}
                        prevUserText={prevUser}
                      />
                      {m.role === "assistant" && (m.metadata?.citations?.length ?? 0) > 0 ? (
                        <CitationsPanel citations={m.metadata!.citations!} />
                      ) : null}
                      {m.role === "assistant" && m.metadata?.pyq_insight ? (
                        <PyqInsightPanel insight={m.metadata.pyq_insight} />
                      ) : null}
                    </div>
                  );
                })}
                {send.isPending &&
                  (streamingText ? (
                    <>
                      <StreamingMessage text={streamingText} />
                      {streamingCitations.length > 0 ? <CitationsPanel citations={streamingCitations} /> : null}
                      {streamingPyq ? <PyqInsightPanel insight={streamingPyq} /> : null}
                    </>
                  ) : (
                    <TypingIndicator retryAttempt={retryAttempt} reading={isReading} />
                  ))}
              </div>
            )}
          </div>

          {/* Composer */}
          <div className="border-t border-border p-3 sm:p-4 bg-card sticky bottom-0 [padding-bottom:max(0.75rem,env(safe-area-inset-bottom))]">
            <div className="max-w-3xl lg:max-w-4xl xl:max-w-5xl mx-auto">
              {uploadProgress && (
                <UploadStatus name={uploadProgress.name} pct={uploadProgress.pct} />
              )}

              {pendingFiles.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2">
                  {pendingFiles.map((f, i) => (
                    <FilePreview
                      key={f.path}
                      f={f}
                      onRemove={() => setPendingFiles((p) => p.filter((_, j) => j !== i))}
                    />
                  ))}
                </div>
              )}

              <div className="relative bg-surface border border-border rounded-2xl focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 transition shadow-sm">
                <textarea
                  ref={textareaRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      submit();
                    }
                  }}
                  onPaste={(e) => {
                    const files: File[] = [];
                    for (const item of Array.from(e.clipboardData?.items ?? [])) {
                      if (item.kind === "file") {
                        const f = item.getAsFile();
                        if (
                          f &&
                          (IMAGE_TYPES.includes(normalizeMime(f.name, f.type)) ||
                            DOC_TYPES.includes(normalizeMime(f.name, f.type)))
                        ) {
                          files.push(f);
                        }
                      }
                    }
                    if (files.length) {
                      e.preventDefault();
                      uploadFiles(files);
                    }
                  }}
                  placeholder="Message Raman… (Shift+Enter for new line, drag or paste files)"
                  rows={1}
                  className="w-full resize-none bg-transparent px-4 pt-3.5 pb-12 text-sm focus:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-lg max-h-[200px]"
                />
                <div className="absolute bottom-2 left-2 flex items-center gap-0.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleUpload(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleUpload(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <ComposerIconBtn onClick={() => fileInputRef.current?.click()} title="Upload PDF">
                    <Paperclip className="size-4" />
                  </ComposerIconBtn>
                  <ComposerIconBtn
                    onClick={() => imageInputRef.current?.click()}
                    title="Upload image (JPG, PNG, WEBP)"
                  >
                    <ImageIcon className="size-4" />
                  </ComposerIconBtn>
                  <button
                    type="button"
                    onClick={toggleVoice}
                    disabled={!voiceSupported}
                    title={
                      !voiceSupported
                        ? "Voice input is not supported in this browser"
                        : isListening
                          ? "Stop voice input"
                          : "Start voice input"
                    }
                    aria-pressed={isListening}
                    aria-label={isListening ? "Stop voice input" : "Start voice input"}
                    className={`size-9 rounded-lg grid place-items-center transition relative ${
                      !voiceSupported
                        ? "text-muted-foreground/40 cursor-not-allowed"
                        : isListening
                          ? "bg-red-500/15 text-red-500"
                          : "text-muted-foreground hover:text-brand hover:bg-brand-soft"
                    }`}
                  >
                    <Mic className="size-4" />
                    {isListening && (
                      <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-red-500 motion-safe:animate-pulse" />
                    )}
                  </button>
                </div>
                <button
                  onClick={submit}
                  disabled={(!draft.trim() && !pendingFiles.length) || send.isPending}
                  className="absolute bottom-2 right-2 size-9 rounded-xl bg-sky-500 text-white grid place-items-center disabled:opacity-40 hover:bg-sky-600 transition-colors"
                  aria-label="Send"
                >
                  <Send className="size-4" />
                </button>
              </div>
              <p className="text-[10px] text-muted-foreground text-center mt-2">
                Raman is in preview. Verify important information independently.
              </p>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

function ComposerIconBtn({
  children,
  onClick,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="size-9 rounded-lg grid place-items-center text-muted-foreground hover:text-brand hover:bg-brand-soft transition"
    >
      {children}
    </button>
  );
}

function ContinueLearning({
  lastChat,
  onOpenChat,
}: {
  lastChat?: Session;
  onOpenChat: (id: string) => void;
}) {
  const items: {
    key: string;
    icon: string;
    label: string;
    sub: string;
    to?: string;
    onClick?: () => void;
    tint: string;
  }[] = [];
  if (lastChat) {
    items.push({
      key: "chat",
      icon: "💬",
      label: "Continue chat",
      sub: lastChat.title,
      onClick: () => onOpenChat(lastChat.id),
      tint: "from-blue-500/15 to-indigo-500/5",
    });
  }
  // Recent modules — link out; each module page shows the most recent item.
  items.push(
    {
      key: "notes",
      icon: "📝",
      label: "AI Notes",
      sub: "Pick up where you left off",
      to: "/ai/notes",
      tint: "from-violet-500/15 to-violet-500/5",
    },
    {
      key: "quiz",
      icon: "🧠",
      label: "Quizzes",
      sub: "Resume your last quiz",
      to: "/ai/quiz-studio",
      tint: "from-pink-500/15 to-pink-500/5",
    },
    {
      key: "flash",
      icon: "🗂",
      label: "Flashcards",
      sub: "Continue reviewing",
      to: "/ai/flashcards-studio",
      tint: "from-orange-500/15 to-orange-500/5",
    },
  );

  if (!lastChat && items.length === 3) {
    // Onboarding hint
    return (
      <div className="rounded-2xl border border-dashed border-border/70 bg-gradient-to-br from-blue-500/5 to-violet-500/5 px-4 py-3 mb-1 text-xs text-muted-foreground">
        ✨ Start your first chat, upload a PDF, or generate notes — your recent activity will appear
        here.
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-1.5 mb-2 px-0.5">
        <span className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">
          📖 Continue learning
        </span>
      </div>
      <div className="-mx-4 sm:-mx-6 px-4 sm:px-6 overflow-x-auto scrollbar-none lg:mx-0 lg:px-0 lg:overflow-visible">
        <div className="flex gap-2.5 pb-2 min-w-min lg:grid lg:grid-cols-2 xl:grid-cols-4 lg:gap-2 lg:min-w-0 lg:pb-0">
          {items.map((it) => {
            const inner = (
              <div
                className={`group h-full w-[180px] sm:w-[200px] lg:w-auto rounded-2xl border border-border/60 bg-gradient-to-br ${it.tint} backdrop-blur-md p-3 lg:p-2.5 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-lg leading-none">{it.icon}</span>
                  <div className="text-[13px] font-semibold truncate">{it.label}</div>
                </div>
                <div className="mt-1 text-[11px] text-muted-foreground line-clamp-2 lg:line-clamp-1">
                  {it.sub}
                </div>
              </div>
            );
            return it.to ? (
              <Link key={it.key} to={it.to} className="shrink-0 lg:shrink lg:block">
                {inner}
              </Link>
            ) : (
              <button
                key={it.key}
                type="button"
                onClick={it.onClick}
                className="shrink-0 text-left lg:shrink lg:block lg:w-full"
              >
                {inner}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function FilePreview({ f, onRemove }: { f: Attachment; onRemove: () => void }) {
  const isImage = f.type.startsWith("image/") || /\.(jpe?g|png)$/i.test(f.name);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!isImage) return;
    let cancelled = false;
    supabase.storage
      .from("tutor-uploads")
      .createSignedUrl(f.path, 300)
      .then(({ data }) => {
        if (!cancelled && data?.signedUrl) setUrl(data.signedUrl);
      });
    return () => {
      cancelled = true;
    };
  }, [f.path, isImage]);

  if (isImage) {
    return (
      <div className="relative group animate-in fade-in zoom-in-95">
        <div className="size-16 rounded-lg overflow-hidden border border-border bg-muted">
          {url ? (
            <img src={url} alt={f.name} className="size-full object-cover" />
          ) : (
            <div className="size-full grid place-items-center text-muted-foreground">
              <ImageIcon className="size-5" />
            </div>
          )}
        </div>
        <button
          onClick={onRemove}
          className="absolute -top-1.5 -right-1.5 size-5 rounded-full bg-foreground text-background grid place-items-center opacity-0 group-hover:opacity-100 transition"
        >
          <X className="size-3" />
        </button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-brand-soft text-brand rounded-lg text-xs font-medium animate-in fade-in zoom-in-95">
      <FileText className="size-3.5" />
      <span className="truncate max-w-[160px]">{f.name}</span>
      <button onClick={onRemove} className="hover:opacity-70">
        <X className="size-3.5" />
      </button>
    </div>
  );
}

function MessageRow({
  m,
  copied,
  onCopy,
  onRegenerate,
  onAction,
  showContinue,
  prevUserText,
}: {
  m: Msg;
  copied: boolean;
  onCopy: () => void;
  onRegenerate: () => void;
  onAction?: (prompt: string) => void;
  showContinue?: boolean;
  prevUserText?: string;
}) {
  const isUser = m.role === "user";

  if (isUser) {
    return (
      <div className="flex justify-end animate-in fade-in duration-300">
        <div className="min-w-0 max-w-[85%] flex flex-col items-end gap-1.5">
          {m.attachments && m.attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5 justify-end">
              {m.attachments.map((a) => (
                <div
                  key={a.path}
                  className="flex items-center gap-1.5 px-2.5 py-1 bg-muted text-foreground/80 rounded-md text-xs font-medium"
                >
                  <FileText className="size-3" />
                  <span className="truncate max-w-[140px]">{a.name}</span>
                </div>
              ))}
            </div>
          )}
          <div className="px-4 py-2.5 rounded-2xl rounded-tr-md text-[15px] leading-relaxed bg-sky-500 text-white">
            <p className="whitespace-pre-wrap">{m.content}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-300">
      <article className="prose prose-neutral dark:prose-invert max-w-none text-[15.5px] leading-[1.75]">
        <InteractiveMessage id={m.id} text={m.content} onAction={onAction} />
      </article>
      <div className="mt-3 flex flex-wrap items-center gap-1 text-muted-foreground">
        <MessageActionBtn
          onClick={onCopy}
          icon={copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          highlight={copied}
        >
          <span
            key={copied ? "copied" : "copy"}
            className="animate-in fade-in duration-200"
          >
            {copied ? "Copied" : "Copy"}
          </span>
        </MessageActionBtn>

        <MessageActionBtn onClick={onRegenerate} icon={<RefreshCw className="size-3.5" />}>
          Regenerate
        </MessageActionBtn>
        <MessageActionBtn
          onClick={() => document.querySelector<HTMLTextAreaElement>("textarea")?.focus()}
          icon={<MessageSquare className="size-3.5" />}
        >
          Ask follow-up
        </MessageActionBtn>
      </div>
      {showContinue && (
        <RamanContinueCard
          topic={deriveTopic(prevUserText ?? "")}
          highlight={pickRecommended(prevUserText ?? "", m.content ?? "")}
        />
      )}
    </div>
  );
}

function MessageActionBtn({
  children,
  onClick,
  icon,
  highlight = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  icon: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={
        "press inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
        (highlight
          ? "bg-success/10 text-success"
          : "hover:bg-muted hover:text-foreground")
      }
    >
      {icon}
      {children}
    </button>
  );
}


function StreamingMessage({ text }: { text: string }) {
  return (
    <article className="prose prose-neutral dark:prose-invert max-w-none text-[15.5px] leading-[1.75] animate-in fade-in">
      <MarkdownView text={text + " ▍"} />
    </article>
  );
}

function TypingIndicator({
  retryAttempt = 0,
  reading = false,
}: {
  retryAttempt?: number;
  reading?: boolean;
}) {
  const pool = reading ? READING_MESSAGES : THINKING_MESSAGES;
  const rotating = useRotatingMessage(pool, retryAttempt === 0, 2400);
  const elapsed = useElapsedSeconds(true);
  const longHint =
    elapsed >= 8
      ? LONG_REQUEST_LINES[Math.min(LONG_REQUEST_LINES.length - 1, Math.floor((elapsed - 8) / 6))]
      : null;
  const label =
    retryAttempt > 0
      ? `Raman is experiencing high demand — retrying (attempt ${retryAttempt + 1} of 3)…`
      : rotating;
  return (
    <div className="animate-in fade-in" role="status" aria-live="polite">
      <span
        key={label}
        className="text-[15px] text-muted-foreground animate-in fade-in duration-300"
      >
        {label}
      </span>
      {longHint ? (
        <p key={longHint} className="mt-1.5 text-xs text-muted-foreground/70 animate-in fade-in">
          {longHint}
        </p>
      ) : null}
    </div>
  );
}

function UploadStatus({ name, pct }: { name: string; pct: number }) {
  const rotating = useRotatingMessage(UPLOAD_MESSAGES, true, 1800);
  return (
    <div
      className="mb-2 px-3 py-2 bg-brand-soft rounded-lg flex items-center gap-2 animate-in fade-in slide-in-from-bottom-1"
      role="status"
      aria-live="polite"
    >
      <UploadCloud className="size-3.5 text-brand shrink-0" />
      <div className="flex-1 min-w-0">
        <p key={rotating} className="text-xs font-medium text-brand truncate animate-in fade-in">
          {rotating}
        </p>
        <p className="text-[10px] text-brand/70 truncate">{name}</p>
      </div>
      <div className="w-24 h-1.5 bg-background rounded-full overflow-hidden">
        <div className="h-full bg-brand transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

const RECOMMENDATIONS: { icon: string; label: string; prompt: string }[] = [
  {
    icon: "📝",
    label: "Summarize this chat",
    prompt: "Summarize the key points from this conversation as concise study notes.",
  },
  {
    icon: "🧠",
    label: "Quiz me on this",
    prompt:
      "Create 5 MCQ quiz questions based on what we discussed. Include answers and short explanations.",
  },
  {
    icon: "🗂",
    label: "Make flashcards",
    prompt:
      "Turn the important ideas from this chat into 10 spaced-repetition flashcards (question → answer).",
  },
  {
    icon: "🗺",
    label: "Draw a mind map",
    prompt: "Generate a mind map (markdown outline) of the topics we covered.",
  },
  {
    icon: "🎯",
    label: "Practice problems",
    prompt: "Give me 3 practice problems on this topic, from easy to hard, with worked solutions.",
  },
];

function TutorContextPanel({
  attachments,
  outline,
  hasChat,
  onQuickAction,
}: {
  attachments: Attachment[];
  outline: { id: string; text: string; level: number }[];
  hasChat: boolean;
  onQuickAction: (prompt: string) => void;
}) {
  return (
    <div className="space-y-4 text-sm">
      {/* Attachments */}
      <section>
        <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1.5">
          <Paperclip className="size-3" /> Attachments
          <span className="ml-auto text-muted-foreground/70">{attachments.length}</span>
        </h3>
        {attachments.length ? (
          <ul className="space-y-1.5">
            {attachments.map((a) => {
              const isImage = a.type.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(a.name);
              return (
                <li
                  key={a.path}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-border/60 bg-muted/30 hover:bg-muted transition"
                >
                  <span className="size-7 shrink-0 rounded-md bg-brand-soft text-brand grid place-items-center">
                    {isImage ? (
                      <ImageIcon className="size-3.5" />
                    ) : (
                      <FileText className="size-3.5" />
                    )}
                  </span>
                  <span className="text-xs truncate flex-1" title={a.name}>
                    {a.name}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground leading-snug">
            PDFs and images you attach in this chat will appear here.
          </p>
        )}
      </section>

      {/* Conversation outline */}
      <section>
        <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1.5">
          <MessageSquare className="size-3" /> Outline
        </h3>
        {outline.length ? (
          <ul className="space-y-0.5 border-l border-border/60 pl-3">
            {outline.map((o) => (
              <li
                key={o.id}
                className={`text-xs leading-snug truncate ${
                  o.level === 1
                    ? "font-semibold text-foreground"
                    : o.level === 2
                      ? "text-foreground/90"
                      : "text-muted-foreground pl-2"
                }`}
                title={o.text}
              >
                {o.text}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground leading-snug">
            Section headings from Raman's answers will show up here so you can jump around long
            replies.
          </p>
        )}
      </section>

      {/* Raman recommends */}
      <section>
        <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1.5">
          <Sparkles className="size-3 text-amber-500" /> Raman recommends
        </h3>
        {hasChat ? (
          <div className="space-y-1.5">
            {RECOMMENDATIONS.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => onQuickAction(r.prompt)}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg border border-border/60 bg-card hover:bg-muted hover:border-brand/50 hover:-translate-y-0.5 transition text-left text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="text-sm leading-none">{r.icon}</span>
                <span className="flex-1 truncate">{r.label}</span>
                <ChevronRight className="size-3 text-muted-foreground" />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground leading-snug">
            Start a conversation and Raman will suggest quizzes, flashcards, and study plans based
            on what you're learning.
          </p>
        )}
      </section>

      {/* Continue learning */}
      <section>
        <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
          Continue learning
        </h3>
        <div className="grid grid-cols-2 gap-1.5">
          <Link
            to="/ai/notes"
            className="rounded-lg border border-border/60 bg-card hover:bg-muted transition px-2 py-2 text-[11px] font-semibold flex items-center gap-1.5"
          >
            <FileText className="size-3.5 text-violet-500" /> Notes
          </Link>
          <Link
            to="/ai/quiz-studio"
            className="rounded-lg border border-border/60 bg-card hover:bg-muted transition px-2 py-2 text-[11px] font-semibold flex items-center gap-1.5"
          >
            <BookOpenCheck className="size-3.5 text-amber-500" /> Quizzes
          </Link>
          <Link
            to="/ai/flashcards-studio"
            className="rounded-lg border border-border/60 bg-card hover:bg-muted transition px-2 py-2 text-[11px] font-semibold flex items-center gap-1.5"
          >
            <Layers className="size-3.5 text-pink-500" /> Flashcards
          </Link>
          <Link
            to="/ai/mind-maps"
            className="rounded-lg border border-border/60 bg-card hover:bg-muted transition px-2 py-2 text-[11px] font-semibold flex items-center gap-1.5"
          >
            <Network className="size-3.5 text-emerald-500" /> Mind maps
          </Link>
        </div>
      </section>
    </div>
  );
}
