import type { AdapterContext, RawNotification, SourceAdapter } from "../types";

// Employment News latest jobs list — HTML table scraper with light heuristics.
export const employmentNewsAdapter: SourceAdapter = {
  id: "employment-news",
  async fetch(ctx: AdapterContext): Promise<RawNotification[]> {
    if (!ctx.baseUrl) return [];
    const res = await fetch(ctx.baseUrl, {
      headers: { "user-agent": "AnusandhanIngest/1.0" },
    });
    if (!res.ok) throw new Error(`Employment News fetch failed: ${res.status}`);
    const html = await res.text();

    const items: RawNotification[] = [];
    const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    const anchorRe = /<a\s+[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i;
    let m: RegExpExecArray | null;
    while ((m = rowRe.exec(html)) !== null) {
      const row = m[1];
      const a = row.match(anchorRe);
      if (!a) continue;
      const href = a[1];
      const text = a[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      if (!text || text.length < 8) continue;
      const url = href.startsWith("http") ? href : new URL(href, ctx.baseUrl).toString();
      items.push({
        externalId: url,
        title: text.slice(0, 500),
        official_url: url,
        category: "General",
        notification_type: "new_recruitment",
      });
      if (items.length >= 40) break;
    }
    return items;
  },
};
