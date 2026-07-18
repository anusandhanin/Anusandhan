// Ask Raman — client-side media helpers: compression, HEIC pass-through,
// file→data URL, and a tiny mime sniff. Everything here runs in the
// browser; no server dependencies.

export const ASK_RAMAN_ACCEPT =
  "image/png,image/jpeg,image/webp,image/heic,image/heif,application/pdf,.pdf,.png,.jpg,.jpeg,.webp,.heic,.heif";

const MAX_EDGE = 1600;         // resize any image whose longer edge exceeds this
const JPEG_QUALITY = 0.85;
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB after compression

export function isImage(file: File): boolean {
  const t = file.type.toLowerCase();
  if (t.startsWith("image/")) return true;
  return /\.(png|jpe?g|webp|heic|heif|gif|bmp|tiff?)$/i.test(file.name);
}
export function isPdf(file: File): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}
export function isHeic(file: File): boolean {
  return /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

export async function fileToDataUrl(file: File): Promise<string> {
  return await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error ?? new Error("Failed to read file"));
    r.readAsDataURL(file);
  });
}

/**
 * Downscale + re-encode an image to keep payloads small.
 * HEIC/HEIF/PDF are returned untouched (server handles them).
 */
export async function compressImage(file: File): Promise<File> {
  if (isPdf(file) || isHeic(file)) return file;
  if (!isImage(file)) return file;

  try {
    const url = URL.createObjectURL(file);
    const img = await loadImage(url);
    URL.revokeObjectURL(url);
    const { width, height } = fitEdge(img.width, img.height, MAX_EDGE);
    if (width === img.width && height === img.height && file.size < 1_500_000) return file;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, "image/jpeg", JPEG_QUALITY),
    );
    if (!blob) return file;
    if (blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.(png|webp|heic|heif|gif|bmp|tiff?)$/i, ".jpg"), {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}

export function validateSize(file: File): string | null {
  if (file.size > MAX_UPLOAD_BYTES && !isPdf(file)) {
    return `That image is ${(file.size / 1024 / 1024).toFixed(1)} MB — please use one under 8 MB.`;
  }
  if (isPdf(file) && file.size > 15 * 1024 * 1024) {
    return "PDF is over 15 MB. Please split it or send a smaller file.";
  }
  return null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
function fitEdge(w: number, h: number, edge: number) {
  const longer = Math.max(w, h);
  if (longer <= edge) return { width: w, height: h };
  const scale = edge / longer;
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

/** Human-friendly labels used in headers/badges. */
export const SUBJECT_LABEL: Record<string, { label: string; emoji: string }> = {
  mathematics: { label: "Mathematics", emoji: "∑" },
  physics:     { label: "Physics",     emoji: "⚛" },
  chemistry:   { label: "Chemistry",   emoji: "🧪" },
  biology:     { label: "Biology",     emoji: "🧬" },
  english:     { label: "English",     emoji: "✍" },
  reasoning:   { label: "Reasoning",   emoji: "🧩" },
  coding:      { label: "Coding",      emoji: "💻" },
  general:     { label: "General",     emoji: "📚" },
};
