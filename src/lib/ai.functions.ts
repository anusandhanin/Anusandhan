// Client-side wrappers for AI generators. Each function POSTs to
// `/api/ai/generate` with the user's Supabase access token attached, and
// returns the parsed JSON response.
//
// The call sites pass `{ data: {...} }` (legacy createServerFn signature),
// so each wrapper accepts that same shape for a drop-in swap.

import { supabase } from "@/integrations/supabase/client";

async function call<TIn, TOut>(kind: string, input: TIn): Promise<TOut> {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) throw new Error("Sign in to use AI features.");
  const res = await fetch("/api/ai/generate", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ kind, ...(input as Record<string, unknown>) }),
  });
  const json = await res.json().catch(() => ({} as Record<string, unknown>));
  if (!res.ok) {
    const msg = (json as { error?: { message?: string } })?.error?.message
      || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return json as TOut;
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
