import type { ConnectorConfig } from "./types";

export interface DownloadResult {
  bytes?: Uint8Array;
  text?: string;
  contentType?: string;
  etag?: string;
  lastModified?: string;
  status: number;
}

export class DownloadManager {
  async download(uri: string, config: ConnectorConfig = {}, opts: { asText?: boolean } = {}): Promise<DownloadResult> {
    if (config.allowedDomains?.length) {
      const host = safeHost(uri);
      if (host && !config.allowedDomains.some((d) => host.endsWith(d))) {
        throw new Error(`domain not allowed: ${host}`);
      }
    }
    const retries = config.retries ?? 3;
    let lastErr: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await this.attempt(uri, config, opts);
      } catch (e) {
        lastErr = e;
        await sleep(Math.min(2000, 100 * 2 ** attempt));
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
  }

  private async attempt(uri: string, config: ConnectorConfig, opts: { asText?: boolean }): Promise<DownloadResult> {
    if (typeof fetch !== "function") throw new Error("fetch unavailable");
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl && config.timeoutMs
      ? setTimeout(() => ctrl.abort(), config.timeoutMs)
      : null;
    try {
      const headers: Record<string, string> = { ...(config.headers ?? {}) };
      if (config.auth?.kind === "bearer" && config.auth.token) headers["Authorization"] = `Bearer ${config.auth.token}`;
      if (config.auth?.kind === "apiKey" && config.auth.token) headers[config.auth.header ?? "X-API-Key"] = config.auth.token;
      const res = await fetch(uri, { headers, signal: ctrl?.signal });
      if (!res.ok) throw new Error(`download failed ${res.status} ${uri}`);
      const etag = res.headers.get("etag") ?? undefined;
      const lastModified = res.headers.get("last-modified") ?? undefined;
      const contentType = res.headers.get("content-type") ?? undefined;
      if (opts.asText) return { text: await res.text(), etag, lastModified, contentType, status: res.status };
      const buf = new Uint8Array(await res.arrayBuffer());
      if (config.maxBytes && buf.byteLength > config.maxBytes) throw new Error(`file too large ${buf.byteLength}`);
      return { bytes: buf, etag, lastModified, contentType, status: res.status };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}

function safeHost(uri: string) { try { return new URL(uri).host; } catch { return null; } }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
