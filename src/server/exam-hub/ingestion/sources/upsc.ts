import type { AdapterContext, RawNotification, SourceAdapter } from "../types";

// Minimal HTML list scraper for UPSC "What's New". Extracts <a> entries;
// resilient to markup changes — returns [] on parse failure.
export const upscAdapter: SourceAdapter = {
  id: "upsc",
  async fetch(ctx: AdapterContext): Promise<RawNotification[]> {
    if (!ctx.baseUrl) return [];
    const res = await fetch(ctx.baseUrl, {
      headers: { "user-agent": "AnusandhanIngest/1.0" },
    });
    if (!res.ok) throw new Error(`UPSC fetch failed: ${res.status}`);
    const html = await res.text();

    const items: RawNotification[] = [];
    // Match anchor tags inside the What's New region.
    const anchorRe = /<a\s+[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let m: RegExpExecArray | null;
    const seen = new Set<string>();
    while ((m = anchorRe.exec(html)) !== null) {
      const href = m[1];
      const text = m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      if (!text || text.length < 8) continue;
      if (!/notif|recruit|exam|advt|advertisement|result|admit|answer/i.test(text)) continue;
      const url = href.startsWith("http") ? href : new URL(href, ctx.baseUrl).toString();
      if (seen.has(url)) continue;
      seen.add(url);
      items.push({
        externalId: url,
        title: text.slice(0, 500),
        official_url: url,
        category: "UPSC",
        notification_type: /admit/i.test(text)
          ? "admit_card"
          : /result/i.test(text)
            ? "result"
            : /answer\s*key/i.test(text)
              ? "answer_key"
              : /corrigend/i.test(text)
                ? "corrigendum"
                : "new_recruitment",
      });
      if (items.length >= 50) break;
    }
    return items;
  },
};
