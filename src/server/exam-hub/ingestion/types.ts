// Ingestion framework — canonical types for source adapters.

export interface RawNotification {
  /** Provider-scoped external id or canonical URL used to build content_hash. */
  externalId: string;
  title: string;
  summary?: string;
  body?: string;
  official_url?: string;
  apply_url?: string;
  category?: string;
  notification_type?:
    | "new_recruitment"
    | "admit_card"
    | "exam_date"
    | "answer_key"
    | "result"
    | "corrigendum"
    | "vacancy_revision"
    | "deadline_extension"
    | "eligibility_update"
    | "other";
  vacancies_total?: number;
  eligibility?: string;
  application_start?: string; // ISO
  application_end?: string; // ISO
  event_date?: string; // ISO
  published_at?: string; // ISO
  important_dates?: Array<{ label: string; date: string }>;
  raw?: Record<string, unknown>;
}

export interface AdapterContext {
  sourceSlug: string;
  baseUrl: string | null;
  config: Record<string, unknown>;
}

export interface SourceAdapter {
  /** Matches notification_ingestion_sources.adapter */
  id: string;
  fetch(ctx: AdapterContext): Promise<RawNotification[]>;
}

export interface RunResult {
  seen: number;
  inserted: number;
  updated: number;
  error?: string;
}
