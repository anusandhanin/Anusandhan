import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Sparkles, X, Send, Flame, Target, BookOpenCheck, Lightbulb, Heart, Bot } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";


type Msg = { id: string; role: "user" | "assistant"; content: string; created_at?: string };

const MOTIVATION = [
  "Small steps every day beat huge leaps once a month. Let's go! 🚀",
  "Your brain grows stronger with every mistake. Keep going! 💪",
  "Five focused minutes now > an hour of distracted study later.",
  "Consistency is your superpower. Show up today.",
  "You're closer to your goal than you were yesterday. ✨",
];

function novaReply(input: string, name?: string): string {
  const t = input.toLowerCase();
  if (/hi|hello|hey|hola/.test(t)) return `Hello ${name ?? "there"}! I'm Raman, your AI learning companion ✨ Curious to explore something new today?`;
  if (/quiz/.test(t)) return "Great pick! Head to Quizzes — I'd suggest a 10-question warm-up to build streaks. Want me to recommend a topic?";
  if (/flashcard/.test(t)) return "Flashcards are perfect for retention. Try 15 Smart Cards now — spaced repetition will lock the concepts in.";
  if (/note|study/.test(t)) return "Open Notes for the chapter you're on. Skim → highlight → quiz yourself. That loop is gold.";
  if (/weak|bad|hard|struggle/.test(t)) return "Don't sweat it — weak topics today are strong topics tomorrow. Want me to plan a 3-day recovery sprint?";
  if (/streak/.test(t)) return "Keep that streak alive! Even one quiz counts. Your future self will thank you. 🔥";
  if (/plan|schedule/.test(t)) return "Try the AI Study Planner — set a goal and I'll help you break it into daily wins.";
  if (/exam|test/.test(t)) return "Exam mode: mix concept review (notes) with active recall (quizzes + flashcards). Sleep well — memory consolidates overnight.";
  return MOTIVATION[Math.floor(Math.random() * MOTIVATION.length)];
}

const QUICK = [
  { icon: Target, label: "What should I study today?" },
  { icon: BookOpenCheck, label: "Recommend a quiz" },
  { icon: Flame, label: "How's my streak?" },
  { icon: Lightbulb, label: "Explain a weak topic" },
];

export function NovaLauncher() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const firstName = useMemo(() => {
    const n = (user?.user_metadata as any)?.full_name || (user?.user_metadata as any)?.name || user?.email?.split("@")[0];
    return n ? String(n).split(" ")[0] : undefined;
  }, [user]);

  useEffect(() => {
    if (!open || !user) return;
    let cancelled = false;
    (async () => {
      // get or create session
      const { data: existing } = await (supabase as any)
        .from("nova_sessions").select("id").eq("user_id", user.id)
        .order("updated_at", { ascending: false }).limit(1).maybeSingle();
      let sid = existing?.id as string | undefined;
      if (!sid) {
        const { data: created } = await (supabase as any)
          .from("nova_sessions").insert({ user_id: user.id, title: "Chat with Raman" })
          .select("id").maybeSingle();
        sid = created?.id;
      }
      if (cancelled || !sid) return;
      setSessionId(sid);
      const { data: msgs } = await (supabase as any)
        .from("nova_messages").select("id, role, content, created_at")
        .eq("session_id", sid).order("created_at", { ascending: true }).limit(100);
      if (cancelled) return;
      if (msgs && msgs.length) setMessages(msgs as Msg[]);
      else {
        const greeting: Msg = {
          id: crypto.randomUUID(), role: "assistant",
          content: `Hello${firstName ? " " + firstName : ""}! I'm Raman, your AI learning companion. Ask me anything, upload your notes or PDFs, and I'll help you understand concepts, solve problems, and prepare for your exams.`,
        };
        setMessages([greeting]);
        await (supabase as any).from("nova_messages").insert({ session_id: sid, user_id: user.id, role: "assistant", content: greeting.content });
      }
    })();
    return () => { cancelled = true; };
  }, [open, user, firstName]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    setInput("");
    setSending(true);
    const userMsg: Msg = { id: crypto.randomUUID(), role: "user", content };
    setMessages((m) => [...m, userMsg]);
    if (user && sessionId) {
      await (supabase as any).from("nova_messages").insert({ session_id: sessionId, user_id: user.id, role: "user", content });
    }
    const history = [...messages, userMsg].map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
    const { streamChat } = await import("@/lib/ai-client");
    let acc = "";
    let errMsg: string | null = null;
    await streamChat(
      { surface: "tutor", messages: history },
      { onDelta: (t) => { acc += t; }, onError: (e) => { errMsg = e.message; } },
    );
    const reply = acc || errMsg || "Sorry, I couldn't respond just now. Please try again.";
    const asst: Msg = { id: crypto.randomUUID(), role: "assistant", content: reply };
    setMessages((m) => [...m, asst]);
    if (user && sessionId) {
      await (supabase as any).from("nova_messages").insert({ session_id: sessionId, user_id: user.id, role: "assistant", content: reply });
      await (supabase as any).from("nova_sessions").update({ updated_at: new Date().toISOString() }).eq("id", sessionId);
    }

    setSending(false);
  }

  // Hide the floating launcher on immersive surfaces where it would overlap
  // primary UI (quiz attempts, PDF reader, onboarding).
  const hideOnRoute =
    /^\/quiz\/|^\/ai\/pdf(\b|\/)|^\/onboarding(\b|\/)/.test(pathname);

  return (
    <>
      {/* Floating launcher */}
      {!hideOnRoute && (

      <button
        onClick={() => setOpen(true)}
        aria-label="Open Raman, your AI learning companion"
        className="hidden lg:inline-flex fixed z-[60] bottom-5 right-5 group"
      >
        <span className="absolute inset-0 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 blur-xl opacity-60 group-hover:opacity-90 transition" />
        <span className="relative flex items-center gap-2 pl-3 pr-4 py-3 rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-xl shadow-indigo-500/40 hover:scale-[1.04] transition">
          <span className="size-7 grid place-items-center rounded-full bg-card/15">
            <Sparkles className="size-4" />
          </span>
          <span className="text-sm font-semibold pr-1">Ask Raman</span>
        </span>
      </button>
      )}



      {/* Backdrop */}
      {open && <div className="fixed inset-0 z-[70] bg-foreground/20 backdrop-blur-sm animate-fade-in" onClick={() => setOpen(false)} />}

      {/* Panel */}
      {open && (
        <div className="fixed z-[71] inset-x-3 bottom-3 sm:inset-auto sm:right-5 sm:bottom-5 sm:w-[420px] h-[78vh] sm:h-[640px] max-h-[calc(100vh-2rem)] flex flex-col bg-card rounded-3xl shadow-2xl shadow-indigo-900/20 border border-border overflow-hidden animate-scale-in">
          {/* Header */}
          <div className="relative px-5 py-4 bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600 text-white">
            <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, white 0, transparent 40%)" }} />
            <div className="relative flex items-center gap-3">
              <div className="size-11 rounded-2xl bg-card/15 backdrop-blur grid place-items-center">
                <Bot className="size-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-heading font-bold text-lg leading-none">Raman</h3>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-card/20">Beta</span>
                </div>
                <p className="text-xs opacity-80 mt-1 flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-emerald-300 animate-pulse" /> Your AI learning companion
                </p>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close" className="size-8 grid place-items-center rounded-full hover:bg-card/15">
                <X className="size-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-gradient-to-b from-indigo-50/40 to-white">
            {!user && (
              <div className="rounded-2xl border border-indigo-100 bg-card p-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-2 font-semibold text-foreground mb-1">
                  <Heart className="size-4 text-rose-500" /> Sign in to save our chats
                </div>
                You can still try Raman now — but signing in unlocks streaks, goals, and personalised recommendations.
                <Link to="/auth" className="mt-3 inline-flex items-center gap-1 text-indigo-600 font-semibold text-sm">Sign in →</Link>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={`flex gap-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                {m.role === "assistant" && (
                  <div className="size-7 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 grid place-items-center text-white shrink-0">
                    <Sparkles className="size-3.5" />
                  </div>
                )}
                <div className={`max-w-[78%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${m.role === "user" ? "bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-br-md" : "bg-card border border-border text-foreground rounded-bl-md"}`}>
                  {m.content}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex gap-2">
                <div className="size-7 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 grid place-items-center text-white">
                  <Sparkles className="size-3.5" />
                </div>
                <div className="px-3.5 py-3 rounded-2xl bg-card border border-border flex gap-1">
                  <span className="size-1.5 rounded-full bg-muted-foreground animate-bounce" />
                  <span className="size-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:120ms]" />
                  <span className="size-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:240ms]" />
                </div>
              </div>
            )}
          </div>

          {/* Quick suggestions */}
          {messages.length <= 1 && (
            <div className="px-4 pb-2 flex flex-wrap gap-2">
              {QUICK.map((q) => (
                <button
                  key={q.label}
                  onClick={() => send(q.label)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-card border border-border text-foreground hover:border-indigo-300 hover:text-indigo-700 transition"
                >
                  <q.icon className="size-3.5" /> {q.label}
                </button>
              ))}
            </div>
          )}

          {/* Composer */}
          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="p-3 border-t border-border bg-card">
            <div className="flex items-end gap-2 rounded-2xl border border-border bg-muted focus-within:border-indigo-300 focus-within:bg-card transition px-3 py-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                placeholder="Ask Raman anything…"
                rows={1}
                className="flex-1 bg-transparent text-sm resize-none outline-none max-h-32 py-1.5 text-foreground placeholder:text-muted-foreground"
              />
              <button
                type="submit"
                disabled={!input.trim() || sending}
                className="size-9 grid place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow shadow-indigo-500/30 disabled:opacity-40 disabled:cursor-not-allowed hover:scale-105 transition"
                aria-label="Send"
              >
                <Send className="size-4" />
              </button>
            </div>
            <p className="mt-1.5 text-[10px] text-muted-foreground text-center">Press Enter to send · Shift + Enter for a new line</p>
          </form>
        </div>
      )}
    </>
  );
}
