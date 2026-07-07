import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  MessagesSquare, Sparkles, Send, ArrowRight, BookOpen, Layers, Wand2,
  Bookmark, RefreshCw, Loader2, User,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { LoadingState } from "@/components/ui/state";
import { MarkdownView } from "@/components/ai/markdown-view";
import { supabase } from "@/integrations/supabase/client";
import { streamChat, type ChatCitation } from "@/lib/ai-client";
import { CitationsPanel } from "@/components/ai/citations-panel";
import { toast } from "sonner";
import type { StudyHub } from "@/lib/study-hubs";

type Msg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  metadata?: { citations?: ChatCitation[] } | null;
};

// A stable, per-hub session title so returning to the Study Hub restores the
// same Raman conversation. Existing standalone Raman sessions are untouched.
const hubSessionTitle = (hub: StudyHub) => `Study Hub · ${hub.title}`;

const SUGGESTIONS = [
  "Explain this chapter simply",
  "Teach me step by step",
  "Give real-world examples",
  "Compare the key concepts",
  "Why does this happen?",
  "Explain like I'm 10",
  "Test my understanding",
  "Ask me a question",
  "Find my misconceptions",
  "Summarize today's lesson",
  "Give memory tricks",
  "Teach me in Hindi",
];

function buildSystemPrompt(hub: StudyHub) {
  const bits = [
    `You are Raman, the student's personal AI teacher inside their "${hub.title}" Study Hub.`,
    hub.subject ? `Subject: ${hub.subject}.` : "",
    hub.exam ? `Exam context: ${hub.exam}.` : "",
    hub.chapter ? `Chapter: ${hub.chapter}.` : "",
    hub.difficulty ? `Difficulty level: ${hub.difficulty}.` : "",
    "",
    "You are continuing an ongoing lesson — never ask what topic they're studying; you already know.",
    "Teach in a warm, calm, clear voice. Prefer short paragraphs, small examples, and headings when helpful.",
    "Occasionally guide the lesson: suggest what to try next, or offer a 1-question check for understanding.",
    "Use markdown. Use $...$ / $$...$$ for math. Never dump generic disclaimers.",
  ];
  return bits.filter(Boolean).join("\n");
}

async function findOrCreateSession(userId: string, hub: StudyHub): Promise<string> {
  const title = hubSessionTitle(hub);
  const { data: existing } = await supabase
    .from("ai_tutor_sessions")
    .select("id")
    .eq("user_id", userId)
    .eq("title", title)
    .order("created_at", { ascending: false })
    .limit(1);
  if (existing && existing.length > 0) return existing[0].id;
  const { data, error } = await supabase
    .from("ai_tutor_sessions")
    .insert({ user_id: userId, title })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Couldn't start the conversation");
  return data.id;
}

export function DiscussStage({
  hub, slug, userId,
}: { hub: StudyHub; slug: string; userId: string }) {
  const qc = useQueryClient();

  const { data: sessionId } = useQuery({
    queryKey: ["hub-discuss-session", userId, hub.id],
    queryFn: () => findOrCreateSession(userId, hub),
    enabled: !!userId,
  });

  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["hub-discuss-messages", sessionId],
    queryFn: async (): Promise<Msg[]> => {
      if (!sessionId) return [];
      const { data, error } = await supabase
        .from("ai_tutor_messages")
        .select("id, role, content, created_at, metadata")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant",
        content: m.content,
        created_at: m.created_at,
        metadata: (m as { metadata?: Msg["metadata"] }).metadata ?? null,
      }));
    },
    enabled: !!sessionId,
  });

  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState<string | null>(null);
  const [streamingCitations, setStreamingCitations] = useState<ChatCitation[]>([]);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const systemPrompt = useMemo(() => buildSystemPrompt(hub), [hub]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, streaming]);

  const send = useMutation({
    mutationFn: async (content: string) => {
      if (!sessionId) throw new Error("No conversation yet");
      const { data: userMsg, error: uErr } = await supabase
        .from("ai_tutor_messages")
        .insert({ session_id: sessionId, user_id: userId, role: "user", content })
        .select("id, role, content, created_at")
        .single();
      if (uErr || !userMsg) throw new Error(uErr?.message ?? "Couldn't send");
      qc.setQueryData<Msg[]>(["hub-discuss-messages", sessionId], (old = []) => [
        ...old, userMsg as Msg,
      ]);

      const history = [
        { role: "system" as const, content: systemPrompt },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: "user" as const, content },
      ];
      setStreaming("");
      setStreamingCitations([]);
      const errBox: { current: { code: string; message: string } | null } = { current: null };
      let acc = "";
      let capturedCites: ChatCitation[] = [];
      await streamChat(
        { surface: "tutor", messages: history },
        {
          onDelta: (t) => { acc += t; setStreaming(acc); },
          onCitations: (c) => { capturedCites = c; setStreamingCitations(c); },
          onError: (e) => { errBox.current = e; },
        },
      );
      if (errBox.current && !acc) throw new Error(errBox.current.message);
      const reply = acc || "I couldn't generate a response — try again.";
      const { error: aErr } = await supabase.from("ai_tutor_messages").insert({
        session_id: sessionId, user_id: userId, role: "assistant", content: reply,
        ...(capturedCites.length > 0 ? { metadata: { citations: capturedCites } as never } : {}),
      });
      if (aErr) throw new Error(aErr.message);
      await supabase.from("ai_tutor_sessions")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", sessionId);
    },
    onSuccess: () => {
      setDraft("");
      setStreaming(null);
      setStreamingCitations([]);
      qc.invalidateQueries({ queryKey: ["hub-discuss-messages", sessionId] });
      setTimeout(() => textareaRef.current?.focus(), 20);
    },
    onError: (e: Error) => {
      setStreaming(null);
      setStreamingCitations([]);
      toast.error(e.message || "Raman couldn't respond.");
    },
  });

  const submitDraft = () => {
    const c = draft.trim();
    if (!c || send.isPending) return;
    send.mutate(c);
  };

  const encoded = encodeURIComponent(hub.title);
  const busy = send.isPending || streaming !== null;

  return (
    <div className="grid gap-6">
      {/* Chapter context banner */}
      <Card className="p-5 bg-gradient-to-br from-primary/5 via-transparent to-transparent border-primary/20">
        <div className="flex items-start gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <MessagesSquare className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <div className="text-[11px] uppercase tracking-widest font-bold text-primary">
                Discussing
              </div>
              {hub.subject && <Badge variant="secondary" className="text-[10px]">{hub.subject}</Badge>}
              {hub.exam && <Badge variant="secondary" className="text-[10px]">{hub.exam}</Badge>}
              {hub.difficulty && <Badge variant="outline" className="text-[10px]">{hub.difficulty}</Badge>}
            </div>
            <h2 className="mt-1 text-lg font-semibold">{hub.title}</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Raman remembers this conversation. Return anytime and continue where you left off.
            </p>
          </div>
        </div>
      </Card>

      {/* Conversation */}
      <Card className="p-0 overflow-hidden">
        <div
          ref={scrollerRef}
          className="max-h-[62vh] min-h-[42vh] overflow-y-auto px-4 md:px-8 py-6 space-y-6"
        >
          {isLoading ? (
            <LoadingState label="Loading your conversation…" />
          ) : messages.length === 0 && streaming === null ? (
            <EmptyDiscuss hub={hub} onPick={(s) => send.mutate(s)} busy={busy} />
          ) : (
            <>
              {messages.map((m) => (
                <div key={m.id} className="space-y-2">
                  <MessageBubble msg={m} hub={hub} slug={slug} />
                  {m.role === "assistant" && (m.metadata?.citations?.length ?? 0) > 0 ? (
                    <CitationsPanel citations={m.metadata!.citations!} />
                  ) : null}
                </div>
              ))}
              {streaming !== null && (
                <div className="space-y-2">
                  <MessageBubble
                    msg={{ id: "streaming", role: "assistant", content: streaming || "…", created_at: "" }}
                    hub={hub}
                    slug={slug}
                    streaming
                  />
                  {streamingCitations.length > 0 ? <CitationsPanel citations={streamingCitations} /> : null}
                </div>
              )}
            </>
          )}
        </div>

        {/* Suggested chips (always available) */}
        {messages.length > 0 && (
          <div className="border-t border-border/60 px-4 md:px-6 py-3 flex flex-wrap gap-2 bg-muted/30">
            {SUGGESTIONS.slice(0, 6).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => !busy && send.mutate(s)}
                disabled={busy}
                className="text-xs rounded-full border border-border bg-background px-3 py-1.5 hover:bg-muted transition-colors disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <div className="border-t border-border/60 p-3 md:p-4">
          <div className="flex items-end gap-2">
            <Textarea
              ref={textareaRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submitDraft(); }
              }}
              placeholder={`Ask Raman about ${hub.title}…`}
              className="min-h-[56px] resize-none"
              disabled={busy}
            />
            <Button onClick={submitDraft} disabled={busy || !draft.trim()} size="lg">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </Card>

      {/* Continue journey */}
      <Card className="p-5 flex flex-col md:flex-row md:items-center gap-4 justify-between">
        <div>
          <div className="font-semibold">Ready to practice what you've learned?</div>
          <p className="text-sm text-muted-foreground">
            Turn this discussion into questions in the Apply stage.
          </p>
        </div>
        <Link to="/study-hub/$topic" params={{ topic: slug }} search={{ stage: "apply" }}>
          <Button size="lg">Continue to Apply <ArrowRight className="w-4 h-4 ml-2" /></Button>
        </Link>
      </Card>
    </div>
  );
}

function EmptyDiscuss({
  hub, onPick, busy,
}: { hub: StudyHub; onPick: (s: string) => void; busy: boolean }) {
  return (
    <div className="max-w-2xl mx-auto text-center py-10">
      <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
        <Sparkles className="w-6 h-6" />
      </div>
      <h3 className="mt-4 text-xl font-semibold">Start a conversation about {hub.title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">
        Pick a starting point — Raman will teach from here.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => !busy && onPick(s)}
            disabled={busy}
            className="text-sm rounded-full border border-border bg-background px-3.5 py-2 hover:bg-muted transition-colors disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}

function MessageBubble({
  msg, hub, slug, streaming,
}: { msg: Msg; hub: StudyHub; slug: string; streaming?: boolean }) {
  if (msg.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="flex items-start gap-2 max-w-[80%]">
          <div className="rounded-2xl bg-primary text-primary-foreground px-4 py-2.5 text-sm shadow-sm">
            {msg.content}
          </div>
          <div className="mt-0.5 grid size-7 place-items-center rounded-full bg-muted text-muted-foreground shrink-0">
            <User className="w-3.5 h-3.5" />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex justify-start">
      <div className="flex items-start gap-3 max-w-[92%] w-full">
        <div className="mt-0.5 grid size-7 place-items-center rounded-full bg-primary/10 text-primary shrink-0">
          <Sparkles className="w-3.5 h-3.5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="rounded-2xl bg-muted/40 border border-border/60 px-4 py-3">
            <MarkdownView text={msg.content} />
            {streaming && <span className="inline-block w-1.5 h-4 bg-primary/70 align-middle animate-pulse ml-0.5" />}
          </div>
          {!streaming && msg.content.length > 40 && (
            <AssistantActions hub={hub} slug={slug} />
          )}
        </div>
      </div>
    </div>
  );
}

function AssistantActions({ hub, slug }: { hub: StudyHub; slug: string }) {
  const search = { topic: hub.title } as never;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      <Link to="/ai/flashcards-studio" search={search}>
        <Button size="sm" variant="ghost" className="h-7 text-xs">
          <Layers className="w-3 h-3 mr-1" /> Flashcards
        </Button>
      </Link>
      <Link to="/ai/quiz-studio" search={search}>
        <Button size="sm" variant="ghost" className="h-7 text-xs">
          <Wand2 className="w-3 h-3 mr-1" /> Quiz
        </Button>
      </Link>
      <Link to="/study-hub/$topic" params={{ topic: slug }} search={{ stage: "learn" }}>
        <Button size="sm" variant="ghost" className="h-7 text-xs">
          <BookOpen className="w-3 h-3 mr-1" /> Update notes
        </Button>
      </Link>
      <Link to="/study-hub/$topic" params={{ topic: slug }} search={{ stage: "revise" }}>
        <Button size="sm" variant="ghost" className="h-7 text-xs">
          <Bookmark className="w-3 h-3 mr-1" /> Add to revision
        </Button>
      </Link>
    </div>
  );
}
