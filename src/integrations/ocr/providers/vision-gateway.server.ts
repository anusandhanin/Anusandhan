/**
 * Vision-model OCR provider via the Lovable AI Gateway (Prompt 21.4).
 *
 * Server-only. Uses Gemini 2.5 Flash multimodal input to extract text
 * from images or full PDFs. Never called from application code directly —
 * routed through `extractText()` in this package.
 */
import type { OCRProviderAdapter, OCRRequest, OCRResult } from "../types";
import { normalizeOcrText } from "../quality";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const DEFAULT_MODEL = "google/gemini-2.5-flash";

function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < view.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(view.subarray(i, i + chunk)));
  }
  // btoa exists in Workers runtime.
  return btoa(binary);
}

function buildDataUrl(mime: string, bytes: ArrayBuffer | Uint8Array): string {
  return `data:${mime};base64,${toBase64(bytes)}`;
}

function buildContent(req: OCRRequest) {
  const instruction =
    "Extract every piece of readable text from this document. " +
    "Preserve paragraph structure and reading order. Return plain text only — " +
    "no commentary, no markdown fences.";

  const url =
    req.url ??
    (req.bytes ? buildDataUrl(req.mimeType, req.bytes) : undefined);
  if (!url) throw new Error("ocr: request needs `url` or `bytes`");

  const isPdf = req.mimeType === "application/pdf";
  const mediaBlock = isPdf
    ? {
        type: "file",
        file: {
          filename: req.filename ?? "document.pdf",
          file_data: url.startsWith("data:")
            ? url
            : // Gateway file blocks require inlined data URLs for PDFs.
              url,
        },
      }
    : { type: "image_url", image_url: { url } };

  return [
    { type: "text", text: instruction },
    mediaBlock,
  ];
}

export const visionOcrProvider: OCRProviderAdapter = {
  id: "lovable-gemini-vision",
  supports(mimeType: string) {
    return (
      mimeType.startsWith("image/") ||
      mimeType === "application/pdf"
    );
  },
  async extract(req: OCRRequest): Promise<OCRResult> {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("ocr: LOVABLE_API_KEY missing");

    const started = Date.now();
    const model = DEFAULT_MODEL;

    const res = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: buildContent(req) }],
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`ocr: gateway ${res.status} ${detail.slice(0, 200)}`);
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = payload.choices?.[0]?.message?.content ?? "";
    const text = normalizeOcrText(raw);

    return {
      text,
      pages: [{ index: 0, text }],
      provider: "google",
      model,
      language: req.language,
      strategy: "vision",
      latencyMs: Date.now() - started,
      charCount: text.length,
    };
  },
};
