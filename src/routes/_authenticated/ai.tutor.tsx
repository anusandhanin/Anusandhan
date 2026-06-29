import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useRef, useEffect, useMemo } from "react";
import {
  Sparkles,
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
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Check,
  FileText,
  X,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/ai/tutor")({
  head: () => ({ meta: [{ title: "AI Tutor — Anusandhan" }] }),
  component: AITutor,
});

type Attachment = { name: string; path: string; type: string; size: number };
type Msg = {
  id: string;
  role: string;
  content: string;
  created_at: string;
  attachments?: Attachment[] | null;
};

const SUGGESTED = [
  { title: "Explain this topic", subtitle: "Break it down step by step", icon: "📘" },
  { title: "Solve my doubt", subtitle: "Walk me through the answer", icon: "💡" },
  { title: "Summarize this chapter", subtitle: "Key points in under a minute", icon: "📝" },
  { title: "Generate MCQs", subtitle: "Quiz me to test understanding", icon: "🎯" },
  { title: "Teach me simply", subtitle: "Like I'm a complete beginner", icon: "🧑‍🏫" },
];

function AITutor() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [pendingFiles, setPendingFiles] = useState<Attachment[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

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

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 200) + "px";
  }, [draft]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, [activeId]);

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
  ): Promise<string | null> => {
    const { streamChat } = await import("@/lib/ai-client");
    let acc = "";
    const errBox: { current: { code: string; message: string } | null } = { current: null };
    await streamChat(
      {
        surface: "tutor",
        messages: history.map((m) => ({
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
    mutationFn: async ({ content, attachments }: { content: string; attachments: Attachment[] }) => {
      let sid = activeId;
      if (!sid) {
        const { data } = await supabase
          .from("ai_tutor_sessions")
          .insert({ user_id: user!.id, title: content.slice(0, 40) || "New chat" })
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
        });
      }
      await supabase
        .from("ai_tutor_sessions")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", sid!);
    },
    onSuccess: () => {
      setDraft("");
      setPendingFiles([]);
      qc.invalidateQueries({ queryKey: ["tutor-messages", activeId] });
      qc.invalidateQueries({ queryKey: ["tutor-sessions"] });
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
      const reply = await runAIStream(history);
      await supabase.from("ai_tutor_messages").delete().eq("id", msg.id);
      if (reply) {
        await supabase.from("ai_tutor_messages").insert({
          session_id: activeId!,
          user_id: user!.id,
          role: "assistant",
          content: reply,
        });
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tutor-messages", activeId] }),
  });


  const handleUpload = async (files: FileList | null, kind: "file" | "image") => {
    if (!files || !user) return;
    const uploaded: Attachment[] = [];
    for (const f of Array.from(files)) {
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

  const copyMsg = async (m: Msg) => {
    await navigator.clipboard.writeText(m.content);
    setCopiedId(m.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const submit = () => {
    const content = draft.trim();
    if (!content && !pendingFiles.length) return;
    send.mutate({ content: content || "(attached files)", attachments: pendingFiles });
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

  return (
    <AppShell>
      <div className="flex h-[calc(100vh-7rem)] gap-3">
        {/* Sidebar */}
        <aside
          className={`${sidebarOpen ? "w-72" : "w-0"} transition-all duration-300 overflow-hidden shrink-0`}
        >
          <div className="h-full bg-card border border-border rounded-3xl p-3 flex flex-col min-h-0 w-72">
            <button
              onClick={() => newSession.mutate()}
              className="flex items-center justify-center gap-2 w-full py-2.5 bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-600 text-white rounded-xl font-semibold text-sm hover:opacity-90 transition mb-3 shadow-sm"
            >
              <Plus className="size-4" /> New chat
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
        <section className="flex-1 bg-card border border-border rounded-3xl flex flex-col min-h-0 overflow-hidden">
          <header className="px-4 sm:px-6 py-3 border-b border-border flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen((s) => !s)}
              className="size-9 rounded-lg hover:bg-muted grid place-items-center"
              aria-label="Toggle sidebar"
            >
              {sidebarOpen ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
            </button>
            <div className="size-9 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 grid place-items-center text-white">
              <Sparkles className="size-4" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="font-heading font-bold text-sm sm:text-base">Anusandhan AI Tutor</h1>
              <p className="text-[11px] text-muted-foreground">
                Patient, step-by-step explanations for any subject
              </p>
            </div>
            <span className="hidden sm:inline-flex text-[10px] font-semibold px-2 py-1 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
              PREVIEW
            </span>
          </header>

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
                  <MessageRow
                    key={m.id}
                    m={m}
                    copied={copiedId === m.id}
                    onCopy={() => copyMsg(m)}
                    onRegenerate={() => regenerate.mutate(m)}
                  />
                ))}
                {send.isPending && <TypingIndicator />}
              </div>
            )}
          </div>

          {/* Composer */}
          <div className="border-t border-border p-3 sm:p-4">
            <div className="max-w-3xl mx-auto">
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
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      submit();
                    }
                  }}
                  placeholder="Message AI Tutor… (Shift+Enter for new line)"
                  rows={1}
                  className="w-full resize-none bg-transparent px-4 pt-3.5 pb-12 text-sm focus:outline-none max-h-[200px]"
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
                    onClick={() => toast("Voice input coming soon", { icon: "🎙️" })}
                    title="Voice input (coming soon)"
                  >
                    <Mic className="size-4" />
                  </ComposerIconBtn>
                </div>
                <button
                  onClick={submit}
                  disabled={(!draft.trim() && !pendingFiles.length) || send.isPending}
                  className="absolute bottom-2 right-2 size-9 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white grid place-items-center disabled:opacity-40 hover:opacity-90 transition shadow-sm"
                  aria-label="Send"
                >
                  <Send className="size-4" />
                </button>
              </div>
              <p className="text-[10px] text-muted-foreground text-center mt-2">
                AI Tutor is in preview. Verify important information independently.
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

function MessageRow({
  m,
  copied,
  onCopy,
  onRegenerate,
}: {
  m: Msg;
  copied: boolean;
  onCopy: () => void;
  onRegenerate: () => void;
}) {
  const isUser = m.role === "user";
  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`size-8 rounded-xl grid place-items-center shrink-0 ${
          isUser
            ? "bg-gradient-to-br from-slate-700 to-slate-900 text-white"
            : "bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white"
        }`}
      >
        {isUser ? <UserIcon className="size-4" /> : <Sparkles className="size-4" />}
      </div>
      <div className={`min-w-0 max-w-[85%] ${isUser ? "items-end" : "items-start"} flex flex-col gap-1.5`}>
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
          className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
            isUser
              ? "bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-tr-md"
              : "bg-surface border border-border rounded-tl-md"
          }`}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap">{m.content}</p>
          ) : (
            <div className="prose prose-sm dark:prose-invert max-w-none prose-pre:bg-slate-900 prose-pre:text-slate-100 prose-pre:rounded-xl prose-code:before:hidden prose-code:after:hidden prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-[0.85em] prose-headings:font-heading">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
            </div>
          )}
        </div>
        {!isUser && (
          <div className="flex items-center gap-1 px-1">
            <button
              onClick={onCopy}
              className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 px-2 py-1 rounded-md hover:bg-muted transition"
            >
              {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              onClick={onRegenerate}
              className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 px-2 py-1 rounded-md hover:bg-muted transition"
            >
              <RefreshCw className="size-3" /> Regenerate
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <div className="size-8 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 grid place-items-center text-white shrink-0">
        <Sparkles className="size-4" />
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
