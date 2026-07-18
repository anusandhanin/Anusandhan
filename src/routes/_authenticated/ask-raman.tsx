import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Sparkles, Send, Paperclip, Plus, Trash2, Lightbulb, X,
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

export const Route = createFileRoute("/_authenticated/ask-raman")({
  head: () => ({
    meta: [
      { title: "Ask Raman — Anusandhan" },
      {
        name: "description",
        content:
          "Ask Raman anything — type a question, paste a problem, upload a worksheet, or snap a photo. Get step-by-step, exam-ready explanations grounded in your syllabus.",
      },
      { property: "og:title", content: "Ask Raman — Anusandhan" },
      {
        property: "og:description",
        content:
          "Your always-on study companion. Ask by text, image, or file and get grounded answers with citations.",
      },
    ],
  }),
  component: AskRaman,
});

function AskRaman() {
  const [threads, setThreads] = useState<DoubtThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [mode, setMode] = useState<DoubtMode>("step");
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [streamingAnswer, setStreamingAnswer] = useState("");
  const [streamingCitations, setStreamingCitations] = useState<ChatCitation[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const active = threads.find((t) => t.id === activeId) || null;

  useEffect(() => {
    const t = loadDoubts();
    setThreads(t);
    if (t.length) setActiveId(t[0].id);
  }, []);
  useEffect(() => { saveDoubts(threads); }, [threads]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [active?.messages.length, busy]);
  useEffect(() => { setRamanBusy(busy); }, [busy]);


  const newThread = () => {
    const t: DoubtThread = {
      id: crypto.randomUUID(), title: "New question",
      messages: [], createdAt: Date.now(), updatedAt: Date.now(),
    };
    setThreads([t, ...threads]);
    setActiveId(t.id);
  };

  const removeThread = (id: string) => {
    const next = threads.filter((t) => t.id !== id);
    setThreads(next);
    if (activeId === id) setActiveId(next[0]?.id ?? null);
  };

  const send = useCallback(async (override?: string) => {
    if (busy) return;
    const text = override ?? input;
    if (!text.trim() && files.length === 0) return;
    let cur = active;
    if (!cur) {
      cur = { id: crypto.randomUUID(), title: text.slice(0, 40) || "New question", messages: [], createdAt: Date.now(), updatedAt: Date.now() };
      setThreads((p) => [cur!, ...p]);
      setActiveId(cur.id);
    }
    const userMsg: DoubtMessage = {
      id: crypto.randomUUID(), role: "user", text, mode,
      attachments: files.map((f) => ({ name: f.name, type: f.type })),
      createdAt: Date.now(),
    };
    setThreads((prev) => prev.map((t) => t.id === cur!.id
      ? { ...t, title: t.messages.length ? t.title : (text.slice(0, 40) || "New question"), messages: [...t.messages, userMsg], updatedAt: Date.now() }
      : t));
    const q = text;
    if (override == null) setInput("");
    setFiles([]);
    setStreamingAnswer("");
    setStreamingCitations([]);
    setBusy((previous) => (previous ? previous : true));

    let answer = "";
    let capturedCitations: ChatCitation[] = [];
    try {
      const { supabase: sb } = await import("@/integrations/supabase/client");
      const { data: u } = await sb.auth.getUser();
      const uidUser = u.user?.id;
      const attachments: { bucket: string; path: string; name: string; mimeType: string }[] = [];
      if (uidUser) for (const f of files) {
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
    setBusy((previous) => (previous ? false : previous));
    void (async () => {
      await recordLearningEvent({
        event_type: "doubt_solved",
        source: "ask-raman",
        subtopic: mode,
        metadata: { thread_id: cur!.id, attachments: files.length },
      });
      await syncMissionProgress();
    })();
  }, [active, busy, files, input, mode]);

  useEffect(() => onRamanAction(({ prompt }) => { void send(prompt); }), [send]);


  return (
    <AppShell>
      <PageCanvas>
      <div className="grid lg:grid-cols-[260px_1fr] gap-4 -mt-2">
        {/* Sidebar */}
        <aside className={`${sidebarOpen ? "fixed inset-0 z-40 bg-background p-4" : "hidden"} lg:relative lg:block lg:inset-auto lg:p-0`}
          aria-label="Ask Raman conversations">
          <div className="bg-card border border-border rounded-2xl p-3 h-full lg:max-h-[calc(100vh-7rem)] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Conversations</span>
              <button onClick={() => setSidebarOpen(false)} className="lg:hidden size-7 grid place-items-center rounded-full hover:bg-muted" aria-label="Close conversations"><X className="size-4" /></button>
            </div>
            <button onClick={newThread} className="w-full mb-3 px-3 py-2 rounded-xl bg-brand text-brand-foreground text-sm font-semibold flex items-center gap-2 justify-center">
              <Plus className="size-4" /> New question
            </button>
            {threads.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">No conversations yet.</p>
            ) : threads.map((t) => (
              <div key={t.id} className={`group flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer text-sm ${activeId === t.id ? "bg-brand-soft text-brand" : "hover:bg-muted"}`}
                onClick={() => { setActiveId(t.id); setSidebarOpen(false); }}>
                <Sparkles className="size-3.5 shrink-0" />
                <span className="flex-1 truncate">{t.title}</span>
                <button onClick={(e) => { e.stopPropagation(); removeThread(t.id); }} className="opacity-0 group-hover:opacity-100 size-6 grid place-items-center rounded hover:bg-background" aria-label={`Delete ${t.title}`}>
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))}
          </div>
        </aside>

        {/* Main */}
        <section className="min-w-0" aria-label="Ask Raman">
          <header className="flex items-center gap-3 mb-4">
            <button className="lg:hidden size-9 grid place-items-center rounded-full bg-muted" onClick={() => setSidebarOpen(true)} aria-label="Open conversations">
              <Sparkles className="size-4" />
            </button>
            <div className="size-12 rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 text-white grid place-items-center shadow-lg">
              <Lightbulb className="size-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="font-heading text-2xl font-bold">Ask Raman</h1>
              <p className="text-xs text-muted-foreground">Ask anything. Upload anything. Choose how you want it explained.</p>
            </div>
          </header>

          {/* Mode chips */}
          <div className="flex gap-2 overflow-x-auto pb-2 mb-3" role="tablist" aria-label="Answer style">
            {DOUBT_MODES.map((m) => (
              <button key={m.id} onClick={() => setMode(m.id)}
                role="tab"
                aria-selected={mode === m.id}
                className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition ${mode === m.id ? "bg-brand text-brand-foreground border-brand" : "bg-card border-border text-muted-foreground hover:text-foreground"}`}>
                <span>{m.icon}</span> {m.label}
              </button>
            ))}
          </div>

          {/* Chat area */}
          <div className="bg-card border border-border rounded-3xl p-4 min-h-[50vh] max-h-[60vh] overflow-y-auto space-y-4" aria-live="polite">
            {!active || active.messages.length === 0 ? (
              <EmptyState />
            ) : active.messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${m.role === "user" ? "bg-brand text-brand-foreground" : "bg-muted"}`}>
                  {m.attachments && m.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {m.attachments.map((a, i) => (
                        <span key={i} className="text-[10px] px-2 py-0.5 rounded-full bg-background/30 font-medium">📎 {a.name}</span>
                      ))}
                    </div>
                  )}
                  {m.role === "user" ? (
                    <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>
                  ) : (
                    <>
                      <InteractiveMessage
                        id={m.id}
                        text={m.text}
                        onAction={(p) => void send(p)}
                      />
                      {(m.metadata?.citations?.length ?? 0) > 0 ? (
                        <CitationsPanel citations={m.metadata!.citations!} className="mt-3" />
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-start">
                <div className="max-w-[85%] bg-muted rounded-2xl px-4 py-3 text-sm">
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
                    <div className="flex gap-1" aria-label="Raman is thinking">
                      <span className="size-2 bg-brand rounded-full animate-bounce" />
                      <span className="size-2 bg-brand rounded-full animate-bounce [animation-delay:120ms]" />
                      <span className="size-2 bg-brand rounded-full animate-bounce [animation-delay:240ms]" />
                    </div>
                  )}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer */}
          <div className="mt-3 bg-card border border-border rounded-3xl p-3">
            {files.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {files.map((f, i) => (
                  <span key={i} className="text-[10px] px-2 py-1 rounded-full bg-muted flex items-center gap-1">
                    📎 {f.name}
                    <button onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}><X className="size-3" /></button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex items-end gap-2">
              <label className="size-10 shrink-0 grid place-items-center rounded-xl hover:bg-muted cursor-pointer" aria-label="Attach files">
                <Paperclip className="size-4" />
                <input type="file" multiple className="hidden"
                  accept=".pdf,image/*,.doc,.docx,.txt"
                  onChange={(e) => setFiles((p) => [...p, ...Array.from(e.target.files || [])])} />
              </label>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                rows={1}
                aria-label="Ask Raman a question"
                placeholder="Ask Raman anything — type a question or describe the uploaded material…"
                className="flex-1 resize-none bg-transparent outline-none text-sm py-2 max-h-32"
              />
              <button onClick={() => void send()} disabled={busy || (!input.trim() && files.length === 0)}
                aria-label="Send question to Raman"
                className="size-10 shrink-0 grid place-items-center rounded-xl bg-brand text-brand-foreground disabled:opacity-40">
                <Send className="size-4" />
              </button>
            </div>
          </div>
        </section>
      </div>
          </PageCanvas>
    </AppShell>
  );
}

function EmptyState() {
  const samples = [
    "Solve: ∫ x² sin(x) dx step-by-step",
    "Explain photosynthesis simply",
    "Why is the sky blue? (teacher mode)",
    "Marking scheme: Newton's Third Law (exam mode)",
  ];
  return (
    <div className="text-center py-10">
      <div className="size-16 mx-auto rounded-2xl bg-gradient-to-br from-blue-500 to-violet-600 grid place-items-center text-white mb-3">
        <Lightbulb className="size-8" />
      </div>
      <h2 className="font-heading text-xl font-bold mb-1">What would you like to ask Raman?</h2>
      <p className="text-sm text-muted-foreground mb-5">Type a question, paste a problem, or upload a worksheet.</p>
      <div className="grid sm:grid-cols-2 gap-2 max-w-xl mx-auto">
        {samples.map((s) => (
          <div key={s} className="px-3 py-2.5 text-xs rounded-xl bg-muted text-left text-muted-foreground">{s}</div>
        ))}
      </div>
    </div>
  );
}
