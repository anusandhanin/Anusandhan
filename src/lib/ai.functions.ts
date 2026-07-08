// Client-side wrappers for AI generators. Each function POSTs to
// `/api/ai/generate` with the user's Supabase access token attached, and
// returns the parsed JSON response.
//
// The call sites pass `{ data: {...} }` (legacy createServerFn signature),
// so each wrapper accepts that same shape for a drop-in swap.

import { supabase } from "@/integrations/supabase/client";
import { classifyAIFailure, logAIError, publishAIDebug } from "@/lib/ai-debug";

const RETRYABLE = new Set(["network", "timeout", "rate_limited", "upstream", "unknown"]);

const FRIENDLY: Record<string, string> = {
  network: "We couldn't reach Raman just now. Check your connection and try again.",
  timeout: "Raman took too long to respond. Please try again in a moment.",
  rate_limited: "Raman is handling a lot of requests. Give it a few seconds and retry.",
  upstream: "The AI service had a hiccup while preparing this. Please try again.",
  provider_auth: "The AI service rejected the request — the key may be invalid.",
  credits_exhausted: "The AI provider is out of credits. Ask an admin to top up, then try again.",
  model_unavailable: "The selected AI model is unavailable. Try again shortly.",
  blocked: "The response was blocked by safety filters.",
  invalid_input: "That request looks malformed. Please adjust and try again.",
  unauthorized: "Sign in again to continue using AI features.",
  unknown: "We couldn't generate a high-quality result right now. Please try again in a moment.",
};

// Ambient exam context — set from `<ExamContextBridge>` at app root when the
// learner has an active exam selection. Every AI call attaches it so
// generators automatically adapt to that exam's syllabus and pattern.
let ambientExamContext: string | null = null;
export function setAmbientExamContext(ctx: string | null) { ambientExamContext = ctx?.trim() || null; }

async function call<TIn, TOut>(kind: string, input: TIn): Promise<TOut> {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) {
    const err = new Error("Sign in to use AI features.") as Error & { code?: string; status?: number };
    err.code = "unauthorized";
    err.status = 401;
    logAIError(err, {
      endpoint: "/api/ai/generate",
      requestStarted: new Date().toISOString(),
      responseReceived: new Date().toISOString(),
      httpStatus: 401,
      errorCode: "unauthorized",
      errorMessage: err.message,
      failureType: "Authentication/API key issue (401/403)",
      request: { kind, ...(input as Record<string, unknown>) },
      provider: "server-selected",
      model: "server-selected",
    });
    throw err;
  }

  const MAX = 3;
  let lastErr: { code: string; message: string; status?: number; response?: unknown; stack?: string } | null = null;
  const providerMeta = { provider: "server-selected", model: "server-selected" };
  for (let attempt = 0; attempt < MAX; attempt++) {
    const debugId = crypto.randomUUID();
    const requestStarted = new Date().toISOString();
    const requestBody: Record<string, unknown> = { kind, ...(input as Record<string, unknown>) };
    if (ambientExamContext && !("examContext" in requestBody)) {
      requestBody.examContext = ambientExamContext;
    }
    let res: Response;
    try {
      res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(requestBody),
      });
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      lastErr = { code: "network", message: "Couldn't reach the AI service.", stack: err.stack };
      logAIError(err, {
        id: debugId,
        endpoint: "/api/ai/generate",
        requestStarted,
        responseReceived: new Date().toISOString(),
        errorCode: "network",
        errorMessage: lastErr.message,
        failureType: "Network error",
        request: requestBody,
        attempt: attempt + 1,
        ...providerMeta,
      });
      if (attempt < MAX - 1) { await new Promise((r) => setTimeout(r, 600 * (attempt + 1))); continue; }
      break;
    }
    const json = await res.json().catch(() => ({} as Record<string, unknown>));
    const responseReceived = new Date().toISOString();
    const meta = (json as { debug?: { provider?: string; model?: string } })?.debug;
    providerMeta.provider = meta?.provider ?? providerMeta.provider;
    providerMeta.model = meta?.model ?? providerMeta.model;
    if (res.ok) {
      publishAIDebug({
        id: debugId,
        endpoint: "/api/ai/generate",
        requestStarted,
        responseReceived,
        httpStatus: res.status,
        request: requestBody,
        response: json,
        attempt: attempt + 1,
        ...providerMeta,
      });
      return json as TOut;
    }
    const errObj = (json as { error?: { code?: string; message?: string } })?.error || {};
    const code = errObj.code || "unknown";
    const upstreamMsg =
      (json as { debug?: { providerMessage?: string; providerErrorType?: string } })?.debug?.providerMessage;
    const friendly = FRIENDLY[code] || FRIENDLY.unknown;
    const message = errObj.message && errObj.message !== `Request failed (${res.status})`
      ? errObj.message
      : upstreamMsg
        ? `${friendly} (${upstreamMsg})`
        : friendly;
    lastErr = {
      code,
      message,
      status: res.status,
      response: json,
      stack: new Error(message).stack,
    };
    publishAIDebug({
      id: debugId,
      endpoint: "/api/ai/generate",
      requestStarted,
      responseReceived,
      httpStatus: res.status,
      errorCode: lastErr.code,
      errorMessage: lastErr.message,
      failureType: classifyAIFailure(res.status, lastErr.code, lastErr.message),
      request: requestBody,
      response: json,
      providerResponse: (json as { debug?: { providerResponse?: unknown } })?.debug?.providerResponse,
      stack: lastErr.stack,
      attempt: attempt + 1,
      ...providerMeta,
    });
    if (!RETRYABLE.has(lastErr.code) || attempt === MAX - 1) break;
    await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
  }
  const err = new Error(lastErr?.message || "The AI couldn't complete that request. Please try again.") as Error & { code?: string; status?: number; response?: unknown };
  err.code = lastErr?.code || "unknown";
  err.status = lastErr?.status;
  err.response = lastErr?.response;
  throw err;
}

type Wrap<I> = (args: { data: I }) => Promise<unknown>;
const wrap = <I>(kind: string): Wrap<I> => ({ data }) => call(kind, data);

export const generateNotes = wrap("notes");
export const generateQuiz = wrap("quiz");
export const generateMockTest = wrap("mock");
export const generateFlashcards = wrap("flashcards");
export const generateStudyPlan = wrap("planner");
export const generateMindMap = wrap("mindmap");
export const generateInfographic = wrap("infographic");
export const solveDoubt = wrap("doubt");

export const generateMentorBriefing = wrap("mentor");
export const generateRecoveryPlan = wrap("recovery");
export const detectWeakTopics = wrap("weakness");
export const recommendStudy = wrap("recommend");
export const generateRevisionPack = wrap("revisionPack");
export const explainQuestion = wrap("explain");
export const analyzeMockAttempt = wrap("mockAnalysis");
export const universalSearchSummarize = wrap("search");
export const generateMissionCoach = wrap<{ context: string }>("missionCoach");

export type RamanCardAction = "explain" | "why" | "example" | "simplify" | "translate" | "mnemonic";
export const ramanCardAction = wrap<{
  action: RamanCardAction;
  front: string;
  back: string;
  subject?: string;
  language?: string;
}>("ramanCard");

export type PyqAttachment = { bucket: string; path: string; name: string; mimeType: string };
export const analyzePyqPaper = wrap<{
  attachments?: PyqAttachment[];
  pastedText?: string;
  topic?: string;
  prompt?: string;
}>("pyq_analyze");
export const generatePyqMock = wrap<{
  dna: Record<string, unknown>;
  totalQuestions: number;
  durationMinutes: number;
  similarity: number;
  difficultyShift: "easier" | "same" | "harder";
  language?: string;
  prompt?: string;
}>("pyq_mock");
