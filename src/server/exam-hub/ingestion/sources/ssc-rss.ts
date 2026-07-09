import type { AdapterContext, RawNotification, SourceAdapter } from "../types";

// Generic RSS/Atom adapter for SSC notice board (and any RSS-shaped source).
export const sscRssAdapter: SourceAdapter = {
  id: "ssc-rss",
  async fetch(ctx: AdapterContext): Promise<RawNotification[]> {
    if (!ctx.baseUrl) return [];
    const res = await fetch(ctx.baseUrl, {
      headers: {
        "user-agent": "AnusandhanIngest/1.0",
        accept: "application/rss+xml, application/xml, text/xml",
      },
    });
    if (!res.ok) throw new Error(`SSC RSS fetch failed: ${res.status}`);
    const xml = await res.text();

    const items: RawNotification[] = [];
    const itemRe = /<item\b[\s\S]*?<\/item>/gi;
    const pick = (chunk: string, tag: string) => {
      const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
      const m = chunk.match(re);
      if (!m) return undefined;
      return m[1].replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "").trim();
    };

    const matches = xml.match(itemRe) ?? [];
    for (const chunk of matches) {
      const title = pick(chunk, "title");
      const link = pick(chunk, "link");
      const desc = pick(chunk, "description");
      const pub = pick(chunk, "pubDate");
      if (!title || !link) continue;
      items.push({
        externalId: link,
        title: title.slice(0, 500),
        summary: desc?.slice(0, 2000),
        official_url: link,
        category: "SSC",
        notification_type: /admit/i.test(title)
          ? "admit_card"
          : /result/i.test(title)
            ? "result"
            : /answer\s*key/i.test(title)
              ? "answer_key"
              : /corrigend/i.test(title)
                ? "corrigendum"
                : "new_recruitment",
        published_at: pub ? new Date(pub).toISOString() : undefined,
      });
    }
    return items;
  },
};
