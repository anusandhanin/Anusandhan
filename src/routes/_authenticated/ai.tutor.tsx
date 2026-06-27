import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useRef, useEffect } from "react";
import { Sparkles, Send, Plus, MessageSquare, Bot, User as UserIcon, Trash2 } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/ai/tutor")({
  head: () => ({ meta: [{ title: "AI Tutor — Anusandhan" }] }),
  component: AITutor,
});

function AITutor() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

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
      return data;
    },
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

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

  const send = useMutation({
    mutationFn: async (content: string) => {
      let sid = activeId;
      if (!sid) {
        const { data } = await supabase
          .from("ai_tutor_sessions")
          .insert({ user_id: user!.id, title: content.slice(0, 40) })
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
      });
      // Placeholder assistant reply until AI is wired up
      await supabase.from("ai_tutor_messages").insert({
        session_id: sid!,
        user_id: user!.id,
        role: "assistant",
        content:
          "🤖 AI Tutor is coming online soon. Your message has been saved — once AI is connected, I'll explain concepts, walk through examples, and quiz you on this topic.",
      });
      await supabase.from("ai_tutor_sessions").update({ updated_at: new Date().toISOString() }).eq("id", sid!);
    },
    onSuccess: () => {
      setDraft("");
      qc.invalidateQueries({ queryKey: ["tutor-messages", activeId] });
      qc.invalidateQueries({ queryKey: ["tutor-sessions"] });
    },
  });

  return (
    <AppShell>
      <div className="grid lg:grid-cols-[260px_1fr] gap-4 h-[calc(100vh-8rem)]">
        <aside className="bg-card border border-border rounded-3xl p-3 flex flex-col min-h-0">
          <button
            onClick={() => newSession.mutate()}
            className="flex items-center justify-center gap-2 w-full py-2.5 bg-brand text-brand-foreground rounded-xl font-semibold text-sm hover:opacity-90 transition mb-3"
          >
            <Plus className="size-4" /> New chat
          </button>
          <div className="overflow-y-auto flex-1 space-y-1">
            {sessions.map((s) => (
              <div
                key={s.id}
                className={`group flex items-center gap-2 px-3 py-2 rounded-xl cursor-pointer text-sm ${activeId === s.id ? "bg-brand-soft text-brand" : "hover:bg-muted"}`}
                onClick={() => setActiveId(s.id)}
              >
                <MessageSquare className="size-4 shrink-0" />
                <span className="truncate flex-1">{s.title}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); deleteSession.mutate(s.id); }}
                  className="opacity-0 group-hover:opacity-100 transition"
                >
                  <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                </button>
              </div>
            ))}
            {!sessions.length && (
              <div className="text-center text-xs text-muted-foreground p-6">No chats yet. Start one!</div>
            )}
          </div>
        </aside>

        <section className="bg-card border border-border rounded-3xl flex flex-col min-h-0">
          <header className="px-6 py-4 border-b border-border flex items-center gap-3">
            <div className="size-10 rounded-xl bg-brand-soft text-brand grid place-items-center">
              <Sparkles className="size-5" />
            </div>
            <div>
              <h1 className="font-heading font-bold">AI Tutor</h1>
              <p className="text-xs text-muted-foreground">Ask anything. Get patient, step-by-step explanations.</p>
            </div>
          </header>

          <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
            {!messages.length && (
              <div className="max-w-md mx-auto text-center mt-12">
                <div className="size-16 mx-auto rounded-2xl bg-brand-soft text-brand grid place-items-center mb-4">
                  <Bot className="size-8" />
                </div>
                <h2 className="font-heading text-xl font-bold mb-2">How can I help you study?</h2>
                <p className="text-sm text-muted-foreground mb-6">Try one of these prompts to get started.</p>
                <div className="grid gap-2">
                  {[
                    "Explain photosynthesis like I'm 12",
                    "Quiz me on Newton's laws",
                    "Summarize World War II in 5 points",
                    "Help me solve quadratic equations",
                  ].map((p) => (
                    <button
                      key={p}
                      onClick={() => setDraft(p)}
                      className="px-4 py-3 text-sm text-left bg-surface border border-border rounded-xl hover:border-brand transition"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={`flex gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
                <div className={`size-9 rounded-xl grid place-items-center shrink-0 ${m.role === "user" ? "bg-brand text-brand-foreground" : "bg-brand-soft text-brand"}`}>
                  {m.role === "user" ? <UserIcon className="size-4" /> : <Bot className="size-4" />}
                </div>
                <div className={`max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${m.role === "user" ? "bg-brand text-brand-foreground" : "bg-surface border border-border"}`}>
                  {m.content}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); if (draft.trim()) send.mutate(draft.trim()); }}
            className="p-4 border-t border-border flex gap-2"
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask your AI tutor anything…"
              className="flex-1 px-4 py-3 bg-surface border border-border rounded-2xl text-sm focus:outline-none focus:border-brand"
            />
            <button
              type="submit"
              disabled={!draft.trim() || send.isPending}
              className="px-5 bg-brand text-brand-foreground rounded-2xl font-semibold text-sm hover:opacity-90 transition disabled:opacity-50 flex items-center gap-2"
            >
              <Send className="size-4" /> Send
            </button>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
