// Notification ingestion pipeline.
// Pulls RSS/Atom feeds from active content_sources whose metadata.feed_url is set,
// summarizes each item via Lovable AI Gateway, and upserts into exam_notifications.
// Server-only: uses supabaseAdmin. Callers must verify auth or run as trusted cron.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { createGatewayProvider } from "@/server/ai/gateway.server";

type FeedItem = {
  title: string;
  link: string;
  pubDate: string | null;
  description: string;
  guid: string;
};

export type IngestionResult = {
  source: string;
  fetched: number;
  inserted: number;
  updated: number;
  skipped: number;
  errors: string[];
};

const UA = "LovableExamHub/1.0 (+ingestion)";

function pick(xml: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i");
  const m = xml.match(re);
  if (!m) return "";
  return m[1]
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pickLink(xml: string): string {
  // Atom: <link href="..."/>. RSS: <link>...</link>
  const atom = xml.match(/<link[^>]*href=["']([^"']+)["']/i);
  if (atom) return atom[1];
  return pick(xml, "link");
}

export function parseFeed(xml: string, limit = 20): FeedItem[] {
  const items: FeedItem[] = [];
  const re = /<(item|entry)\b[\s\S]*?<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) && items.length < limit) {
    const block = m[0];
    const title = pick(block, "title");
    if (!title) continue;
    const link = pickLink(block);
    const description = pick(block, "description") || pick(block, "summary") || pick(block, "content");
    const pubDate = pick(block, "pubDate") || pick(block, "updated") || pick(block, "published") || null;
    const guid = pick(block, "guid") || pick(block, "id") || link || title;
    items.push({ title, link, pubDate, description, guid });
  }
  return items;
}

async function fetchFeed(url: string, signal: AbortSignal): Promise<string> {
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/rss+xml, application/xml, text/xml, */*" }, signal });
  if (!res.ok) throw new Error(`fetch ${url} -> ${res.status}`);
  return await res.text();
}

type Summary = {
  ai_summary: string;
  impact: "high" | "medium" | "low";
  priority: number; // 1-10
  category: string;
  deadline: string | null; // ISO or null
};

const provider = createGatewayProvider();

async function summarize(item: FeedItem, sourceName: string, signal: AbortSignal): Promise<Summary | null> {
  try {
    const parsed = await provider.json<Summary>({
      system: "You classify Indian government/education exam notifications. Return strict JSON.",
      messages: [{
        role: "user",
        content: `Source: ${sourceName}\nTitle: ${item.title}\nSnippet: ${item.description.slice(0, 800)}\n\nReturn JSON with keys:\n- ai_summary: 1-2 sentence plain-English summary for students\n- impact: "high" | "medium" | "low"\n- priority: integer 1 (low) to 10 (critical)\n- category: one of "notification" | "admit-card" | "result" | "answer-key" | "syllabus" | "cutoff" | "vacancy" | "date-change" | "other"\n- deadline: ISO 8601 timestamp if a clear application/registration deadline is mentioned, else null`,
      }],
      signal,
      schema: {
        type: "object",
        required: ["ai_summary", "impact", "priority", "category", "deadline"],
        properties: {
          ai_summary: { type: "string" },
          impact: { type: "string", enum: ["high", "medium", "low"] },
          priority: { type: "integer", minimum: 1, maximum: 10 },
          category: { type: "string" },
          deadline: { type: ["string", "null"] },
        },
      },
      parse: (v: unknown): Summary => {
        const o = v as Partial<Summary>;
        if (!o || typeof o.ai_summary !== "string") throw new Error("bad summary");
        return {
          ai_summary: o.ai_summary.slice(0, 500),
          impact: (["high","medium","low"] as const).includes(o.impact as "high") ? o.impact as Summary["impact"] : "medium",
          priority: Math.max(1, Math.min(10, Number(o.priority) || 5)),
          category: typeof o.category === "string" ? o.category : "notification",
          deadline: typeof o.deadline === "string" && !Number.isNaN(Date.parse(o.deadline)) ? new Date(o.deadline).toISOString() : null,
        };
      },
    });

    return parsed;
  } catch {
    return null;
  }
}

async function matchExamId(sourceAuthority: string | null, title: string): Promise<string | null> {
  // Try to match by exam short_name/name appearing in title, scoped to same authority when possible.
  const { data } = await supabaseAdmin.from("exams").select("id, name, short_name, authority");
  if (!data) return null;
  const t = title.toLowerCase();
  const candidates = data.filter((e) => {
    const short = (e.short_name || "").toLowerCase();
    const name = (e.name || "").toLowerCase();
    return (short && t.includes(short)) || (name && name.length > 3 && t.includes(name));
  });
  if (candidates.length === 0) return null;
  if (sourceAuthority) {
    const scoped = candidates.find((e) => (e.authority || "").toLowerCase() === sourceAuthority.toLowerCase());
    if (scoped) return scoped.id;
  }
  return candidates[0].id;
}

export async function ingestSource(sourceSlug: string, signal: AbortSignal): Promise<IngestionResult> {
  const result: IngestionResult = { source: sourceSlug, fetched: 0, inserted: 0, updated: 0, skipped: 0, errors: [] };
  const { data: src, error: srcErr } = await supabaseAdmin
    .from("content_sources").select("slug, name, authority, metadata, is_active").eq("slug", sourceSlug).maybeSingle();
  if (srcErr || !src) { result.errors.push(`source ${sourceSlug} not found`); return result; }
  if (!src.is_active) { result.errors.push("inactive"); return result; }
  const feedUrl = (src.metadata as Record<string, unknown> | null)?.feed_url as string | undefined;
  if (!feedUrl) { result.errors.push("no feed_url in metadata"); return result; }

  let xml: string;
  try { xml = await fetchFeed(feedUrl, signal); }
  catch (e) { result.errors.push(String((e as Error).message)); return result; }

  const items = parseFeed(xml, 25);
  result.fetched = items.length;

  for (const item of items) {
    const sourceRef = `${src.slug}:${item.guid}`;
    const { data: existing } = await supabaseAdmin
      .from("exam_notifications").select("id, updated_at").eq("source_ref", sourceRef).maybeSingle();
    if (existing) { result.skipped++; continue; }

    const summary = await summarize(item, src.name, signal);
    const examId = await matchExamId(src.authority, item.title);

    const insert = {
      exam_id: examId,
      category: summary?.category ?? "notification",
      title: item.title.slice(0, 500),
      summary: item.description.slice(0, 1000) || null,
      official_url: item.link || null,
      status: "published" as const,
      featured: false,
      source: src.name,
      source_ref: sourceRef,
      ai_summary: summary?.ai_summary ?? null,
      impact: summary?.impact ?? null,
      ai_summary: summary?.ai_summary ?? null,
      impact: summary?.impact ?? null,
      priority: summary?.priority ?? undefined,
      deadline: summary?.deadline ?? null,

      published_at: item.pubDate && !Number.isNaN(Date.parse(item.pubDate)) ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
    };
    const { error: insErr } = await supabaseAdmin.from("exam_notifications").insert(insert);
    if (insErr) { result.errors.push(insErr.message); continue; }
    result.inserted++;
  }
  return result;
}

export async function ingestAll(signal: AbortSignal): Promise<IngestionResult[]> {
  const { data } = await supabaseAdmin
    .from("content_sources").select("slug, metadata").eq("is_active", true);
  const out: IngestionResult[] = [];
  for (const s of data ?? []) {
    const feed = (s.metadata as Record<string, unknown> | null)?.feed_url;
    if (!feed) continue;
    out.push(await ingestSource(s.slug, signal));
  }
  return out;
}
