/**
 * Object storage integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface StorageProvider {
  id: string;
  putObject(input: { bucket: string; key: string; body: ArrayBuffer | ReadableStream; contentType: string }): Promise<{ url: string }>;
  getSignedUrl(input: { bucket: string; key: string; expiresInSec?: number }): Promise<string>;
  deleteObject(input: { bucket: string; key: string }): Promise<void>;
}

export const storageNotImplemented = () => {
  throw new Error("Object storage integration not implemented yet");
};
