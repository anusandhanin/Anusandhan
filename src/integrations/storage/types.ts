/**
 * Storage types (Prompt 21.6).
 */

export type StorageFileKind =
  | "pdf"
  | "image"
  | "note"
  | "audio"
  | "export"
  | "mindmap"
  | "generated"
  | "attachment"
  | (string & {});

export type LifecycleClass = "temporary" | "permanent" | "archived" | "deleted";

export interface ObjectMetadata {
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  mimeType: string;
  size: number;
  sha256?: string;
  ocrStatus?: "pending" | "completed" | "failed" | "skipped";
  embeddingStatus?: "pending" | "completed" | "failed" | "skipped";
  version: number;
  kind: StorageFileKind;
  lifecycle: LifecycleClass;
  expiresAt?: string;
  custom?: Record<string, unknown>;
}

export interface StorageObject {
  id: string;
  bucket: string;
  key: string;
  metadata: ObjectMetadata;
  deletedAt?: string;
}

export interface ObjectVersion {
  objectId: string;
  version: number;
  createdAt: string;
  size: number;
  sha256?: string;
  metadataDiff?: Record<string, { from?: unknown; to?: unknown }>;
}

export interface SignedUrl {
  url: string;
  method: "GET" | "PUT";
  expiresAt: string;
  headers?: Record<string, string>;
}

export interface UploadInput {
  bucket: string;
  key: string;
  ownerId: string;
  mimeType: string;
  size: number;
  kind: StorageFileKind;
  sha256?: string;
  lifecycle?: LifecycleClass;
  ttlMs?: number;
  custom?: Record<string, unknown>;
}

export interface SignInput {
  bucket: string;
  key: string;
  expiresInSec?: number;
  contentType?: string;
}

export interface StorageProviderAdapter {
  id: string;
  signUpload(input: SignInput): Promise<SignedUrl>;
  signDownload(input: SignInput): Promise<SignedUrl>;
  head?(bucket: string, key: string): Promise<{ size: number; mimeType: string } | null>;
}

export type StorageErrorCode =
  | "not_found"
  | "forbidden"
  | "conflict"
  | "invalid_input";

export class StorageError extends Error {
  constructor(public code: StorageErrorCode, message?: string) {
    super(message ?? code);
    this.name = "StorageError";
  }
}
