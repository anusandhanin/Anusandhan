// OCR for the Content Intelligence Pipeline.
//
// Runs inside the Cloudflare Worker SSR runtime. Uses the Lovable AI Gateway
// (Gemini multimodal) to recover text from scanned PDFs and images. Returns
// the recovered text plus a coarse confidence score. Callers use the score
// to decide whether to trust the text or flag the document for review.
//
// Supported input:
//   application/pdf         → sent as a `file` block (Gemini accepts PDF)
//   image/*                 → sent as `image_url` with a base64 data URL
//
// Language: Gemini natively handles Hindi + English, plus most Indic scripts.

const CHAT_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const OCR_MODEL = "google/gemini-3-flash-preview";
const MAX_INPUT_BYTES = 15 * 1024 * 1024; // 15 MB — gateway/provider payload cap
const MAX_OCR_TEXT = 500_000;

export type OcrResult = {
  text: string;
  confidence: number; // 0..1 — model-reported average confidence
  low_confidence: boolean;
  warnings: string[];
};

// Chunked base64 encoder — safe for large binaries on Workers where
// String.fromCharCode(...largeArray) blows the call stack.
function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk) as unknown as number[]);
  }
  return btoa(binary);
}

async function callOcrGateway(messages: unknown): Promise<any> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");
  const res = await fetch(CHAT_URL, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: OCR_MODEL,
      messages,
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`OCR gateway ${res.status}: ${text.slice(0, 400)}`);
  }
  return res.json();
}

const OCR_INSTRUCTION = [
  "You are Anusandhan's OCR engine for Indian educational material.",
  "Transcribe ALL readable text from this document, preserving reading order,",
  "paragraphs, headings, question numbers, and equations (use plain-text math",
  "like x^2 or sqrt(x)). Preserve original language (English, Hindi, or other",
  "Indic scripts). Do NOT summarize, do NOT translate, do NOT add commentary.",
  "",
  "Return STRICT JSON of the form:",
  '{ "text": string, "confidence": number (0..1), "notes": string }',
  "confidence should reflect how legible the source was: 0.9+ for clean scans,",
  "0.6–0.8 for average, below 0.5 for noisy / unreadable pages.",
].join("\n");

function parseOcrResponse(raw: string): { text: string; confidence: number; notes: string } {
  try {
    const obj = JSON.parse(raw);
    const text = typeof obj.text === "string" ? obj.text : "";
    const conf =
      typeof obj.confidence === "number" ? Math.max(0, Math.min(1, obj.confidence)) : 0.5;
    const notes = typeof obj.notes === "string" ? obj.notes : "";
    return { text, confidence: conf, notes };
  } catch {
    return { text: raw.slice(0, MAX_OCR_TEXT), confidence: 0.3, notes: "OCR response not JSON" };
  }
}

export async function ocrDocument(
  bytes: Uint8Array,
  mime: string,
  name: string,
): Promise<OcrResult> {
  if (bytes.length > MAX_INPUT_BYTES) {
    return {
      text: "",
      confidence: 0,
      low_confidence: true,
      warnings: [`OCR skipped: file is ${bytes.length} bytes (limit ${MAX_INPUT_BYTES}).`],
    };
  }

  const m = (mime ?? "").toLowerCase();
  const n = (name ?? "").toLowerCase();
  const isPdf = m === "application/pdf" || n.endsWith(".pdf");
  const isImage =
    m.startsWith("image/") ||
    /\.(png|jpe?g|webp|gif|bmp|tiff?)$/i.test(n);

  if (!isPdf && !isImage) {
    return {
      text: "",
      confidence: 0,
      low_confidence: true,
      warnings: [`OCR not supported for MIME "${mime}".`],
    };
  }

  const base64 = toBase64(bytes);
  const content: any[] = [{ type: "text", text: OCR_INSTRUCTION }];

  if (isPdf) {
    content.push({
      type: "file",
      file: {
        filename: name || "document.pdf",
        file_data: `data:application/pdf;base64,${base64}`,
      },
    });
  } else {
    // Normalize a bare image MIME (fall back to png if unknown).
    const imgMime =
      m.startsWith("image/") ? m : n.endsWith(".jpg") || n.endsWith(".jpeg") ? "image/jpeg" : "image/png";
    content.push({
      type: "image_url",
      image_url: { url: `data:${imgMime};base64,${base64}` },
    });
  }

  const resp = await callOcrGateway([{ role: "user", content }]);
  const raw = resp.choices?.[0]?.message?.content ?? "{}";
  const { text, confidence, notes } = parseOcrResponse(raw);

  const clipped = text.length > MAX_OCR_TEXT ? text.slice(0, MAX_OCR_TEXT) : text;
  const low = confidence < 0.5 || clipped.trim().length < 20;
  const warnings: string[] = [];
  if (low) warnings.push(`Low-confidence OCR result (${confidence.toFixed(2)}).`);
  if (notes) warnings.push(`OCR notes: ${notes.slice(0, 200)}`);

  return {
    text: clipped,
    confidence,
    low_confidence: low,
    warnings,
  };
}
