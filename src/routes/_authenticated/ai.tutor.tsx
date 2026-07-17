import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import {
  Send,
  Plus,
  MessageSquare,
  Bot,
  User as UserIcon,
  Trash2,
  Copy,
  RefreshCw,
  Paperclip,
  Image as ImageIcon,
  Camera,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Check,
  FileText,
  X,
  GraduationCap,
  BookMarked,
  ClipboardList,
  Network,
  HelpCircle,
  Wand2,
  Languages,
  ChevronsDown,
  ChevronsUp,
  Focus,
  Timer,
  BookOpen,
  ArrowRight,
  Coffee,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { NotebookMarkdown } from "@/components/ai/notebook-markdown";
import { CitationsPanel } from "@/components/ai/citations-panel";
import { InteractiveMessage } from "@/components/ai/interactive-message";
import { RamanNextStep, RamanReadingSurface } from "@/components/ai/shared/raman-next-step";
import { AfterActivity } from "@/components/ai/shared/after-activity";
import { onRamanAction, setRamanBusy } from "@/lib/raman-bus";
import { buildLearningMemoryHint, buildRoadmapHint, updateLearningMemory } from "@/lib/raman-memory";

function NotebookMarkdownRenderer({ text }: { text: string; className?: string }) {
  return <NotebookMarkdown text={text} className="notebook-prose notebook-prose--chat" />;
}

export const Route = createFileRoute("/_authenticated/ai/tutor")({
  head: () => ({ meta: [{ title: "Tutor — Anusandhan" }] }),
  component: AITutor,
});

type Attachment = { name: string; path: string; type: string; size: number };
type Msg = {
  id: string;
  role: string;
  content: string;
  created_at: string;
  attachments?: Attachment[] | null;
  metadata?: { citations?: import("@/lib/ai-client").ChatCitation[] } | null;
};

type PersonalizationContext = {
  fullName?: string | null;
  academic?: Record<string, unknown>;
  preferences?: Record<string, unknown>;
  stats?: {
    weakTopics?: unknown;
    strongTopics?: unknown;
    recommendedNextTopic?: string | null;
    preferredLearningStyle?: string | null;
    subjectMastery?: unknown;
    quizTrend?: unknown;
    examReadiness?: number | null;
    studyConsistency?: number | null;
  } | null;
  recentEvents?: {
    event_type: string;
    subject: string | null;
    topic: string | null;
    score: number | null;
    accuracy: number | null;
  }[];
};

const SUGGESTED = [
  { title: "Explain this topic", subtitle: "Break it down step by step", icon: "📘" },
  { title: "Solve my doubt", subtitle: "Walk me through the answer", icon: "💡" },
  { title: "Summarize this chapter", subtitle: "Key points in under a minute", icon: "📝" },
  { title: "Generate MCQs", subtitle: "Quiz me to test understanding", icon: "🎯" },
  { title: "Teach me simply", subtitle: "Like I'm a complete beginner", icon: "🧑‍🏫" },
];

// Adaptive learning level — passed to Raman so explanations match the student.
const LEVELS = [
  { id: "auto", label: "Auto-detect" },
  { id: "class-6-8", label: "Class 6-8" },
  { id: "class-9-10", label: "Class 9-10" },
  { id: "class-11-12", label: "Class 11-12" },
  { id: "jee", label: "JEE" },
  { id: "neet", label: "NEET" },
  { id: "upsc", label: "UPSC" },
  { id: "college", label: "College" },
  { id: "programming", label: "Programming" },
] as const;
type LevelId = (typeof LEVELS)[number]["id"];

// Explanation modes — per-answer teaching style.
const MODES = [
  { id: "simple", label: "Simple", hint: "Explain like I'm new to this." },
  { id: "summary", label: "1-min summary", hint: "Give a one-minute summary with only the essentials." },
  { id: "detailed", label: "Detailed", hint: "Give a full, thorough explanation." },
  { id: "exam", label: "Exam-oriented", hint: "Answer as a topper would in an exam, with mark-weight cues." },
  { id: "step", label: "Step-by-step", hint: "Break the solution into numbered steps." },
  { id: "visual", label: "Visual", hint: "Use a diagram/SVG and highlight key ideas." },
  { id: "analogy", label: "Analogy", hint: "Explain with a real-life analogy." },
  { id: "mnemonic", label: "Memory trick", hint: "End with a mnemonic that's easy to recall." },
  { id: "revise", label: "Quick revise", hint: "Give a 30-second revision summary." },
] as const;
type ModeId = (typeof MODES)[number]["id"];

// Adaptive teaching modes — shape tone, depth, and response structure.
// These sit above per-answer MODES: they persist per session and steer Raman
// to teach (not just answer). Each directive is prompt-level only — no
// changes to AI routing, resilience, or backend prompts.
const TEACHING_MODES = [
  {
    id: "auto",
    label: "Auto",
    hint: "Raman picks the best teaching style for each question.",
    directive:
      "Teaching mode: Auto. Read the question and prior turns, then pick the pace and depth that fits. If the student sounds confused, slow down and re-explain with a simpler example. If they already show understanding, move forward without repeating basics.",
  },
  {
    id: "beginner",
    label: "Beginner",
    hint: "Assume no prior knowledge. Everyday language, one idea at a time.",
    directive:
      "Teaching mode: Beginner. Assume zero prior knowledge. Use everyday language, short sentences, and one idea at a time. Prefer a small concrete example before any formula. Avoid jargon; if a term is needed, define it in one line.",
  },
  {
    id: "intermediate",
    label: "Intermediate",
    hint: "Student knows the basics — build on them with reasoning.",
    directive:
      "Teaching mode: Intermediate. Assume the student knows the basics. Focus on the reasoning that ties ideas together, edge cases, and where students commonly slip. Keep examples grounded in the syllabus.",
  },
  {
    id: "advanced",
    label: "Advanced",
    hint: "Rigorous, concise, exam-topper depth.",
    directive:
      "Teaching mode: Advanced. Be rigorous and concise. Use precise terminology, derive results where useful, and connect the topic to adjacent concepts. Skip introductory scaffolding.",
  },
  {
    id: "revision",
    label: "Exam Revision",
    hint: "High-yield recap: definitions, formulas, exam tips.",
    directive:
      "Teaching mode: Exam Revision. Deliver a high-yield recap: crisp definitions, key formulas boxed or bolded, exam-weight cues, common traps, and one quick self-check. No storytelling.",
  },
  {
    id: "quick",
    label: "Quick Doubt",
    hint: "Direct answer first, one-line why, tiny follow-up.",
    directive:
      "Teaching mode: Quick Doubt. Give the direct answer first in one or two lines, then a one-line reason. Only expand if the student asks. Skip headings and long structure.",
  },
  {
    id: "deep",
    label: "Deep Understanding",
    hint: "Explore intuition, derivation, and connections.",
    directive:
      "Teaching mode: Deep Understanding. Build intuition from first principles. Show why the idea is true, where it comes from, and how it connects to other topics the student already knows. Use analogies and a worked example.",
  },
] as const;
type TeachingModeId = (typeof TEACHING_MODES)[number]["id"];

// Response structure + tone guidance sent with every turn (except Quick Doubt,
// where we relax it so short questions don't get over-structured).
const TEACHING_STRUCTURE_DIRECTIVE =
  "Shape your response for teaching, not just answering. Use only the sections that genuinely help this specific question, with short markdown headings picked from: **Concept**, **Explanation**, **Example**, **Common Mistake**, **Quick Check**, **Next Step**. Skip anything that would be filler. Reveal detail progressively; short paragraphs and bullets over walls of text.";
const TEACHING_TONE_DIRECTIVE =
  "Sound like a warm, experienced human teacher — not an assistant. Never open with \"Certainly\", \"Sure\", \"Of course\", \"Here's a detailed explanation\", \"Great question\", \"As an AI\" or similar filler; start directly with the teaching. Vary greetings, encouragement, transitions and CTA wording across turns so nothing feels copy-pasted. Calm, patient, curious. Never robotic, never over-enthusiastic.";

// Slice B — Guided Learning Engine.
const LESSON_FLOW_DIRECTIVE =
  "Run this as a guided lesson when it helps: Introduction → Concept → Worked Example → Quick Check → Correction → Summary → Next Concept. Adapt; do not force every stage. " +
  "At most one short mini checkpoint per reply, and make it test understanding, not memory — avoid yes/no or trivial recall. Skip the checkpoint when the student clearly wants a direct answer. " +
  "Teach with analogy, visualisation, or a real-life scenario BEFORE the technical definition. Then step-by-step reasoning, then the formal statement. " +
  "Examples must match the student's current level, feel realistic, escalate gradually (simple → real-world → exam-style → application), and connect to their exam where possible. Never open with the hardest problem. " +
  "When the student is wrong or confused, never say \"That's incorrect.\" Say something like \"I can see why that seems reasonable, because…\" then gently reveal the gap and rebuild the idea. " +
  "Use teacher-style transitions such as \"Now let's connect this to…\", \"Notice something interesting…\", \"This idea becomes useful when…\" — vary them, never reuse the same phrase two turns in a row. " +
  "When wrapping up, give a tight **Summary**: Main idea (one line) · Key takeaway · Common mistake · Recommended next topic. End with exactly one primary Next Step CTA, phrased freshly each time. " +
  "Offer a diagram, timeline, flowchart or mind map only when it genuinely aids understanding.";

const QUALITY_DIRECTIVE =
  "Quality bar: clarity, accuracy, natural flow, real teaching, strong examples, right difficulty, emotional engagement. The student should leave thinking \"I understand,\" not \"I received information.\" No repetition of greetings, encouragement, summaries, CTA wording, or transitions across turns.";

function buildLengthHint(userText: string): string {
  const words = userText.trim().split(/\s+/).filter(Boolean).length;
  const hasQMarks = (userText.match(/\?/g) ?? []).length;
  if (words <= 12 && hasQMarks <= 1) {
    return "Length: the student asked something short — reply short and direct (a few sentences, at most one heading). Do not dump extra sections.";
  }
  if (words <= 40) {
    return "Length: keep it focused — a compact explanation with at most one example and one checkpoint. No unnecessary sections.";
  }
  return "Length: the question is substantial — teach it properly with the sections that genuinely help, but stay tight and skip filler.";
}

function buildLessonStateHint(turnCount: number): string {
  if (turnCount <= 0) return "Lesson state: new lesson — open with a light hook or analogy and one clear concept. Do not greet with a generic salutation.";
  if (turnCount === 1) return "Lesson state: turn 2 — the concept has been seen once; move toward a worked example or a checkpoint. Use a fresh transition, not a repeat of last turn.";
  if (turnCount <= 3) return `Lesson state: mid-lesson (turn ${turnCount + 1}). Progress the example difficulty and weave in at most one understanding-check. Vary phrasing from previous turns.`;
  if (turnCount <= 6) return `Lesson state: late lesson (turn ${turnCount + 1}). Consider an application question or a compact Summary + one Next Step CTA worded differently from before.`;
  return `Lesson state: extended lesson (turn ${turnCount + 1}). Prefer a Summary (Main idea / Key takeaway / Common mistake / Recommended next topic) and one primary Next Step CTA. Do not recycle earlier wording.`;
}



const FOLLOWUPS: { label: string; prompt: string; icon: typeof HelpCircle }[] = [
  { label: "Practice questions", prompt: "Give me 3 practice questions on this, with solutions hidden below.", icon: ClipboardList },
  { label: "Common mistakes", prompt: "What are the most common mistakes students make on this topic?", icon: HelpCircle },
  { label: "Mini quiz", prompt: "Quiz me with 5 quick MCQs on this. Give me the answers only after I've tried.", icon: Wand2 },
  { label: "Explain simpler", prompt: "Explain the same idea again, but even simpler with an example.", icon: GraduationCap },
];

type ContextActionId =
  | "notes"
  | "flashcards"
  | "practice"
  | "quiz"
  | "mindmap"
  | "diagram"
  | "pyq"
  | "translate"
  | "simplify"
  | "expand"
  | "continue";

const CONTEXT_ACTIONS: {
  id: ContextActionId;
  label: string;
  prompt: string;
  icon: typeof HelpCircle;
  modeOverride?: ModeId | null;
  highlight?: boolean;
}[] = [
  { id: "notes", label: "Generate notes", icon: BookMarked, highlight: true, prompt: "Convert Raman's previous answer into polished notebook notes with headings, formula callouts, exam tips, common mistakes, a quick recap, and revision checklist." },
  { id: "flashcards", label: "Flashcards", icon: ClipboardList, prompt: "Create 8 active-recall flashcards from Raman's previous answer. Use a two-column table: Front | Back." },
  { id: "practice", label: "Practice", icon: ClipboardList, prompt: "Generate 5 practice questions from Raman's previous answer. Include hints first, then answers under a separate heading." },
  { id: "quiz", label: "Quiz", icon: Wand2, modeOverride: "exam", prompt: "Create a short exam-style quiz from Raman's previous answer with marks, options where useful, and an answer key at the end." },
  { id: "mindmap", label: "Mind map", icon: Network, prompt: "Create a clear text mind map from Raman's previous answer using nested bullets and short labels." },
  { id: "diagram", label: "Diagram", icon: Bot, modeOverride: "visual", prompt: "Explain Raman's previous answer with a compact labelled SVG diagram where it helps. Use a fenced svg block and add a short explanation below it." },
  { id: "pyq", label: "PYQs", icon: HelpCircle, modeOverride: "exam", prompt: "Show previous-year-style questions related to Raman's previous answer. If exact exam/year data is not available, say so and provide realistic PYQ-style practice instead." },
  { id: "translate", label: "Translate", icon: Languages, prompt: "Translate Raman's previous answer into the student's preferred language. Preserve formulas, tables, and headings." },
  { id: "simplify", label: "Simplify", icon: ChevronsDown, modeOverride: "simple", prompt: "Make Raman's previous answer easier with simpler words, a real-life example, and one Try This question." },
  { id: "expand", label: "Expand", icon: ChevronsUp, modeOverride: "detailed", prompt: "Expand Raman's previous answer into a deeper explanation with reasoning, examples, common mistakes, and exam tips." },
  { id: "continue", label: "Continue", icon: MessageSquare, prompt: "Continue teaching from Raman's previous answer. Add the next logical concept and ask one active-learning question." },
];

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function compact(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    const items = value.slice(0, 4).map((item) => {
      if (typeof item === "string" || typeof item === "number") return String(item);
      const rec = asRecord(item);
      return String(rec.topic ?? rec.name ?? rec.subject ?? JSON.stringify(item)).slice(0, 70);
    }).filter(Boolean);
    return items.length ? items.join(", ") : null;
  }
  const entries = Object.entries(asRecord(value)).slice(0, 4).map(([key, val]) => `${key}: ${compact(val) ?? String(val).slice(0, 40)}`);
  return entries.length ? entries.join(", ") : null;
}

function readText(record: Record<string, unknown> | undefined, key: string): string | null {
  const value = record?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function buildPersonalizationDirective(ctx?: PersonalizationContext | null): string {
  if (!ctx) return "";
  const bits: string[] = [];
  if (ctx.fullName) bits.push(`Student name: ${ctx.fullName}`);
  const academic = ctx.academic ?? {};
  const preferences = ctx.preferences ?? {};
  const academicBits = [
    readText(academic, "class_or_degree"),
    readText(academic, "course"),
    readText(academic, "board_or_university"),
    readText(academic, "exam"),
  ].filter(Boolean).join(" · ");
  if (academicBits) bits.push(`Academic context: ${academicBits}`);
  const language = readText(preferences, "language");
  const learningStyle = readText(preferences, "learning_style") ?? ctx.stats?.preferredLearningStyle;
  const goal = readText(preferences, "primary_goal");
  if (language) bits.push(`Preferred language: ${language}`);
  if (learningStyle) bits.push(`Learning style: ${learningStyle}`);
  if (goal) bits.push(`Goal: ${goal}`);
  const weak = compact(ctx.stats?.weakTopics);
  const strong = compact(ctx.stats?.strongTopics);
  if (weak) bits.push(`Weak topics: ${weak}`);
  if (strong) bits.push(`Strong topics: ${strong}`);
  if (ctx.stats?.recommendedNextTopic) bits.push(`Recommended next topic: ${ctx.stats.recommendedNextTopic}`);
  const recent = ctx.recentEvents?.slice(0, 3).map((e) => [e.event_type, e.subject, e.topic].filter(Boolean).join("/"));
  if (recent?.length) bits.push(`Recent study activity: ${recent.join(", ")}`);
  return bits.length ? `Learner context: ${bits.join(" | ")}. Use this subtly; do not expose private analytics unless directly relevant.` : "";
}

function buildDirective(
  level: LevelId,
  mode: ModeId | null,
  teachingMode: TeachingModeId,
  ctx?: PersonalizationContext | null,
  lessonTurnCount = 0,
  latestUserText = "",
): string {
  const bits: string[] = [];
  const tm = TEACHING_MODES.find((x) => x.id === teachingMode) ?? TEACHING_MODES[0];
  bits.push(tm.directive);
  if (teachingMode !== "quick") {
    bits.push(TEACHING_STRUCTURE_DIRECTIVE);
    bits.push(LESSON_FLOW_DIRECTIVE);
    bits.push(buildLessonStateHint(lessonTurnCount));
  }
  if (latestUserText) bits.push(buildLengthHint(latestUserText));
  bits.push(TEACHING_TONE_DIRECTIVE);
  bits.push(QUALITY_DIRECTIVE);
  if (level !== "auto") {
    const l = LEVELS.find((x) => x.id === level)!;
    bits.push(`Student level: ${l.label}. Match your explanation to this level.`);
  }
  if (mode) {
    const m = MODES.find((x) => x.id === mode)!;
    bits.push(`Per-answer style: ${m.label}. ${m.hint}`);
  }
  const personalization = buildPersonalizationDirective(ctx);
  if (personalization) bits.push(personalization);
  return `\n\n---\n${bits.join(" ")}`;
}




function buildContextActionPrompt(action: ContextActionId, source: Msg): string {
  const config = CONTEXT_ACTIONS.find((x) => x.id === action)!;
  return `${config.prompt}\n\nUse this previous Raman answer as the source material:\n\n"""\n${source.content.slice(0, 7000)}\n"""`;
}

// Pick the single dominant next step Raman recommends after an answer.
// Simple heuristic based on the shape of the reply. Alternatives are quiet.
function pickNextStep(content: string): {
  dominant: ContextActionId;
  reason: string;
  alternatives: ContextActionId[];
} {
  const c = content.toLowerCase();
  const len = content.length;
  const mentionsQuiz = /\b(quiz|mcq|question\??|practice)\b/.test(c);
  const looksLikeSteps = /\n\s*\d+\.\s/.test(content) || /step\s*\d/i.test(content);
  if (len < 400) {
    return {
      dominant: "expand",
      reason: "Go one level deeper on this idea.",
      alternatives: ["quiz", "notes"],
    };
  }
  if (mentionsQuiz || looksLikeSteps) {
    return {
      dominant: "notes",
      reason: "Turn this into polished notes you can revise later.",
      alternatives: ["quiz", "continue"],
    };
  }
  return {
    dominant: "quiz",
    reason: "Check your understanding with 5 quick questions.",
    alternatives: ["notes", "continue"],
  };
}

const NEXT_STEP_ICONS: Record<ContextActionId, string> = {
  notes: "📝",
  flashcards: "🃏",
  practice: "✍️",
  quiz: "🎯",
  mindmap: "🕸️",
  diagram: "🖼️",
  pyq: "🏆",
  translate: "🌐",
  simplify: "💡",
  expand: "🔎",
  continue: "➡️",
};

function AITutor() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [pendingFiles, setPendingFiles] = useState<Attachment[]>([]);
  const [streamingReply, setStreamingReply] = useState<{ id: string; content: string } | null>(null);
  const [streamingCitations, setStreamingCitations] = useState<import("@/lib/ai-client").ChatCitation[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [level, setLevel] = useState<LevelId>("auto");
  const [mode, setMode] = useState<ModeId | null>(null);
  const [teachingMode, setTeachingMode] = useState<TeachingModeId>(() => {
    if (typeof window === "undefined") return "auto";
    const saved = window.sessionStorage.getItem("raman-teaching-mode");
    return TEACHING_MODES.some((m) => m.id === saved) ? (saved as TeachingModeId) : "auto";
  });
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("raman-teaching-mode", teachingMode);
    }
  }, [teachingMode]);
  const [dragActive, setDragActive] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [readingPct, setReadingPct] = useState(0);
  const [sessionStart] = useState(() => Date.now());
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const { data: sessions = [] } = useQuery({
    queryKey: ["tutor-sessions", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_tutor_sessions")
        .select("*")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (!activeId && sessions.length) setActiveId(sessions[0].id);
  }, [sessions, activeId]);

  const { data: messages = [] } = useQuery({
    queryKey: ["tutor-messages", activeId],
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

  const { data: learnerContext } = useQuery({
    queryKey: ["raman-learner-context", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<PersonalizationContext> => {
      const [profileRes, statsRes, eventsRes] = await Promise.all([
        supabase.from("profiles").select("full_name, learner_profile").eq("id", user!.id).maybeSingle(),
        supabase
          .from("learner_stats")
          .select("weak_topics, strong_topics, subject_mastery, preferred_learning_style, recommended_next_topic, quiz_performance_trend, exam_readiness, study_consistency")
          .eq("user_id", user!.id)
          .maybeSingle(),
        supabase
          .from("learning_events")
          .select("event_type, subject, topic, score, accuracy")
          .eq("user_id", user!.id)
          .order("occurred_at", { ascending: false })
          .limit(6),
      ]);
      const learnerProfile = asRecord(profileRes.data?.learner_profile);
      return {
        fullName: profileRes.data?.full_name ?? null,
        academic: asRecord(learnerProfile.academic),
        preferences: asRecord(learnerProfile.preferences),
        stats: statsRes.data
          ? {
              weakTopics: statsRes.data.weak_topics,
              strongTopics: statsRes.data.strong_topics,
              recommendedNextTopic: statsRes.data.recommended_next_topic,
              preferredLearningStyle: statsRes.data.preferred_learning_style,
              subjectMastery: statsRes.data.subject_mastery,
              quizTrend: statsRes.data.quiz_performance_trend,
              examReadiness: statsRes.data.exam_readiness,
              studyConsistency: statsRes.data.study_consistency,
            }
          : null,
        recentEvents: eventsRes.data ?? [],
      };
    },
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, streamingReply?.content]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 200) + "px";
  }, [draft]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, [activeId]);

  // Reading-progress: bind to the transcript scroll container.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      const max = el.scrollHeight - el.clientHeight;
      const pct = max > 0 ? Math.min(100, Math.round((el.scrollTop / max) * 100)) : 0;
      setReadingPct(pct);
    };
    onScroll();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [messages.length]);

  // Escape exits focus mode.
  useEffect(() => {
    if (!focusMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFocusMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusMode]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 900px)").matches) {
      setSidebarOpen(false);
    }
  }, []);

  const newSession = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from("ai_tutor_sessions")
        .insert({ user_id: user!.id, title: "New chat" })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (s) => {
      setActiveId(s.id);
      qc.invalidateQueries({ queryKey: ["tutor-sessions"] });
    },
  });

  const deleteSession = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("ai_tutor_sessions").delete().eq("id", id);
    },
    onSuccess: () => {
      setActiveId(null);
      qc.invalidateQueries({ queryKey: ["tutor-sessions"] });
    },
  });

  const runAIStream = async (
    history: { role: "user" | "assistant"; content: string; attachments?: Attachment[] }[],
    modeOverride?: ModeId | null,
    onProgress?: (text: string) => void,
    onCitations?: (citations: import("@/lib/ai-client").ChatCitation[]) => void,
  ): Promise<string | null> => {
    const { streamChat } = await import("@/lib/ai-client");
    let acc = "";
    const errBox: { current: { code: string; message: string } | null } = { current: null };
    // Prepend adaptive directive to the last user turn so Raman honours level + mode.
    const activeMode = modeOverride === undefined ? mode : modeOverride;
    const lessonTurnCount = history.filter((m) => m.role === "assistant").length;
    const latestUserText = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
    const memoryHint = buildLearningMemoryHint(user?.id, latestUserText);
    const roadmapHint = buildRoadmapHint(user?.id, latestUserText);
    const baseDirective = buildDirective(level, activeMode, teachingMode, learnerContext, lessonTurnCount, latestUserText);
    const directive = [baseDirective, memoryHint, roadmapHint].filter(Boolean).join("\n\n");
    const outbound = directive
      ? history.map((m, i) =>
          i === history.length - 1 && m.role === "user"
            ? { ...m, content: `${m.content}${directive}` }
            : m,
        )
      : history;
    await streamChat(
      {
        surface: "tutor",
        mode: activeMode ?? undefined,
        messages: outbound.map((m) => ({
          role: m.role,
          content: m.content,
          attachments: (m.attachments ?? []).map((a) => ({
            bucket: "tutor-uploads",
            path: a.path,
            name: a.name,
            mimeType: a.type,
          })),
        })),
      },
      {
        onDelta: (t) => {
          acc += t;
          onProgress?.(acc);
        },
        onCitations: (cites) => {
          onCitations?.(cites);
        },
        onError: (e) => {
          errBox.current = e;
        },
      },
    );
    if (errBox.current && !acc) {
      toast.error(errBox.current.message);
      return null;
    }
    return acc;
  };

  const send = useMutation({
    mutationFn: async ({
      content,
      attachments,
      modeOverride,
    }: {
      content: string;
      attachments: Attachment[];
      modeOverride?: ModeId | null;
    }) => {
      let sid = activeId;
      if (!sid) {
        const { data, error } = await supabase
          .from("ai_tutor_sessions")
          .insert({ user_id: user!.id, title: content.slice(0, 40) || "New chat" })
          .select()
          .single();
        if (error) throw error;
        sid = data!.id;
        setActiveId(sid);
      }
      const { data: userMessage, error: userMessageError } = await supabase.from("ai_tutor_messages").insert({
        session_id: sid!,
        user_id: user!.id,
        role: "user",
        content,
        attachments: attachments as never,
      }).select().single();
      if (userMessageError) throw userMessageError;
      qc.setQueryData<Msg[]>(["tutor-messages", sid], (old = []) => [...old, userMessage as Msg]);
      const history = [
        ...messages.map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
          attachments: (m.attachments ?? undefined) as Attachment[] | undefined,
        })),
        { role: "user" as const, content, attachments },
      ];
      const streamId = `stream-${crypto.randomUUID()}`;
      setStreamingReply({ id: streamId, content: "" });
      setStreamingCitations([]);
      let capturedCites: import("@/lib/ai-client").ChatCitation[] = [];
      const reply = await runAIStream(
        history,
        modeOverride,
        (text) => setStreamingReply({ id: streamId, content: text }),
        (cites) => {
          capturedCites = cites;
          setStreamingCitations(cites);
        },
      );
      if (reply) {
        const { error } = await supabase.from("ai_tutor_messages").insert({
          session_id: sid!,
          user_id: user!.id,
          role: "assistant",
          content: reply,
          metadata: (capturedCites.length > 0 ? { citations: capturedCites } : {}) as never,
        });
        if (error) throw error;
        updateLearningMemory(user?.id, content, reply);
      }
      await supabase
        .from("ai_tutor_sessions")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", sid!);
      return sid;
    },
    onSuccess: (sid) => {
      setDraft("");
      setPendingFiles([]);
      setStreamingReply(null);
      qc.invalidateQueries({ queryKey: ["tutor-messages", sid] });
      qc.invalidateQueries({ queryKey: ["tutor-sessions"] });
      setTimeout(() => textareaRef.current?.focus(), 40);
    },
    onError: (e: Error) => {
      setStreamingReply(null);
      toast.error(e.message || "Raman couldn't respond. Please try again.");
    },
  });

  const regenerate = useMutation({
    mutationFn: async ({ msg, modeOverride }: { msg: Msg; modeOverride?: ModeId | null }) => {
      const idx = messages.findIndex((m) => m.id === msg.id);
      const history = messages.slice(0, idx).map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
        attachments: (m.attachments ?? undefined) as Attachment[] | undefined,
      }));
      const streamId = `regen-${msg.id}`;
      setStreamingReply({ id: streamId, content: "" });
      setStreamingCitations([]);
      let capturedCites: import("@/lib/ai-client").ChatCitation[] = [];
      const reply = await runAIStream(
        history,
        modeOverride,
        (text) => setStreamingReply({ id: streamId, content: text }),
        (cites) => {
          capturedCites = cites;
          setStreamingCitations(cites);
        },
      );
      if (!reply) return activeId;
      const { error: deleteError } = await supabase.from("ai_tutor_messages").delete().eq("id", msg.id);
      if (deleteError) throw deleteError;
      if (reply) {
        const { error } = await supabase.from("ai_tutor_messages").insert({
          session_id: activeId!,
          user_id: user!.id,
          role: "assistant",
          content: reply,
          metadata: (capturedCites.length > 0 ? { citations: capturedCites } : {}) as never,
        });
        if (error) throw error;
        const priorUser = [...messages.slice(0, messages.findIndex((m) => m.id === msg.id))].reverse().find((m) => m.role === "user")?.content ?? "";
        updateLearningMemory(user?.id, priorUser, reply);
      }
      return activeId;
    },
    onSuccess: (sid) => {
      setStreamingReply(null);
      qc.invalidateQueries({ queryKey: ["tutor-messages", sid] });
      setTimeout(() => textareaRef.current?.focus(), 40);
    },
    onError: (e: Error) => {
      setStreamingReply(null);
      toast.error(e.message || "Could not regenerate Raman's answer.");
    },
  });

  const saveToNotebook = useMutation({
    mutationFn: async (m: Msg) => {
      // Derive title from first heading / first line for a clean notebook entry.
      const firstLine = m.content.split("\n").find((l) => l.trim()) ?? "Raman answer";
      const title = firstLine.replace(/^#+\s*/, "").slice(0, 80) || "Raman answer";
      const { error } = await supabase.from("ai_notes").insert({
        user_id: user!.id,
        title,
        topic: title,
        format: "detailed",
        content: m.content,
        metadata: { source: "tutor", session_id: activeId, message_id: m.id } as never,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Saved to your notebook");
    },
    onError: (e: Error) => toast.error(e.message ?? "Could not save"),
  });

  const uploadFiles = async (files: File[], kind: "file" | "image") => {
    if (!files.length || !user) return;
    const uploaded: Attachment[] = [];
    for (const f of files) {
      const path = `${user.id}/${Date.now()}-${f.name}`;
      const { error } = await supabase.storage.from("tutor-uploads").upload(path, f);
      if (error) {
        toast.error(`Failed to upload ${f.name}`);
        continue;
      }
      uploaded.push({ name: f.name, path, type: f.type || kind, size: f.size });
    }
    if (uploaded.length) {
      setPendingFiles((p) => [...p, ...uploaded]);
      toast.success(`${uploaded.length} file${uploaded.length > 1 ? "s" : ""} attached`);
    }
  };

  const handleUpload = (files: FileList | null, kind: "file" | "image") => {
    if (!files) return;
    void uploadFiles(Array.from(files), kind);
  };

  const copyMsg = async (m: Msg) => {
    await navigator.clipboard.writeText(m.content);
    setCopiedId(m.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const submit = useCallback(
    (opts?: { modeOverride?: ModeId | null; prompt?: string }) => {
      const content = (opts?.prompt ?? draft).trim();
      if (!content && !pendingFiles.length) return;
      send.mutate({
        content: content || "(attached files)",
        attachments: pendingFiles,
        modeOverride: opts?.modeOverride,
      });
    },
    [draft, pendingFiles, send],
  );

  const runContextAction = (action: ContextActionId, m: Msg) => {
    const config = CONTEXT_ACTIONS.find((x) => x.id === action)!;
    submit({ prompt: buildContextActionPrompt(action, m), modeOverride: config.modeOverride });
  };

  const grouped = useMemo(() => {
    const today: typeof sessions = [];
    const week: typeof sessions = [];
    const older: typeof sessions = [];
    const now = Date.now();
    for (const s of sessions) {
      const age = now - new Date(s.updated_at).getTime();
      if (age < 86_400_000) today.push(s);
      else if (age < 7 * 86_400_000) week.push(s);
      else older.push(s);
    }
    return { today, week, older };
  }, [sessions]);

  // ── Classroom-flow derivations (presentational only) ─────────────────
  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeId) ?? null,
    [sessions, activeId],
  );
  const assistantTurns = useMemo(
    () => messages.filter((m) => m.role === "assistant").length,
    [messages],
  );
  const lastAssistant = useMemo(
    () => [...messages].reverse().find((m) => m.role === "assistant") ?? null,
    [messages],
  );
  const stickyNext = lastAssistant && !streamingReply && !send.isPending
    ? pickNextStep(lastAssistant.content)
    : null;
  const LESSON_STAGES = [
    { id: "intro", label: "Introduction" },
    { id: "understand", label: "Understand" },
    { id: "example", label: "Example" },
    { id: "practice", label: "Practice" },
    { id: "summary", label: "Summary" },
    { id: "revise", label: "Revision" },
  ] as const;
  const stageIndex = Math.min(assistantTurns, LESSON_STAGES.length - 1);
  const elapsedMin = Math.max(1, Math.round((Date.now() - sessionStart) / 60000));
  // Show a gentle pause card every ~4 assistant turns, once per breakpoint.
  const pauseAfterIds = useMemo(() => {
    const ids: string[] = [];
    let count = 0;
    for (const m of messages) {
      if (m.role === "assistant") {
        count += 1;
        if (count > 0 && count % 4 === 0) ids.push(m.id);
      }
    }
    return new Set(ids);
  }, [messages]);

  // ⌘K / Ctrl-K → new chat, focus composer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        newSession.mutate();
        setTimeout(() => textareaRef.current?.focus(), 60);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newSession]);

  // Chip pipeline: chips across the app dispatch through raman-bus. Consume
  // them here so clicks actually run the model, and keep the shared busy
  // state in sync so chips can show pressed/loading and disable repeats.
  useEffect(() => {
    return onRamanAction(({ prompt }) => {
      try {
        submit({ prompt });
      } catch (err) {
        toast.error("Couldn't run that action. Try again.");
        setRamanBusy(false);
      }
    });
  }, [submit]);

  useEffect(() => {
    const busy = send.isPending || regenerate.isPending || !!streamingReply;
    setRamanBusy(busy);
  }, [send.isPending, regenerate.isPending, streamingReply]);


  // Paste image from clipboard → attach as pending.
  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files: File[] = [];
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.kind === "file") {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length) {
      e.preventDefault();
      void uploadFiles(files, "image");
    }
  };

  // Drag-and-drop across the main chat area.
  const onDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types?.includes("Files")) {
      e.preventDefault();
      setDragActive(true);
    }
  };
  const onDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) setDragActive(false);
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length) {
      const imgs = files.filter((f) => f.type.startsWith("image/"));
      const others = files.filter((f) => !f.type.startsWith("image/"));
      if (imgs.length) void uploadFiles(imgs, "image");
      if (others.length) void uploadFiles(others, "file");
    }
  };

  return (
    <AppShell>
      <PageCanvas>
      <div className="flex h-[calc(100vh-7rem)] gap-3">
        {/* Sidebar */}
        {sidebarOpen && <button type="button" aria-label="Close chat history" className="fixed inset-0 z-20 bg-background/55 backdrop-blur-sm lg:hidden" onClick={() => setSidebarOpen(false)} />}
        <aside
          className={`${sidebarOpen ? "fixed left-3 top-3 bottom-3 z-30 w-72 lg:static lg:z-auto" : "w-0"} transition-all duration-300 overflow-hidden shrink-0`}
        >
          <div className="h-full bg-card border border-border rounded-3xl p-3 flex flex-col min-h-0 w-72">
            <button
              onClick={() => newSession.mutate()}
              className="flex items-center justify-center gap-2 w-full py-2.5 bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-600 text-white rounded-xl font-semibold text-sm hover:opacity-90 transition mb-3 shadow-sm"
              title="New chat (⌘K)"
            >
              <Plus className="size-4" /> New chat
              <kbd className="ml-1 text-[10px] font-mono opacity-80 border border-white/30 rounded px-1">⌘K</kbd>
            </button>

            <div className="overflow-y-auto flex-1 space-y-4 pr-1">
              {[
                { label: "Today", list: grouped.today },
                { label: "Previous 7 days", list: grouped.week },
                { label: "Older", list: grouped.older },
              ].map((g) =>
                g.list.length ? (
                  <div key={g.label}>
                    <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold px-2 mb-1">
                      {g.label}
                    </div>
                    <div className="space-y-0.5">
                      {g.list.map((s) => (
                        <div
                          key={s.id}
                          className={`group flex items-center gap-2 px-3 py-2 rounded-xl cursor-pointer text-sm ${
                            activeId === s.id
                              ? "bg-brand-soft text-brand"
                              : "hover:bg-muted text-foreground"
                          }`}
                          onClick={() => setActiveId(s.id)}
                        >
                          <MessageSquare className="size-4 shrink-0 opacity-60" />
                          <span className="truncate flex-1">{s.title}</span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm("Delete this chat?")) deleteSession.mutate(s.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 transition"
                            aria-label="Delete chat"
                          >
                            <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null,
              )}
              {!sessions.length && (
                <div className="text-center text-xs text-muted-foreground p-6">
                  No chats yet. Start a new conversation!
                </div>
              )}
            </div>

            <div className="border-t border-border pt-3 mt-2 flex items-center gap-2 px-2">
              <div className="size-8 rounded-full bg-gradient-to-br from-blue-500 to-violet-600 grid place-items-center text-white text-xs font-bold">
                {user?.email?.[0]?.toUpperCase() ?? "A"}
              </div>
              <div className="text-xs truncate flex-1">
                <div className="font-semibold truncate">{user?.email}</div>
                <div className="text-muted-foreground">Free plan</div>
              </div>
            </div>
          </div>
        </aside>

        {/* Main */}
        <section
          className="flex-1 bg-card border border-border rounded-3xl flex flex-col min-h-0 overflow-hidden relative"
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          {dragActive && (
            <div className="absolute inset-2 z-20 rounded-2xl border-2 border-dashed border-brand bg-brand-soft/70 backdrop-blur-sm grid place-items-center pointer-events-none">
              <div className="text-center">
                <Paperclip className="size-8 mx-auto text-brand mb-2" />
                <div className="font-semibold text-brand">Drop files to attach</div>
                <div className="text-xs text-muted-foreground">PDFs, images, notes — up to 10 files</div>
              </div>
            </div>
          )}

          <header className="px-4 sm:px-6 py-3 border-b border-border flex items-center gap-3">
            {!focusMode && (
              <button
                onClick={() => setSidebarOpen((s) => !s)}
                className="size-9 rounded-lg hover:bg-muted grid place-items-center"
                aria-label="Toggle sidebar"
              >
                {sidebarOpen ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
              </button>
            )}
            <div className="size-9 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 grid place-items-center text-white">
              <GraduationCap className="size-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-heading font-bold text-sm sm:text-base truncate">
                  {activeSession?.title && activeSession.title !== "New chat"
                    ? activeSession.title
                    : "Raman · AI Tutor"}
                </h1>
                {messages.length > 0 && (
                  <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-brand-soft text-brand">
                    <BookOpen className="size-3" /> Lesson {Math.min(stageIndex + 1, LESSON_STAGES.length)} of {LESSON_STAGES.length}
                  </span>
                )}
              </div>
              {messages.length > 0 ? (
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Timer className="size-3" /> {elapsedMin} min in session
                  </span>
                  <span className="hidden sm:inline">·</span>
                  <span className="hidden sm:inline truncate">
                    Stage: {LESSON_STAGES[stageIndex].label}
                  </span>
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground truncate">
                  Patient, step-by-step explanations for any subject
                </p>
              )}
            </div>

            {!focusMode && (
              <label className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-full bg-muted border border-border cursor-pointer hover:border-brand transition">
                <GraduationCap className="size-3.5 text-brand" />
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as LevelId)}
                  className="bg-transparent focus:outline-none pr-1 cursor-pointer"
                  aria-label="Learning level"
                >
                  {LEVELS.map((l) => (
                    <option key={l.id} value={l.id}>{l.label}</option>
                  ))}
                </select>
              </label>
            )}
            <button
              type="button"
              onClick={() => {
                setFocusMode((v) => !v);
                if (!focusMode) setSidebarOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-full border transition ${focusMode ? "bg-brand text-brand-foreground border-brand" : "bg-muted border-border hover:border-brand"}`}
              title={focusMode ? "Exit focus mode (Esc)" : "Enter focus mode"}
            >
              {focusMode ? <X className="size-3.5" /> : <Focus className="size-3.5" />}
              {focusMode ? "Exit Focus" : "Focus"}
            </button>
          </header>

          {/* Lesson timeline + reading progress */}
          {messages.length > 0 && (
            <div className="px-4 sm:px-6 pt-2 pb-1 border-b border-border/60 space-y-1.5">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                {LESSON_STAGES.map((s, i) => {
                  const done = i < stageIndex;
                  const current = i === stageIndex;
                  return (
                    <div key={s.id} className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`size-2 rounded-full ${current ? "bg-brand ring-2 ring-brand/25" : done ? "bg-brand/60" : "bg-muted-foreground/25"}`}
                      />
                      <span className={`text-[10px] ${current ? "font-semibold text-brand" : done ? "text-muted-foreground" : "text-muted-foreground/70"}`}>
                        {s.label}
                      </span>
                      {i < LESSON_STAGES.length - 1 && (
                        <span className="w-4 h-px bg-border" />
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground shrink-0">
                  {readingPct >= 98 ? "✓ Read" : "Reading"}
                </span>
                <div className="h-1 flex-1 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-violet-600 transition-[width] duration-200"
                    style={{ width: `${readingPct}%` }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground tabular-nums w-8 text-right">{readingPct}%</span>
              </div>
            </div>
          )}

          <div ref={scrollRef} className="flex-1 overflow-y-auto">
            {!messages.length ? (
              <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
                <div className="text-center mb-8">
                  <div className="size-16 mx-auto rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 grid place-items-center text-white mb-4 shadow-lg">
                    <Bot className="size-8" />
                  </div>
                  <h2 className="font-heading text-2xl sm:text-3xl font-bold mb-2">
                    How can I help you learn today?
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Pick a prompt below or ask anything in your own words.
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {SUGGESTED.map((p) => (
                    <button
                      key={p.title}
                      onClick={() => {
                        setDraft(p.title + ": ");
                        textareaRef.current?.focus();
                      }}
                      className="group text-left px-4 py-3.5 bg-surface border border-border rounded-2xl hover:border-brand hover:shadow-sm transition"
                    >
                      <div className="flex items-start gap-3">
                        <span className="text-xl">{p.icon}</span>
                        <div>
                          <div className="text-sm font-semibold">{p.title}</div>
                          <div className="text-xs text-muted-foreground">{p.subtitle}</div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
                {messages.map((m) => (
                  <div key={m.id}>
                    <MessageRow
                      m={m}
                      copied={copiedId === m.id}
                      onCopy={() => copyMsg(m)}
                      onRegenerate={(modeOverride) => regenerate.mutate({ msg: m, modeOverride })}
                      onQuickReply={(prompt) => submit({ prompt })}
                      onSaveToNotebook={() => saveToNotebook.mutate(m)}
                      onContextAction={(action) => runContextAction(action, m)}
                      savingToNotebook={saveToNotebook.isPending}
                      actionDisabled={send.isPending || regenerate.isPending}
                    />
                    {m.role === "assistant" && (m.metadata?.citations?.length ?? 0) > 0 ? (
                      <CitationsPanel citations={m.metadata!.citations!} />
                    ) : null}
                    {pauseAfterIds.has(m.id) && m.id !== lastAssistant?.id && (
                      <PauseCard
                        onContinue={() => submit({ prompt: "Continue teaching from your previous answer. Add the next logical concept naturally." })}
                        onPractice={() => runContextAction("quiz", m)}
                      />
                    )}
                  </div>
                ))}
                {streamingReply?.content ? (
                  <>
                    <MessageRow
                      key={streamingReply.id}
                      m={{ id: streamingReply.id, role: "assistant", content: streamingReply.content, created_at: new Date().toISOString() }}
                      copied={false}
                      onCopy={() => navigator.clipboard.writeText(streamingReply.content)}
                      onRegenerate={() => undefined}
                      onQuickReply={() => undefined}
                      onSaveToNotebook={() => undefined}
                      onContextAction={() => undefined}
                      savingToNotebook={false}
                      actionDisabled
                      isStreaming
                    />
                    {streamingCitations.length > 0 ? (
                      <div className="max-w-3xl mx-auto px-4">
                        <CitationsPanel citations={streamingCitations} />
                      </div>
                    ) : null}
                  </>
                ) : send.isPending || regenerate.isPending ? <TypingIndicator /> : null}
                {activeSession && stageIndex >= LESSON_STAGES.length - 1 && !streamingReply && !send.isPending && !regenerate.isPending && (
                  <div className="max-w-3xl mx-auto pt-2">
                    <AfterActivity
                      key={`lesson-complete-${activeSession.id}`}
                      kind="lesson"
                      title={activeSession.title || "Lesson"}
                      context={{ topic: activeSession.title || undefined }}
                      durationMs={Date.now() - sessionStart}
                      hint="Lesson complete — here's what to do next"
                    />
                  </div>
                )}
              </div>
            )}
          </div>


          {/* Sticky Continue bar — always tells the student the single next step. */}
          {stickyNext && lastAssistant && (
            <div className="border-t border-border bg-card/95 backdrop-blur px-4 sm:px-6 py-2">
              <div className="max-w-3xl mx-auto flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground shrink-0">
                  <ArrowRight className="size-3 text-brand" /> Next
                </div>
                <button
                  type="button"
                  onClick={() => runContextAction(stickyNext.dominant, lastAssistant)}
                  disabled={send.isPending || regenerate.isPending}
                  className="flex-1 inline-flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-600 text-white text-sm font-semibold hover:opacity-90 transition disabled:opacity-50"
                >
                  <span className="flex items-center gap-2 truncate">
                    <span aria-hidden>{NEXT_STEP_ICONS[stickyNext.dominant]}</span>
                    <span className="truncate">
                      {CONTEXT_ACTIONS.find((x) => x.id === stickyNext.dominant)!.label}
                    </span>
                  </span>
                  <ArrowRight className="size-4 shrink-0" />
                </button>
                {stickyNext.alternatives.slice(0, 2).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => runContextAction(id, lastAssistant)}
                    disabled={send.isPending || regenerate.isPending}
                    className="hidden sm:inline-flex items-center gap-1.5 text-[12px] font-medium px-2.5 py-2 rounded-xl border border-border hover:border-brand hover:text-brand transition disabled:opacity-50 shrink-0"
                  >
                    <span aria-hidden>{NEXT_STEP_ICONS[id]}</span>
                    {CONTEXT_ACTIONS.find((x) => x.id === id)!.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Composer */}
          <div className="border-t border-border p-3 sm:p-4">
            <div className="max-w-3xl mx-auto">
              {/* Teaching mode strip — persists across the session */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-2 -mx-1 px-1 no-scrollbar">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold shrink-0 pr-1">
                  Teach
                </span>
                {TEACHING_MODES.map((tm) => {
                  const active = teachingMode === tm.id;
                  return (
                    <button
                      key={tm.id}
                      onClick={() => setTeachingMode(tm.id)}
                      title={tm.hint}
                      className={`shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full border transition ${
                        active
                          ? "bg-brand text-brand-foreground border-brand"
                          : "bg-transparent text-muted-foreground border-border hover:text-foreground hover:border-brand/50"
                      }`}
                    >
                      {tm.label}
                    </button>
                  );
                })}
              </div>

              {/* Explanation mode strip */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-2 -mx-1 px-1 no-scrollbar">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold shrink-0 pr-1">
                  Mode
                </span>
                {MODES.map((m) => {
                  const active = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setMode(active ? null : m.id)}
                      title={m.hint}
                      className={`shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full border transition ${
                        active
                          ? "bg-brand text-brand-foreground border-brand"
                          : "bg-transparent text-muted-foreground border-border hover:text-foreground hover:border-brand/50"
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {pendingFiles.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2">
                  {pendingFiles.map((f, i) => (
                    <div
                      key={f.path}
                      className="flex items-center gap-2 px-3 py-1.5 bg-brand-soft text-brand rounded-lg text-xs font-medium"
                    >
                      <FileText className="size-3.5" />
                      <span className="truncate max-w-[160px]">{f.name}</span>
                      <button
                        onClick={() => setPendingFiles((p) => p.filter((_, j) => j !== i))}
                        className="hover:opacity-70"
                        aria-label={`Remove ${f.name}`}
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="relative bg-surface border border-border rounded-2xl focus-within:border-brand transition shadow-sm">
                <textarea
                  ref={textareaRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onPaste={onPaste}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      submit();
                    }
                  }}
                  placeholder="Message Raman… (Shift+Enter for new line, ⌘K for new chat)"
                  rows={1}
                  className="w-full resize-none bg-transparent px-4 pt-3.5 pb-12 text-sm focus:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-lg max-h-[200px]"
                />
                <div className="absolute bottom-2 left-2 flex items-center gap-0.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.txt"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleUpload(e.target.files, "file");
                      e.target.value = "";
                    }}
                  />
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleUpload(e.target.files, "image");
                      e.target.value = "";
                    }}
                  />
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      handleUpload(e.target.files, "image");
                      e.target.value = "";
                    }}
                  />
                  <ComposerIconBtn
                    onClick={() => fileInputRef.current?.click()}
                    title="Upload PDF or document"
                  >
                    <Paperclip className="size-4" />
                  </ComposerIconBtn>
                  <ComposerIconBtn
                    onClick={() => imageInputRef.current?.click()}
                    title="Upload image"
                  >
                    <ImageIcon className="size-4" />
                  </ComposerIconBtn>
                  <ComposerIconBtn
                    onClick={() => cameraInputRef.current?.click()}
                    title="Capture from camera"
                  >
                    <Camera className="size-4" />
                  </ComposerIconBtn>
                  <ComposerIconBtn
                    onClick={() => toast("Voice input coming soon", { icon: "🎙️" })}
                    title="Voice input (coming soon)"
                  >
                    <Mic className="size-4" />
                  </ComposerIconBtn>
                </div>
                <button
                  onClick={() => submit()}
                  disabled={(!draft.trim() && !pendingFiles.length) || send.isPending}
                  className="absolute bottom-2 right-2 size-9 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white grid place-items-center disabled:opacity-40 hover:opacity-90 transition shadow-sm"
                  aria-label="Send message"
                  title="Send (Enter)"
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
          </PageCanvas>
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
      aria-label={title}
      className="size-9 rounded-lg grid place-items-center text-muted-foreground hover:text-brand hover:bg-brand-soft transition"
    >
      {children}
    </button>
  );
}

function MessageRow({
  m,
  copied,
  onCopy,
  onRegenerate,
  onQuickReply,
  onSaveToNotebook,
  onContextAction,
  savingToNotebook,
  actionDisabled,
  isStreaming,
}: {
  m: Msg;
  copied: boolean;
  onCopy: () => void;
  onRegenerate: (modeOverride?: ModeId | null) => void;
  onQuickReply: (prompt: string) => void;
  onSaveToNotebook: () => void;
  onContextAction: (action: ContextActionId) => void;
  savingToNotebook: boolean;
  actionDisabled?: boolean;
  isStreaming?: boolean;
}) {
  const isUser = m.role === "user";
  const [expanded, setExpanded] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const long = !isUser && !isStreaming && m.content.length > 1800;
  const nextStep = !isUser && !isStreaming ? pickNextStep(m.content) : null;
  const contextActionById = (id: ContextActionId) => CONTEXT_ACTIONS.find((x) => x.id === id)!;
  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`size-8 rounded-xl grid place-items-center shrink-0 ${
          isUser
            ? "bg-gradient-to-br from-slate-700 to-slate-900 text-white"
            : "bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white"
        }`}
      >
        {isUser ? <UserIcon className="size-4" /> : <GraduationCap className="size-4" />}
      </div>
      <div className={`min-w-0 ${isUser ? "max-w-[85%] items-end" : "flex-1 items-start"} flex flex-col gap-1.5`}>
        {m.attachments && m.attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {m.attachments.map((a) => (
              <div
                key={a.path}
                className="flex items-center gap-1.5 px-2.5 py-1 bg-brand-soft text-brand rounded-md text-xs font-medium"
              >
                <FileText className="size-3" />
                <span className="truncate max-w-[140px]">{a.name}</span>
              </div>
            ))}
          </div>
        )}
        <div
          className={
            isUser
              ? "text-sm leading-relaxed px-4 py-3 rounded-2xl bg-brand text-brand-foreground rounded-tr-md shadow-sm"
              : "w-full px-1 py-1"
          }
        >
          {isUser ? (
            <p className="whitespace-pre-wrap">{m.content}</p>
          ) : (
            <div className="relative">
              <div
                className={`overflow-hidden transition-all ${long && !expanded ? "max-h-[520px]" : "max-h-none"}`}
              >
                <RamanReadingSurface>
                  <InteractiveMessage
                    id={m.id}
                    text={m.content}
                    onAction={onQuickReply}
                    streaming={isStreaming}
                    MarkdownComponent={NotebookMarkdownRenderer}
                  />
                </RamanReadingSurface>
              </div>
              {long && !expanded && (
                <div className="pointer-events-none absolute bottom-0 inset-x-0 h-24 bg-gradient-to-t from-card to-transparent" />
              )}
              {long && (
                <div className="flex justify-center mt-2">
                  <button
                    type="button"
                    onClick={() => setExpanded((v) => !v)}
                    className="text-[12px] font-medium text-brand hover:underline underline-offset-4"
                  >
                    {expanded ? "Show less" : "Show full explanation"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {!isUser && !isStreaming && nextStep && (
          <div className="w-full max-w-[68ch] mx-auto">
            <RamanNextStep
              hint="Recommended next step"
              action={{
                label: contextActionById(nextStep.dominant).label,
                reason: nextStep.reason,
                icon: NEXT_STEP_ICONS[nextStep.dominant],
                onClick: () => onContextAction(nextStep.dominant),
              }}
              alternatives={nextStep.alternatives.map((id) => ({
                label: contextActionById(id).label,
                onClick: () => onContextAction(id),
              }))}
            />

            {/* Freedom preserved: everything else stays reachable under a quiet disclosure. */}
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                className="text-[11px] font-medium text-muted-foreground hover:text-foreground underline-offset-4 hover:underline px-0.5"
              >
                {moreOpen ? "Hide other options" : "More ways to explore"}
              </button>
              {moreOpen && (
                <div className="mt-2 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mr-0.5">Teach as</span>
                    {MODES.map((modeOption) => (
                      <button
                        key={modeOption.id}
                        onClick={() => onRegenerate(modeOption.id)}
                        disabled={actionDisabled}
                        title={modeOption.hint}
                        className="inline-flex items-center text-[11px] px-2.5 py-1 rounded-full border border-border text-muted-foreground hover:text-brand hover:border-brand transition disabled:opacity-45"
                      >
                        {modeOption.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CONTEXT_ACTIONS.map((action) => (
                      <ActionChip
                        key={action.id}
                        icon={action.icon}
                        label={action.label}
                        onClick={() => onContextAction(action.id)}
                        disabled={actionDisabled}
                        highlight={action.highlight}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {FOLLOWUPS.map((f) => (
                      <button
                        key={f.label}
                        onClick={() => onQuickReply(f.prompt)}
                        disabled={actionDisabled}
                        className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border border-dashed border-border text-muted-foreground hover:text-brand hover:border-brand transition disabled:opacity-45"
                      >
                        <f.icon className="size-3" /> {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Copy / regenerate / save */}
            <div className="flex items-center gap-1 mt-2">
              <button
                onClick={onCopy}
                className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 px-2 py-1 rounded-md hover:bg-muted transition"
              >
                {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                onClick={() => onRegenerate()}
                disabled={actionDisabled}
                className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 px-2 py-1 rounded-md hover:bg-muted transition disabled:opacity-45"
              >
                <RefreshCw className="size-3" /> Regenerate
              </button>
              <button
                onClick={onSaveToNotebook}
                disabled={savingToNotebook || actionDisabled}
                className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 px-2 py-1 rounded-md hover:bg-muted transition disabled:opacity-45"
              >
                <BookMarked className="size-3" /> {savingToNotebook ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


function ActionChip({
  icon: Icon,
  label,
  onClick,
  disabled,
  highlight,
}: {
  icon: typeof BookMarked;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  highlight?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full border transition disabled:opacity-50 ${
        highlight
          ? "bg-brand-soft text-brand border-brand/30 hover:bg-brand hover:text-brand-foreground"
          : "bg-transparent text-foreground border-border hover:border-brand hover:text-brand"
      }`}
    >
      <Icon className="size-3" /> {label}
    </button>
  );
}

function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <div className="size-8 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 grid place-items-center text-white shrink-0">
        <GraduationCap className="size-4" />
      </div>
      <div className="px-4 py-3.5 rounded-2xl rounded-tl-md bg-surface border border-border">
        <div className="flex gap-1">
          <span className="size-2 rounded-full bg-brand animate-bounce" style={{ animationDelay: "0ms" }} />
          <span className="size-2 rounded-full bg-brand animate-bounce" style={{ animationDelay: "150ms" }} />
          <span className="size-2 rounded-full bg-brand animate-bounce" style={{ animationDelay: "300ms" }} />
        </div>
      </div>
    </div>
  );
}

function PauseCard({ onContinue, onPractice }: { onContinue: () => void; onPractice: () => void }) {
  return (
    <div className="my-4 rounded-2xl border border-dashed border-brand/30 bg-brand-soft/40 p-4 flex flex-col sm:flex-row items-start sm:items-center gap-3">
      <div className="size-9 rounded-xl bg-brand/15 text-brand grid place-items-center shrink-0">
        <Coffee className="size-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold">You've learned enough to practice.</div>
        <div className="text-[12px] text-muted-foreground">Take a short break — or lock it in with a quick practice round.</div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onPractice}
          className="text-[12px] font-semibold px-3 py-1.5 rounded-lg border border-border hover:border-brand hover:text-brand transition"
        >
          Practice first
        </button>
        <button
          type="button"
          onClick={onContinue}
          className="text-[12px] font-semibold px-3 py-1.5 rounded-lg bg-brand text-brand-foreground hover:opacity-90 transition"
        >
          Continue
        </button>
      </div>
    </div>
  );
}
