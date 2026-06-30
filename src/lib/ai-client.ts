// Tiny browser-side helper for the streaming /api/ai/chat endpoint.
// Lives in src/lib/ so it can be imported from any UI route. It never
// touches the AI provider directly — only this thin shim and the secured
// backend talk to Gemini.

import { supabase } from "@/integrations/supabase/client";

export type ChatAttachmentRef = {
  bucket: string;
  path: string;
  name: string;
  mimeType: string;
};

export type ChatTurn = {
  role: "user" | "assistant" | "system";
  content: string;
  attachments?: ChatAttachmentRef[];
};

export type ChatSurface = "tutor" | "doubt" | "mentor" | "homework";

export type ChatStreamHandlers = {
  onDelta: (text: string) => void;
  onDone?: () => void;
  onError?: (err: { code: string; message: string }) => void;
};

function parseStreamEvent(payload: string):
  | { delta?: string; done?: boolean; error?: { code: string; message: string } }
  | null {
  try {
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

export async function streamChat(
  params: {
    messages: ChatTurn[];
    surface?: ChatSurface;
    mode?: string;
    signal?: AbortSignal;
  },
  handlers: ChatStreamHandlers,
) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    handlers.onError?.({ code: "unauthorized", message: "Please sign in to use AI." });
    return;
  }

  let res: Response;
  try {
    res = await fetch("/api/ai/chat", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        messages: params.messages,
        surface: params.surface ?? "tutor",
        mode: params.mode,
      }),
      signal: params.signal,
    });
  } catch {
    handlers.onError?.({ code: "network", message: "Couldn't reach the AI service." });
    return;
  }

  if (!res.ok || !res.body) {
    let err = { code: "upstream", message: "AI service error." };
    try {
      const j = await res.json();
      if (j?.error) err = j.error;
    } catch {
      /* ignore */
    }
    handlers.onError?.(err);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let completed = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let i: number;
      while ((i = buf.indexOf("\n\n")) !== -1) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 2);
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload) continue;
        const evt = parseStreamEvent(payload);
        if (!evt) continue;
        if (evt.delta) handlers.onDelta(evt.delta);
        else if (evt.error) handlers.onError?.(evt.error);
        else if (evt.done && !completed) {
          completed = true;
          handlers.onDone?.();
        }
      }
    }
    if (!completed) handlers.onDone?.();
  } catch (e) {
    if ((e as { name?: string }).name === "AbortError") return;
    handlers.onError?.({ code: "network", message: "Streaming connection dropped." });
  }
}
