// Ask Raman — media analysis server function.
//
// Takes a base64-encoded image or PDF and asks the Lovable AI Gateway
// (Gemini vision) to (a) OCR the text and (b) detect the subject and
// question type. Returned in one round-trip so the UI can offer OCR
// review and skip subject-picker friction.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const CHAT_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3-flash-preview";
const MAX_INPUT_BYTES = 15 * 1024 * 1024;

export type AskRamanSubject =
  | "mathematics" | "physics" | "chemistry" | "biology"
  | "english" | "reasoning" | "coding" | "general";

export type AnalyzeMediaResult = {
  text: string;
  confidence: number;      // 0..1
  low_confidence: boolean;
  subject: AskRamanSubject;
  question_type: string;   // e.g. "MCQ", "Numerical", "Descriptive"
  notes: string;
};

const InputSchema = z.object({
  data_url: z.string().min(20),      // "data:<mime>;base64,..."
  filename: z.string().max(200).optional(),
});

const INSTRUCTION = [
  "You are Ask Raman's vision pre-processor for Indian educational material.",
  "You will see one image or PDF containing a question or study material.",
  "Do all of the following in one pass:",
  "  1. Transcribe ALL readable text verbatim in original language (English/Hindi/etc.).",
  "     Preserve equations as plain text (x^2, sqrt(x)). Do not translate or summarize.",
  "  2. Classify the subject as exactly one of: mathematics, physics, chemistry,",
  "     biology, english, reasoning, coding, general.",
  "  3. Classify the question_type as one of: MCQ, Numerical, Descriptive,",
  "     Fill-in-the-blank, Diagram, Passage, Code, Other.",
  "  4. Rate confidence 0..1 for OCR legibility (0.9+ clean, 0.6-0.8 average, <0.5 noisy).",
  "",
  "Return STRICT JSON only:",
  '{ "text": string, "subject": string, "question_type": string,',
  '  "confidence": number, "notes": string }',
].join("\n");

const VALID_SUBJECTS: AskRamanSubject[] = [
  "mathematics", "physics", "chemistry", "biology",
  "english", "reasoning", "coding", "general",
];

export const analyzeAskRamanMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }): Promise<AnalyzeMediaResult> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    const match = /^data:([^;]+);base64,(.+)$/.exec(data.data_url);
    if (!match) throw new Error("Expected a data URL");
    const mime = match[1].toLowerCase();
    const b64 = match[2];
    const approxBytes = Math.floor((b64.length * 3) / 4);
    if (approxBytes > MAX_INPUT_BYTES) {
      throw new Response("File too large (max 15 MB after compression).", { status: 413 });
    }

    const isPdf = mime === "application/pdf";
    const content: any[] = [{ type: "text", text: INSTRUCTION }];
    if (isPdf) {
      content.push({
        type: "file",
        file: {
          filename: data.filename || "document.pdf",
          file_data: `data:application/pdf;base64,${b64}`,
        },
      });
    } else {
      content.push({
        type: "image_url",
        image_url: { url: `data:${mime};base64,${b64}` },
      });
    }

    const res = await fetch(CHAT_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: "user", content }],
        response_format: { type: "json_object" },
      }),
    });
    if (res.status === 429) {
      throw new Response("Rate limit reached — please try again in a moment.", { status: 429 });
    }
    if (res.status === 402) {
      throw new Response("AI credits exhausted. Add credits in workspace settings.", { status: 402 });
    }
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Vision gateway ${res.status}: ${body.slice(0, 300)}`);
    }
    const json = await res.json();
    const raw: string = json?.choices?.[0]?.message?.content ?? "{}";

    let text = "";
    let subject: AskRamanSubject = "general";
    let questionType = "Other";
    let confidence = 0.5;
    let notes = "";
    try {
      const obj = JSON.parse(raw);
      text = typeof obj.text === "string" ? obj.text : "";
      const s = String(obj.subject ?? "general").toLowerCase();
      subject = (VALID_SUBJECTS as string[]).includes(s) ? (s as AskRamanSubject) : "general";
      questionType = typeof obj.question_type === "string" ? obj.question_type : "Other";
      confidence = typeof obj.confidence === "number"
        ? Math.max(0, Math.min(1, obj.confidence))
        : 0.5;
      notes = typeof obj.notes === "string" ? obj.notes : "";
    } catch {
      text = raw;
      confidence = 0.3;
      notes = "Vision response was not valid JSON.";
    }

    return {
      text: text.slice(0, 100_000),
      subject,
      question_type: questionType,
      confidence,
      low_confidence: confidence < 0.6 || text.trim().length < 15,
      notes,
    };
  });
