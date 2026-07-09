import { createHash } from "crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";
import { getAdapter } from "./registry";
import type { RawNotification, RunResult } from "./types";
import { enrichNotification } from "./enrichment.server";

function hashItem(sourceSlug: string, item: RawNotification): string {
  const canonical = JSON.stringify({
    s: sourceSlug,
    id: item.externalId,
    t: item.title,
    d: item.application_end ?? item.event_date ?? item.published_at ?? "",
    v: item.vacancies_total ?? null,
    ty: item.notification_type ?? "",
  });
  return createHash("sha256").update(canonical).digest("hex");
}

interface SourceRow {
  id: string;
  slug: string;
  adapter: string;
  base_url: string | null;
  category: string | null;
  config: Json;
}

export async function runIngestionForSource(source: SourceRow): Promise<RunResult> {
  const adapter = getAdapter(source.adapter);
  if (!adapter) {
    return { seen: 0, inserted: 0, updated: 0, error: `Unknown adapter: ${source.adapter}` };
  }

  const { data: runRow, error: runErr } = await supabaseAdmin
    .from("notification_ingestion_runs")
    .insert({ source_id: source.id, source_slug: source.slug, status: "running" })
    .select("id")
    .single();
  if (runErr) throw runErr;

  const result: RunResult = { seen: 0, inserted: 0, updated: 0 };
  try {
    const items = await adapter.fetch({
      sourceSlug: source.slug,
      baseUrl: source.base_url,
      config: (source.config as Record<string, unknown>) ?? {},
    });
    result.seen = items.length;
    const now = new Date().toISOString();

    for (const item of items) {
      const hash = hashItem(source.slug, item);
      const { data: existing } = await supabaseAdmin
        .from("exam_notifications")
        .select("id, version")
        .eq("content_hash", hash)
        .maybeSingle();

      if (existing) {
        await supabaseAdmin
          .from("exam_notifications")
          .update({ last_seen_at: now })
          .eq("id", existing.id);
        continue;
      }

      // Look for a prior version by externalId (URL) — bump version if found.
      const { data: prior } = await supabaseAdmin
        .from("exam_notifications")
        .select("id, version")
        .eq("source_provider", source.slug)
        .eq("source_ref", item.externalId)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle();

      const version = (prior?.version ?? 0) + 1;
      const insertRow = {
        category: item.category ?? source.category ?? "General",
        title: item.title,
        summary: item.summary ?? null,
        body: item.body ?? null,
        official_url: item.official_url ?? null,
        apply_url: item.apply_url ?? null,
        important_dates: item.important_dates ?? [],
        vacancies_total: item.vacancies_total ?? null,
        eligibility: item.eligibility ?? null,
        event_date: item.event_date ?? null,
        application_start: item.application_start ?? null,
        application_end: item.application_end ?? null,
        deadline: item.application_end ?? null,
        notification_type: item.notification_type ?? "new_recruitment",
        status: "published",
        source: "ingest",
        source_provider: source.slug,
        source_ref: item.externalId,
        source_url: item.official_url ?? null,
        content_hash: hash,
        raw_payload: (item.raw ?? null) as Json,
        version,
        last_seen_at: now,
        published_at: item.published_at ?? now,
      };

      const { data: inserted, error: insErr } = await supabaseAdmin
        .from("exam_notifications")
        .insert(insertRow)
        .select("id")
        .single();
      if (insErr) {
        // Duplicate hash race — count as updated.
        if (insErr.code === "23505") {
          result.updated += 1;
          continue;
        }
        throw insErr;
      }
      if (prior) result.updated += 1;
      else result.inserted += 1;

      // Slice 6: AI document intelligence — best-effort, non-blocking.
      // Writes ai_summary, impact, and raw_payload.intelligence so
      // downstream retrieval/notification engines pick it up automatically.
      if (inserted?.id) {
        try { await enrichNotification({ notificationId: inserted.id, item }); }
        catch (e) { console.error("[ingestion] enrichment threw", e); }
      }
    }

    await supabaseAdmin
      .from("notification_ingestion_runs")
      .update({
        status: "success",
        finished_at: now,
        items_seen: result.seen,
        items_new: result.inserted,
        items_updated: result.updated,
      })
      .eq("id", runRow.id);
    await supabaseAdmin
      .from("notification_ingestion_sources")
      .update({ last_run_at: now, last_success_at: now, last_error: null })
      .eq("id", source.id);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    result.error = message;
    const now = new Date().toISOString();
    await supabaseAdmin
      .from("notification_ingestion_runs")
      .update({
        status: "error",
        finished_at: now,
        items_seen: result.seen,
        items_new: result.inserted,
        items_updated: result.updated,
        error: message,
      })
      .eq("id", runRow.id);
    await supabaseAdmin
      .from("notification_ingestion_sources")
      .update({ last_run_at: now, last_error: message })
      .eq("id", source.id);
  }
  return result;
}

export async function runAllEnabledSources(): Promise<Record<string, RunResult>> {
  const { data: sources, error } = await supabaseAdmin
    .from("notification_ingestion_sources")
    .select("id, slug, adapter, base_url, category, config")
    .eq("enabled", true);
  if (error) throw error;

  const out: Record<string, RunResult> = {};
  for (const s of sources ?? []) {
    out[s.slug] = await runIngestionForSource(s as SourceRow);
  }
  return out;
}
