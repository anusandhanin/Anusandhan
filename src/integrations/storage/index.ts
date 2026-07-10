/**
 * Storage integration barrel (Prompt 21.6).
 *
 * Provider-agnostic storage surface. Application code MUST NOT import a
 * provider SDK directly — go through these helpers.
 */

export * from "./types";
export * from "./signed-urls";
export * from "./metadata";
export * from "./versions";
export * from "./lifecycle";
export * from "./objects";

/** Legacy scaffold export retained so P21.1 callers do not break. */
export interface StorageProvider {
  id: string;
  putObject(input: { bucket: string; key: string; body: ArrayBuffer | ReadableStream; contentType: string }): Promise<{ url: string }>;
  getSignedUrl(input: { bucket: string; key: string; expiresInSec?: number }): Promise<string>;
  deleteObject(input: { bucket: string; key: string }): Promise<void>;
}

export const storageNotImplemented = () => {
  throw new Error("Object storage integration not implemented yet");
};
