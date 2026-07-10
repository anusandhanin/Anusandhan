/**
 * Signed URL helpers (Prompt 21.6).
 *
 * Interface-first. A default in-memory adapter is used when no provider is
 * registered — it generates opaque tokenized URLs so tests and diagnostics
 * work without a real object store. Internal keys/paths are never exposed.
 */

import type { SignInput, SignedUrl, StorageProviderAdapter } from "./types";

class MemoryStorageAdapter implements StorageProviderAdapter {
  id = "memory";
  async signUpload(input: SignInput): Promise<SignedUrl> {
    return this.sign(input, "PUT");
  }
  async signDownload(input: SignInput): Promise<SignedUrl> {
    return this.sign(input, "GET");
  }
  private sign(input: SignInput, method: "GET" | "PUT"): SignedUrl {
    const token = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + (input.expiresInSec ?? 300) * 1000).toISOString();
    return {
      url: `memory://signed/${method.toLowerCase()}/${token}`,
      method,
      expiresAt,
      headers: input.contentType ? { "content-type": input.contentType } : undefined,
    };
  }
}

let adapter: StorageProviderAdapter = new MemoryStorageAdapter();

export function registerStorageAdapter(next: StorageProviderAdapter): void {
  adapter = next;
}

export function getStorageAdapter(): StorageProviderAdapter {
  return adapter;
}

export async function signUploadUrl(input: SignInput): Promise<SignedUrl> {
  return adapter.signUpload(input);
}

export async function signDownloadUrl(input: SignInput): Promise<SignedUrl> {
  return adapter.signDownload(input);
}

/** Masks provider-specific URL details for logs/UIs. */
export function maskSignedUrl(url: string): string {
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host}/…`;
  } catch {
    return "signed-url";
  }
}
