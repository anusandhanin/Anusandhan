/**
 * RC4 — Floating Raman assistant.
 *
 * A lightweight companion pinned to the viewport that stays minimized
 * by default, expands in-place, preserves conversation across routes,
 * and reads the current UniversalContext so Raman already knows what
 * the student is on.
 */

import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Sparkles, Minimize2, Send, Trash2, Shield, ExternalLink } from "lucide-react";
import { useUniversalContext } from "@/lib/raman-everywhere/context-bus";
import {
  appendTurn, clearConversation, useConversation,
} from "@/lib/raman-everywhere/conversation-memory";
import { usePrivacyFlags, setPrivacyFlag } from "@/lib/raman-everywhere/privacy";
import { AI_ACTIONS, runAiAction } from "@/lib/raman-everywhere/actions";

let externalOpen: ((v?: boolean) => void) | null = null;
export function openRamanAssistant() { externalOpen?.(true); }

export function FloatingRamanAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const ctx = useUniversalContext();
  const conv = useConversation();
  const privacy = usePrivacyFlags();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    externalOpen = (v) => setOpen(v ?? true);
    return () => { externalOpen = null; };
  }, []);

  useEffect(() => {
    if (open && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [open, conv.length]);

  const submit = () => {
    const q = input.trim();
    if (!q) return;
    appendTurn({ role: "user", surface: ctx.surface, content: q, context: privacy.crossWorkspaceMemory ? ctx : undefined });
    appendTurn({
      role: "assistant", surface: ctx.surface,
      content: `Got it. Continue in the Raman workspace to see a grounded answer — I've kept this in your unified memory.`,
    });
    setInput("");
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Raman assistant"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + var(--raman-fab-offset, 5.5rem))" }}
        className="raman-fab fixed right-4 z-40 grid size-12 place-items-center rounded-full bg-foreground text-background shadow-lg hover:opacity-90 transition"
      >
        <Sparkles className="size-5" />
      </button>
    );
  }

  const anchor = ctx.selection || ctx.concept?.title || ctx.chapter?.title || ctx.document?.title || ctx.subject || ctx.exam;

  return (
    <div
      style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + var(--raman-fab-offset, 5.5rem))" }}
      className="raman-fab fixed right-4 z-50 w-[min(380px,92vw)] max-h-[70vh] rounded-2xl border border-border/60 bg-card shadow-2xl flex flex-col overflow-hidden"
    >

      <header className="flex items-center gap-2 px-3 py-2 border-b border-border/60">
        <Sparkles className="size-4 text-primary" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold truncate">Raman</div>
          {anchor && <div className="text-[11px] text-muted-foreground truncate">Context: {anchor}</div>}
        </div>
        <Link to="/raman" className="text-muted-foreground hover:text-foreground" title="Open workspace">
          <ExternalLink className="size-4" />
        </Link>
        <button type="button" aria-label="Clear conversation" onClick={clearConversation} className="text-muted-foreground hover:text-foreground">
          <Trash2 className="size-4" />
        </button>
        <button type="button" aria-label="Minimize" onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground">
          <Minimize2 className="size-4" />
        </button>
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-2 space-y-2 text-sm">
        {conv.length === 0 && (
          <div className="text-xs text-muted-foreground py-4 text-center">
            Ask anything. Raman already knows {anchor ? `you're on “${anchor}”` : "what you're studying"}.
          </div>
        )}
        {conv.slice(-30).map((t) => (
          <div key={t.id} className={t.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div className={`rounded-lg px-2.5 py-1.5 max-w-[85%] whitespace-pre-wrap ${t.role === "user" ? "bg-primary/10 text-foreground" : "bg-muted text-foreground"}`}>
              {t.content}
            </div>
          </div>
        ))}
      </div>

      <div className="px-3 py-1.5 border-t border-border/60 flex gap-1 overflow-x-auto">
        {AI_ACTIONS.slice(0, 6).map((a) => {
          const Icon = a.icon;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => runAiAction({ action: a.id, context: ctx })}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground hover:bg-muted/70"
              title={a.description}
            >
              <Icon className="size-3.5" /> {a.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex items-center gap-2 px-3 py-2 border-t border-border/60">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Raman…"
          className="flex-1 min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          autoFocus
        />
        <button type="submit" aria-label="Send" className="grid size-8 place-items-center rounded-full bg-foreground text-background hover:opacity-90">
          <Send className="size-4" />
        </button>
      </form>

      <div className="px-3 py-1.5 border-t border-border/60 flex items-center gap-2 text-[10px] text-muted-foreground">
        <Shield className="size-3" />
        <label className="inline-flex items-center gap-1 cursor-pointer">
          <input
            type="checkbox"
            checked={privacy.crossWorkspaceMemory}
            onChange={(e) => setPrivacyFlag("crossWorkspaceMemory", e.target.checked)}
          />
          Cross-workspace memory
        </label>
      </div>
    </div>
  );
}
