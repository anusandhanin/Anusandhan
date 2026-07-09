// Slice 6 — AI Document Intelligence enrichment step.
//
// Runs after `runIngestionForSource` inserts a new/versioned notification.
// Extends the existing pipeline; does NOT create a second ingestion path.
//
// For every new document we produce:
//   • executive summary        → exam_notifications.ai_summary
//   • impact band (low/med/hi) → exam_notifications.impact
//   • structured intelligence  → exam_notifications.raw_payload.intelligence
//       { keyChanges, importantDates, impactedStages, impactedSubjects,
//         actionItems, studentImpact, confidence }
//
// Downstream (retrieval, notification engine, Raman) already read these
// fields, so no consumer changes are needed.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";
import type { RawNotification } from "./types";

const MODEL = "google/gemini-3-flash-preview";
const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";

export interface DocumentIntelligence {
  summary: string;
  keyChanges: string[];
  importantDates: { label: string; date: string | null }[];
  impactedStages: string[];      // e.g. "prelims", "mains", "interview"
  impactedSubjects: string[];
  actionItems: string[];
  studentImpact: string;
  impact: "low" | "medium" | "high";
  confidence: number;             // 0..1
  model: string;
  generatedAt: string;
}

interface EnrichArgs {
  notificationId: string;
  item: RawNotification;
  examName?: string | null;
}

/** Best-effort enrichment. Never throws — logs and returns null on failure. */
export async function enrichNotification({ notificationId, item, examName }: EnrichArgs): Promise<DocumentIntelligence | null> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return null; // silently skip when AI is unavailable

  const t0 = Date.now();
  const prompt = buildPrompt(item, examName);

  let intel: DocumentIntelligence | null = null;
  try {
    const res = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`AI gateway ${res.status}: ${await res.text()}`);
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const raw = json.choices?.[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw) as Partial<DocumentIntelligence>;
    intel = normalize(parsed);
  } catch (err) {
    console.error("[enrichment] failed", { notificationId, err: err instanceof Error ? err.message : err });
    return null;
  }

  // Persist enrichment. `raw_payload` already exists on the row from the
  // runner; we merge our intelligence blob under `.intelligence` so the
  // original source payload is preserved for versioning/audit.
  const { data: current } = await supabaseAdmin
    .from("exam_notifications")
    .select("raw_payload")
    .eq("id", notificationId)
    .maybeSingle();
  const merged: Json = {
    ...((current?.raw_payload as Record<string, unknown> | null) ?? {}),
    intelligence: intel as unknown as Json,
  };

  await supabaseAdmin
    .from("exam_notifications")
    .update({
      ai_summary: intel.summary,
      impact: intel.impact,
      raw_payload: merged,
    })
    .eq("id", notificationId);

  console.info("[enrichment] ok", {
    notificationId,
    ms: Date.now() - t0,
    impact: intel.impact,
    confidence: intel.confidence,
  });
  return intel;
}

// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are an exam-notification analyst for Indian government recruitment exams.
For each official notification you receive, output a strict JSON object matching this schema:
{
  "summary": string,                       // <= 400 chars, plain, actionable
  "keyChanges": string[],                  // vs prior version if evident, else []
  "importantDates": [{"label": string, "date": string | null}],
  "impactedStages": string[],              // subset of prelims/mains/interview/tier1/tier2/skill/dv/medical
  "impactedSubjects": string[],
  "actionItems": string[],                 // what the student should do next
  "studentImpact": string,                 // 1–2 sentences
  "impact": "low" | "medium" | "high",
  "confidence": number                     // 0..1
}
Return ONLY the JSON object, no prose.`;

function buildPrompt(item: RawNotification, examName?: string | null): string {
  return [
    examName ? `Exam: ${examName}` : null,
    item.notification_type ? `Type: ${item.notification_type}` : null,
    `Title: ${item.title}`,
    item.summary ? `Summary: ${item.summary}` : null,
    item.body ? `Body: ${item.body.slice(0, 4000)}` : null,
    item.application_start ? `Application starts: ${item.application_start}` : null,
    item.application_end ? `Application ends: ${item.application_end}` : null,
    item.event_date ? `Event date: ${item.event_date}` : null,
    item.vacancies_total != null ? `Vacancies: ${item.vacancies_total}` : null,
    item.eligibility ? `Eligibility: ${item.eligibility}` : null,
    item.official_url ? `Source: ${item.official_url}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

function normalize(p: Partial<DocumentIntelligence>): DocumentIntelligence {
  const impact = p.impact === "low" || p.impact === "high" ? p.impact : "medium";
  return {
    summary: (p.summary ?? "").slice(0, 800),
    keyChanges: Array.isArray(p.keyChanges) ? p.keyChanges.slice(0, 12) : [],
    importantDates: Array.isArray(p.importantDates) ? p.importantDates.slice(0, 12) : [],
    impactedStages: Array.isArray(p.impactedStages) ? p.impactedStages.slice(0, 8) : [],
    impactedSubjects: Array.isArray(p.impactedSubjects) ? p.impactedSubjects.slice(0, 12) : [],
    actionItems: Array.isArray(p.actionItems) ? p.actionItems.slice(0, 8) : [],
    studentImpact: (p.studentImpact ?? "").slice(0, 400),
    impact,
    confidence: typeof p.confidence === "number" ? Math.max(0, Math.min(1, p.confidence)) : 0.5,
    model: MODEL,
    generatedAt: new Date().toISOString(),
  };
}
