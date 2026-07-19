/**
 * Sharing — architecture only. No collaborative editing yet.
 * Prepares the shape of share links (public, private, teacher, classroom,
 * QR) so the UI can render options and store intent.
 */

import type { InfographicArtifact } from "../learning/artifact";

export type ShareAudience = "public" | "private" | "teacher" | "classroom";

export interface ShareLink {
  id: string;
  artifactId: string;
  audience: ShareAudience;
  url: string;
  qrDataUrl?: string;
  readOnly: boolean;
  duplicateAllowed: boolean;
  expiresAt?: string;
  createdAt: string;
}

export interface ShareOptions {
  audience: ShareAudience;
  readOnly?: boolean;
  duplicateAllowed?: boolean;
  expiresAt?: string;
}

export interface ShareProvider {
  create(artifact: InfographicArtifact, opts: ShareOptions): Promise<ShareLink>;
  revoke(linkId: string): Promise<void>;
  list(artifactId: string): Promise<ShareLink[]>;
}

let provider: ShareProvider | null = null;

export function registerShareProvider(p: ShareProvider): void {
  provider = p;
}

export function getShareProvider(): ShareProvider | null {
  return provider;
}
