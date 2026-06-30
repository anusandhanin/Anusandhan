// Server-side file fetching for AI attachments. Uses the auth-scoped
// supabase client passed in (so RLS still applies) to mint a signed URL,
// then fetches bytes. Bytes never leave the server.

import type { SupabaseClient } from "@supabase/supabase-js";
import { AIError } from "./errors.server";
import type { AIAttachment } from "./provider.server";

export const ALLOWED_MIME = new Set<string>([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "text/plain",
  "text/markdown",
]);

const MAX_BYTES = 20 * 1024 * 1024; // 20 MB per file, aligned with the upload UI
const MAX_FILES = 6;

export type AttachmentRef = {
  bucket: string;
  path: string;
  name: string;
  mimeType: string;
};

export async function fetchAttachments(
  supabase: SupabaseClient,
  refs: AttachmentRef[] | undefined,
): Promise<AIAttachment[]> {
  if (!refs || refs.length === 0) return [];
  if (refs.length > MAX_FILES) {
    throw new AIError("invalid_input", `Up to ${MAX_FILES} files per request.`, 400);
  }
  const out: AIAttachment[] = [];
  for (const ref of refs) {
    if (!ALLOWED_MIME.has(ref.mimeType)) {
      throw new AIError("invalid_input", `File type "${ref.mimeType}" is not supported.`, 400);
    }
    const { data, error } = await supabase.storage.from(ref.bucket).createSignedUrl(ref.path, 60);
    if (error || !data?.signedUrl) {
      throw new AIError("invalid_input", `Could not access file "${ref.name}".`, 400);
    }
    const res = await fetch(data.signedUrl);
    if (!res.ok) throw new AIError("upstream", `Failed to download file "${ref.name}".`, 502);
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) {
      throw new AIError("invalid_input", `File "${ref.name}" exceeds ${MAX_BYTES / 1024 / 1024}MB.`, 400);
    }
    out.push({ name: ref.name, mimeType: ref.mimeType, data: new Uint8Array(buf) });
  }
  return out;
}
