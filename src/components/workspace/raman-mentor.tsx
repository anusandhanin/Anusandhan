/**
 * Raman Mentor — the intelligence layer of the Study Workspace.
 *
 * Streaming chat that is automatically aware of the current chapter, subject,
 * active workspace tab and current text selection. Quick actions become
 * first-class prompts. Conversation persists per chapter in localStorage.
 *
 * Backend: reuses the existing `/api/ai/chat` streaming route (Lovable AI
 * Gateway → google/gemini-2.5-flash). No direct provider calls.
 */

import {
  memo, useCallback, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import {
  Sparkles, Send, Square, RefreshCw, Copy, User, Wand2, Check,
  MessageCircle, ChevronDown,
} from "lucide-react";
import { streamChat, type ChatTurn } from "@/lib/ai-client";
import type { WorkspaceTab } from "./study-workspace";
import type { FocusItem } from "@/lib/adaptive/service";

type AdaptiveContext = {
  chapter: string;
  subject: string | null;
  primary: FocusItem | null;
  recommendations: FocusItem[];
  focus: FocusItem[];
};

/* ────────── Persistence ────────── */

const CONV_KEY = "anusandhan.raman.conversation";

type StoredMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  ts: number;
};

function loadConversation(slug: string): StoredMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${CONV_KEY}:${slug}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredMessage[];
    return Array.isArray(parsed) ? parsed.slice(-40) : [];
  } catch { return []; }
}
function saveConversation(slug: string, messages: StoredMessage[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${CONV_KEY}:${slug}`, JSON.stringify(messages.slice(-40)));
  } catch { /* ignore */ }
}

/* ────────── Selection hook ────────── */

function useSelection(): string {
  const [selection, setSelection] = useState("");
  useEffect(() => {
    if (typeof window === "undefined") return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const s = window.getSelection?.()?.toString().trim() ?? "";
        setSelection(s.length > 4 && s.length < 4000 ? s : "");
      });
    };
    document.addEventListener("selectionchange", update);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("selectionchange", update);
    };
  }, []);
  return selection;
}

/* ────────── Quick actions per surface ────────── */

type QuickAction = { id: string; label: string; prompt: (ctx: PromptCtx) => string };
type PromptCtx = { chapter: string; subject?: string | null; selection?: string };

const ACTIONS_SELECTION: QuickAction[] = [
  { id: "explain-sel",  label: "Explain selection",     prompt: (c) => `Explain the selected passage clearly, as if teaching me for the first time.\n\nSelection:\n"""${c.selection}"""` },
  { id: "summarise-sel",label: "Summarise selection",   prompt: (c) => `Summarise this passage in 3 concise bullet points suitable for revision.\n\nSelection:\n"""${c.selection}"""` },
  { id: "flashcards-sel",label: "Create flashcards",    prompt: (c) => `Create 5 Q/A flashcards from this passage. Return a markdown table with columns Q and A.\n\nSelection:\n"""${c.selection}"""` },
  { id: "quiz-sel",     label: "Generate quiz",         prompt: (c) => `Generate 5 exam-style MCQs from this passage (with answers and one-line explanations).\n\nSelection:\n"""${c.selection}"""` },
  { id: "pyq-sel",      label: "Find similar PYQs",     prompt: (c) => `List previous-year questions similar to this passage. Mention the year/exam if you're confident, otherwise say "recalled from pattern".\n\nSelection:\n"""${c.selection}"""` },
];

const ACTIONS_NOTES: QuickAction[] = [
  { id: "sum-notes",   label: "Summarise notes",       prompt: (c) => `Summarise my current notes for ${c.chapter} into a crisp, exam-ready recap.` },
  { id: "highlight",   label: "Highlight key points",  prompt: (c) => `Extract the 8 most exam-critical points from my ${c.chapter} notes as a numbered list.` },
  { id: "revision",    label: "Create revision sheet", prompt: (c) => `Create a one-page revision sheet for ${c.chapter}: key formulae, definitions, common traps.` },
  { id: "mindmap",     label: "Generate mind map",     prompt: (c) => `Produce a hierarchical mind map for ${c.chapter} in nested bullet points, ready to render.` },
];

const ACTIONS_PDF: QuickAction[] = [
  { id: "explain-page", label: "Explain this page",   prompt: (c) => `Explain the current PDF page for ${c.chapter} step by step.` },
  { id: "extract",      label: "Extract formulae",    prompt: (c) => `Extract every formula on the current page for ${c.chapter}, with variables defined.` },
  { id: "make-notes",   label: "Create notes",        prompt: (c) => `Turn this PDF page into clean, structured markdown notes I can save.` },
];

const ACTIONS_QUIZ: QuickAction[] = [
  { id: "explain-q",  label: "Explain this question", prompt: (c) => `Walk me through the current quiz question on ${c.chapter} — reasoning, correct option and why the distractors are wrong.` },
  { id: "hint",       label: "Give me a hint",        prompt: () => `Give me a small hint for the current question — don't reveal the answer.` },
  { id: "similar",    label: "Similar questions",     prompt: (c) => `Generate 3 similar practice questions for ${c.chapter} at the same difficulty.` },
];

const ACTIONS_FLASH: QuickAction[] = [
  { id: "explain-card", label: "Explain this card", prompt: (c) => `Give a deeper explanation for the current flashcard concept in ${c.chapter}.` },
  { id: "example",      label: "Give an example",   prompt: (c) => `Give me a worked example that reinforces this ${c.chapter} concept.` },
  { id: "mnemonic",     label: "Suggest a mnemonic", prompt: () => `Suggest a memorable mnemonic to retain the current flashcard.` },
];

const ACTIONS_DEFAULT: QuickAction[] = [
  { id: "explain",   label: "Explain this",        prompt: (c) => `Explain the core idea of ${c.chapter} clearly.` },
  { id: "simplify",  label: "Simplify",            prompt: (c) => `Explain ${c.chapter} in simple language, as if to a beginner.` },
  { id: "quiz",      label: "Generate quiz",       prompt: (c) => `Generate 5 exam-style MCQs from ${c.chapter} with answers.` },
  { id: "flashcards",label: "Generate flashcards", prompt: (c) => `Generate 8 Q/A flashcards for ${c.chapter}.` },
  { id: "summarise", label: "Summarise",           prompt: (c) => `Summarise ${c.chapter} into a revision-ready recap.` },
  { id: "revision",  label: "Revision notes",      prompt: (c) => `Create tight revision notes for ${c.chapter}.` },
];

function pickActions(tab: WorkspaceTab, selection: string): QuickAction[] {
  if (selection) return ACTIONS_SELECTION;
  if (tab === "notes") return ACTIONS_NOTES;
  if (tab === "pdf") return ACTIONS_PDF;
  if (tab === "quiz") return ACTIONS_QUIZ;
  if (tab === "flashcards") return ACTIONS_FLASH;
  return ACTIONS_DEFAULT;
}

/* ────────── Component ────────── */

export type RamanMentorProps = {
  chapter: { slug: string; label: string };
  subject?: string | null;
  tab: WorkspaceTab;
};

export const RamanMentor = memo(function RamanMentor({ chapter, subject, tab }: RamanMentorProps) {
  const selection = useSelection();
  const [messages, setMessages] = useState<StoredMessage[]>(() => loadConversation(chapter.slug));
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [adaptive, setAdaptive] = useState<AdaptiveContext | null>(null);

  // V7.6.2 — receive chapter-scoped adaptive context from WhyThisMattersCard.
  useEffect(() => {
    const handler = (evt: Event) => {
      const detail = (evt as CustomEvent<AdaptiveContext>).detail;
      if (detail) setAdaptive(detail);
    };
    window.addEventListener("anusandhan:adaptive-context", handler as EventListener);
    return () => window.removeEventListener("anusandhan:adaptive-context", handler as EventListener);
  }, []);

  // Restore on chapter change.
  useEffect(() => {
    setMessages(loadConversation(chapter.slug));
    setDraft("");
    abortRef.current?.abort();
  }, [chapter.slug]);

  // Persist on change.
  useEffect(() => { saveConversation(chapter.slug, messages); }, [chapter.slug, messages]);

  // Auto-scroll while streaming.
  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, streaming]);

  // Generation timer.
  useEffect(() => {
    if (!streaming) { setElapsed(0); return; }
    const start = Date.now();
    const t = window.setInterval(() => setElapsed(Date.now() - start), 100);
    return () => window.clearInterval(t);
  }, [streaming]);

  const actions = useMemo(() => pickActions(tab, selection), [tab, selection]);

  const send = useCallback(async (content: string, opts?: { replace?: boolean }) => {
    const text = content.trim();
    if (!text || streaming) return;

    const userMsg: StoredMessage = { id: crypto.randomUUID(), role: "user", content: text, ts: Date.now() };
    const assistantId = crypto.randomUUID();
    const assistantMsg: StoredMessage = { id: assistantId, role: "assistant", content: "", ts: Date.now() };

    setMessages((prev) => {
      const base = opts?.replace ? prev.slice(0, -1) : prev;
      return [...base, userMsg, assistantMsg];
    });
    setDraft("");
    setStreaming(true);

    // Build context envelope — only include what's relevant.
    const contextLines: string[] = [];
    contextLines.push(`Current chapter: ${chapter.label}`);
    if (subject) contextLines.push(`Subject: ${subject}`);
    contextLines.push(`Active workspace tab: ${tab}`);
    if (selection) contextLines.push(`Student has selected text (already included in their message).`);
    if (adaptive?.primary) {
      const p = adaptive.primary;
      contextLines.push(
        `Adaptive · primary concept: ${p.title} — mastery ${Math.round(p.profile.mastery * 100)}%, retention ${Math.round(p.profile.retention * 100)}%, risk ${p.profile.riskLabel}. Reason: ${p.reason}`,
      );
    }
    if (adaptive?.recommendations?.length) {
      contextLines.push(
        `Adaptive · next best actions: ${adaptive.recommendations
          .map((r) => `${r.title} (${r.profile.riskLabel}, ~${r.minutesEstimate}m)`)
          .join("; ")}`,
      );
    }
    const systemContext: ChatTurn = {
      role: "system",
      content: `WORKSPACE CONTEXT (do not mention this label):\n${contextLines.join("\n")}\n\nUse this context implicitly — never ask the student to repeat it.`,
    };

    // Prior turns from the same chapter conversation, up to 12.
    const history: ChatTurn[] = messages
      .filter((m) => m.content.trim().length > 0)
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content }));

    const controller = new AbortController();
    abortRef.current = controller;

    let full = "";
    await streamChat(
      {
        messages: [systemContext, ...history, { role: "user", content: text }],
        surface: "tutor",
        chapter: chapter.label,
        subject: subject ?? undefined,
        conversationId: `workspace:${chapter.slug}`,
        signal: controller.signal,
      },
      {
        onDelta: (delta) => {
          full += delta;
          setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, content: full } : m)));
        },
        onDone: () => { setStreaming(false); abortRef.current = null; },
        onError: (err) => {
          setMessages((prev) => prev.map((m) => (
            m.id === assistantId
              ? { ...m, content: full || friendlyError(err.code) }
              : m
          )));
          setStreaming(false);
          abortRef.current = null;
        },
      },
    );
  }, [chapter.label, chapter.slug, subject, tab, selection, streaming, messages, adaptive]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  }, []);

  const retry = useCallback(() => {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    setMessages((prev) => {
      // Drop the last assistant reply if present.
      if (prev[prev.length - 1]?.role === "assistant") return prev.slice(0, -1);
      return prev;
    });
    void send(lastUser.content, { replace: true });
  }, [messages, send]);

  // Cross-surface trigger — Mind Map (or any other tab) can request a Raman
  // reply by dispatching `anusandhan:ask-raman` with `{ prompt }`.
  useEffect(() => {
    const handler = (evt: Event) => {
      const detail = (evt as CustomEvent<{ prompt?: string }>).detail;
      if (detail?.prompt) void send(detail.prompt);
    };
    window.addEventListener("anusandhan:ask-raman", handler as EventListener);
    return () => window.removeEventListener("anusandhan:ask-raman", handler as EventListener);
  }, [send]);

  const clear = useCallback(() => {
    if (streaming) return;
    setMessages([]);
    saveConversation(chapter.slug, []);
  }, [chapter.slug, streaming]);

  const hasConversation = messages.length > 0;

  return (
    <section
      aria-label="Raman mentor"
      className="rounded-2xl border border-black/5 bg-white/70 backdrop-blur-sm shadow-[0_1px_0_rgba(0,0,0,0.02)] overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-black/5">
        <div className="inline-flex items-center gap-2">
          <span
            className="grid place-items-center size-6 rounded-full text-white text-[11px] font-bold"
            style={{ background: "color-mix(in oklab, var(--a-yellow) 60%, black)" }}
          >R</span>
          <div className="leading-tight">
            <div className="text-[13px] font-semibold text-[color:var(--warm-ink)]">Raman</div>
            <div className="text-[10.5px] text-[color:var(--warm-ink)]/55">
              Reading with you · {chapter.label}
            </div>
          </div>
        </div>
        {hasConversation && !streaming && (
          <button
            type="button"
            onClick={clear}
            className="text-[11px] text-[color:var(--warm-ink)]/55 hover:text-[color:var(--warm-ink)] focus:outline-none focus:ring-2 focus:ring-black/10 rounded-full px-2 py-1"
          >Clear</button>
        )}
      </div>

      {/* Selection banner */}
      {selection && (
        <div className="px-3 py-2 border-b border-black/5 bg-[color:var(--a-yellow)]/10">
          <div className="mk-eyebrow mb-1"><Wand2 className="size-3" /> Selection</div>
          <p className="text-[12px] text-[color:var(--warm-ink)]/70 line-clamp-2">"{selection.slice(0, 220)}"</p>
        </div>
      )}

      {/* Quick actions */}
      <div className="px-3 pt-3">
        <div className="mk-eyebrow mb-2">
          <Sparkles className="size-3" />
          Quick actions {selection ? "· selection" : `· ${tab}`}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {actions.map((a) => (
            <button
              key={a.id}
              type="button"
              disabled={streaming}
              onClick={() => void send(a.prompt({ chapter: chapter.label, subject, selection }))}
              className="mk-press inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[12px] font-semibold text-[color:var(--warm-ink)] bg-[color:var(--warm-bg)] border border-black/5 hover:border-black/15 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-black/10"
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>

      {/* V7.6.2 — session briefing (default panel, no auto-message). */}
      {!hasConversation && adaptive && (adaptive.primary || adaptive.recommendations.length > 0) && (
        <div className="mx-3 mt-3 rounded-xl border border-black/5 bg-[color:var(--warm-bg)]/70 p-3">
          <div className="mk-eyebrow mb-1"><Sparkles className="size-3" /> Session briefing</div>
          <p className="text-[12.5px] text-[color:var(--warm-ink)]/80 leading-snug">
            Good to see you back.
            {adaptive.primary
              ? ` Today's priority for ${adaptive.chapter} is ${adaptive.primary.title.toLowerCase()} — ${adaptive.primary.reason.toLowerCase()}`
              : ` I'll keep watching your progress on ${adaptive.chapter}.`}
            {adaptive.recommendations[0]
              ? ` After this, I'd recommend ${adaptive.recommendations[0].title}.`
              : ""}
          </p>
        </div>
      )}

      {/* Conversation */}
      {hasConversation && (
        <div ref={scrollRef} className="mt-3 max-h-[46vh] overflow-y-auto mk-scroll px-3 pb-2 space-y-3">
          {messages.map((m, i) => (
            <MessageBubble
              key={m.id}
              message={m}
              isLast={i === messages.length - 1}
              streaming={streaming && i === messages.length - 1 && m.role === "assistant"}
              onRetry={retry}
            />
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        className="p-3 border-t border-black/5"
        onSubmit={(e) => { e.preventDefault(); void send(draft); }}
      >
        <div className="flex items-end gap-2 rounded-2xl border border-black/10 bg-white focus-within:border-[color:var(--warm-ink)]/30 transition-colors">
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(draft);
              }
            }}
            placeholder={selection ? "Ask about the selection…" : `Ask Raman about ${chapter.label}…`}
            rows={1}
            aria-label="Ask Raman"
            className="flex-1 resize-none bg-transparent px-3 py-2.5 text-[13px] text-[color:var(--warm-ink)] placeholder:text-[color:var(--warm-ink)]/40 focus:outline-none max-h-32"
          />
          {streaming ? (
            <button
              type="button"
              onClick={stop}
              aria-label="Stop generating"
              className="m-1 grid place-items-center size-9 rounded-xl bg-[color:var(--warm-ink)] text-white hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-black/20"
            >
              <Square className="size-4" fill="currentColor" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Send message"
              className="m-1 grid place-items-center size-9 rounded-xl bg-[color:var(--warm-ink)] text-white disabled:opacity-30 disabled:cursor-not-allowed hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-black/20"
            >
              <Send className="size-4" />
            </button>
          )}
        </div>
        {streaming && (
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-[color:var(--warm-ink)]/50">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block size-1.5 rounded-full bg-[color:var(--a-yellow)] animate-pulse" />
              Raman is thinking…
            </span>
            <span aria-live="polite">{(elapsed / 1000).toFixed(1)}s</span>
          </div>
        )}
      </form>
    </section>
  );
});

/* ────────── Message bubble ────────── */

function MessageBubble({
  message, isLast, streaming, onRetry,
}: {
  message: StoredMessage;
  isLast: boolean;
  streaming: boolean;
  onRetry: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch { /* ignore */ }
  }, [message.content]);

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-[color:var(--warm-ink)] text-white px-3 py-2 text-[13px] leading-relaxed whitespace-pre-wrap">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="group flex gap-2">
      <span
        className="mt-0.5 grid place-items-center size-6 rounded-full text-white text-[10px] font-bold shrink-0"
        style={{ background: "color-mix(in oklab, var(--a-yellow) 60%, black)" }}
        aria-hidden
      >R</span>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] leading-relaxed text-[color:var(--warm-ink)] prose prose-sm max-w-none prose-p:my-1.5 prose-ul:my-1.5 prose-ol:my-1.5 prose-headings:mt-3 prose-headings:mb-1 prose-pre:my-2 prose-code:before:content-none prose-code:after:content-none">
          {message.content ? (
            <ReactMarkdown
              remarkPlugins={[remarkGfm, remarkMath]}
              rehypePlugins={[rehypeKatex]}
            >
              {message.content}
            </ReactMarkdown>
          ) : streaming ? (
            <TypingDots />
          ) : (
            <span className="text-[color:var(--warm-ink)]/40 italic">No response.</span>
          )}
          {streaming && message.content && (
            <span className="inline-block w-1.5 h-3.5 -mb-0.5 bg-[color:var(--warm-ink)]/60 animate-pulse ml-0.5 align-middle" aria-hidden />
          )}
        </div>
        {!streaming && message.content && (
          <div className="mt-1 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            <BubbleAction icon={copied ? Check : Copy} label={copied ? "Copied" : "Copy"} onClick={copy} />
            {isLast && (
              <BubbleAction icon={RefreshCw} label="Regenerate" onClick={onRetry} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function BubbleAction({ icon: Icon, label, onClick }: { icon: typeof Copy; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 h-6 px-2 rounded-md text-[10.5px] font-semibold text-[color:var(--warm-ink)]/55 hover:text-[color:var(--warm-ink)] hover:bg-black/5 focus:outline-none focus:ring-2 focus:ring-black/10"
    >
      <Icon className="size-3" /> {label}
    </button>
  );
}

function TypingDots(): ReactNode {
  return (
    <span className="inline-flex items-center gap-1" aria-label="Raman is typing">
      <span className="size-1.5 rounded-full bg-[color:var(--warm-ink)]/40 animate-pulse" />
      <span className="size-1.5 rounded-full bg-[color:var(--warm-ink)]/40 animate-pulse [animation-delay:120ms]" />
      <span className="size-1.5 rounded-full bg-[color:var(--warm-ink)]/40 animate-pulse [animation-delay:240ms]" />
    </span>
  );
}

/* ────────── Friendly errors ────────── */

const FRIENDLY: Record<string, string> = {
  network: "I couldn't reach the network just now. Check your connection and try again.",
  timeout: "That one took too long. Give it another try.",
  rate_limited: "A lot of requests are flowing right now — try again in a few seconds.",
  upstream: "The AI service had a brief hiccup. Please try again.",
  credits_exhausted: "The AI provider is out of credits. Ask an admin to top up.",
  unauthorized: "Please sign in again to keep chatting.",
  invalid_input: "That message didn't parse. Try rephrasing it.",
  blocked: "That response was blocked by safety filters.",
};
function friendlyError(code: string): string {
  return FRIENDLY[code] ?? "I couldn't finish that answer. Please try again.";
}

// Silence unused import when Raman isn't shown as a floating popover elsewhere.
void User; void MessageCircle; void ChevronDown;
