// Tiny browser-side helper for the streaming /api/ai/chat endpoint.
// Lives in src/lib/ so it can be imported from any UI route. It never
// touches the AI provider directly — only this thin shim and the secured
// backend talk to Gemini.

import { supabase } from "@/integrations/supabase/client";
import { classifyAIFailure, logAIError, publishAIDebug } from "@/lib/ai-debug";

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

export type ChatCitation = {
  id: string;
  document_id: string;
  document_title: string | null;
  kind: string;
  title: string | null;
  page_start: number | null;
  page_end: number | null;
  similarity: number;
};

export type PyqInsightSimilar = {
  question_id: string;
  stem: string;
  year: number | null;
  exam_id: string | null;
  marks: number | null;
  difficulty: string | null;
  question_type: string | null;
  similarity: number;
};

export type PyqInsightConcept = {
  concept_id: string | null;
  title: string | null;
  frequency: number;
  predicted_importance: number;
  trend_slope: number | null;
};

export type PyqInsight = {
  found: boolean;
  low_confidence: boolean;
  asked_count: number;
  years: number[];
  trend: "increasing" | "decreasing" | "stable" | "unknown";
  importance: { score: number; reasons: string[] };
  similar: PyqInsightSimilar[];
  concepts: PyqInsightConcept[];
  exam_id: string | null;
  subject: string | null;
  topic_hint: string;
  analytics: { latency_ms: number; hit_rate: 0 | 1 };
};

export type ChatStreamHandlers = {
  onDelta: (text: string) => void;
  onDone?: () => void;
  onError?: (err: { code: string; message: string }) => void;
  onCitations?: (citations: ChatCitation[]) => void;
  onPyqInsight?: (insight: PyqInsight) => void;
};

type StreamError = {
  code: string;
  message: string;
  provider?: string;
  model?: string;
  providerStatus?: number;
  providerResponse?: unknown;
};

function parseStreamEvent(payload: string):
  | { delta?: string; done?: boolean; error?: StreamError; citations?: ChatCitation[]; pyq_insight?: PyqInsight }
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
    chapter?: string;
    subject?: string;
    concept?: string;
    conversationId?: string;
  },
  handlers: ChatStreamHandlers,
) {
  const debugId = crypto.randomUUID();
  const requestStarted = new Date().toISOString();
  const requestBody: Record<string, unknown> = {
    messages: params.messages,
    surface: params.surface ?? "tutor",
    mode: params.mode,
  };
  if (params.chapter) requestBody.chapter = params.chapter;
  if (params.subject) requestBody.subject = params.subject;
  if (params.concept) requestBody.concept = params.concept;
  if (params.conversationId) requestBody.conversationId = params.conversationId;

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    const message = "Please sign in to use AI.";
    logAIError(new Error(message), {
      id: debugId,
      endpoint: "/api/ai/chat",
      surface: params.surface ?? "tutor",
      requestStarted,
      responseReceived: new Date().toISOString(),
      httpStatus: 401,
      errorCode: "unauthorized",
      errorMessage: message,
      failureType: "Authentication/API key issue (401/403)",
      request: requestBody,
      provider: "server-selected",
      model: "server-selected",
    });
    handlers.onError?.({ code: "unauthorized", message });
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
      body: JSON.stringify(requestBody),
      signal: params.signal,
    });
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    logAIError(err, {
      id: debugId,
      endpoint: "/api/ai/chat",
      surface: params.surface ?? "tutor",
      requestStarted,
      responseReceived: new Date().toISOString(),
      errorCode: "network",
      errorMessage: "Couldn't reach the AI service.",
      failureType: "Network error",
      request: requestBody,
      provider: "server-selected",
      model: "server-selected",
    });
    handlers.onError?.({ code: "network", message: "Couldn't reach the AI service." });
    return;
  }

  if (!res.ok || !res.body) {
    let err = { code: "upstream", message: "AI service error." };
    let responseBody: unknown = null;
    let provider = "server-selected";
    let model = "server-selected";
    let debugPayload: Record<string, unknown> | undefined;
    try {
      const j = await res.json();
      responseBody = j;
      if (j?.error) err = j.error;
      if (j?.debug) debugPayload = j.debug as Record<string, unknown>;
      if (j?.debug?.provider) provider = j.debug.provider;
      if (j?.debug?.model) model = j.debug.model;
    } catch {
      /* ignore */
    }
    publishAIDebug({
      id: debugId,
      endpoint: "/api/ai/chat",
      surface: params.surface ?? "tutor",
      requestStarted,
      responseReceived: new Date().toISOString(),
      httpStatus: res.status,
      errorCode: err.code,
      errorMessage: err.message,
      failureType: classifyAIFailure(res.status, err.code, err.message),
      request: requestBody,
      response: responseBody,
      providerResponse: debugPayload,
      provider,
      model,
      stack: new Error(err.message).stack,
    });
    handlers.onError?.(err);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let completed = false;
  let provider = res.headers.get("x-ai-provider") ?? "server-selected";
  let model = res.headers.get("x-ai-model") ?? "server-selected";
  let providerResponse: unknown;
  let finalError: StreamError | null = null;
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
        else if (evt.citations && Array.isArray(evt.citations)) {
          handlers.onCitations?.(evt.citations);
        }
        else if (evt.pyq_insight) {
          handlers.onPyqInsight?.(evt.pyq_insight);
        }
        else if (evt.error) {
          const streamError: StreamError = evt.error;
          finalError = streamError;
          provider = streamError.provider ?? provider;
          model = streamError.model ?? model;
          providerResponse = streamError.providerResponse;
          handlers.onError?.(evt.error);
        }
        else if (evt.done && !completed) {
          completed = true;
          handlers.onDone?.();
        }
      }
    }
    if (!completed) handlers.onDone?.();
  } catch (e) {
    if ((e as { name?: string }).name === "AbortError") return;
    const err = e instanceof Error ? e : new Error(String(e));
    logAIError(err, {
      id: debugId,
      endpoint: "/api/ai/chat",
      surface: params.surface ?? "tutor",
      requestStarted,
      responseReceived: new Date().toISOString(),
      httpStatus: res.status,
      errorCode: "network",
      errorMessage: "Streaming connection dropped.",
      failureType: "Network error",
      request: requestBody,
      provider,
      model,
    });
    handlers.onError?.({ code: "network", message: "Streaming connection dropped." });
    return;
  }
  publishAIDebug({
    id: debugId,
    endpoint: "/api/ai/chat",
    surface: params.surface ?? "tutor",
    requestStarted,
    responseReceived: new Date().toISOString(),
    httpStatus: finalError?.providerStatus ?? res.status,
    errorCode: finalError?.code,
    errorMessage: finalError?.message,
    failureType: finalError ? classifyAIFailure(finalError.providerStatus ?? res.status, finalError.code, finalError.message) : undefined,
    request: requestBody,
    response: finalError ? { error: finalError } : { done: true },
    providerResponse,
    provider,
    model,
    stack: finalError ? new Error(finalError.message).stack : undefined,
  });
}
