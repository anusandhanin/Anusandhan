/**
 * Notification template engine (Prompt 21.7).
 *
 * Simple `{{var}}` substitution, versioned + locale-aware, with optional
 * markdown-to-HTML rendering (minimal — safe subset of headings/bold/links).
 */

import type { NotificationCategory, NotificationTemplate } from "./types";

const registry = new Map<string, NotificationTemplate>();

function key(id: string, locale: string, version: number): string {
  return `${id}::${locale}::${version}`;
}

export function registerTemplate(t: NotificationTemplate): NotificationTemplate {
  registry.set(key(t.id, t.locale, t.version), t);
  return t;
}

export function getTemplate(id: string, locale = "en", version?: number): NotificationTemplate | undefined {
  if (version !== undefined) return registry.get(key(id, locale, version));
  // pick highest version for locale, fall back to "en"
  const candidates = [...registry.values()].filter((t) => t.id === id && (t.locale === locale || t.locale === "en"));
  return candidates.sort((a, b) => (a.locale === locale ? -1 : 1) || b.version - a.version)[0];
}

export function listTemplates(): NotificationTemplate[] {
  return [...registry.values()];
}

const VAR_RE = /\{\{\s*([\w.]+)\s*\}\}/g;

function lookup(vars: Record<string, unknown>, path: string): string {
  const parts = path.split(".");
  let cur: unknown = vars;
  for (const p of parts) {
    if (cur && typeof cur === "object" && p in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[p];
    } else return "";
  }
  return cur == null ? "" : String(cur);
}

export function substitute(text: string, vars: Record<string, unknown> = {}): string {
  return text.replace(VAR_RE, (_, path: string) => escapeHtml(lookup(vars, path)));
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Extremely small safe subset — headings (#), bold (**x**), links [t](u). */
export function renderMarkdown(md: string): string {
  const escaped = escapeHtml(md);
  return escaped
    .replace(/^###\s+(.+)$/gm, "<h3>$1</h3>")
    .replace(/^##\s+(.+)$/gm, "<h2>$1</h2>")
    .replace(/^#\s+(.+)$/gm, "<h1>$1</h1>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((https?:[^\s)]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>')
    .replace(/\n\n+/g, "</p><p>")
    .replace(/^(.*)$/s, "<p>$1</p>");
}

export interface RenderedTemplate {
  templateId: string;
  version: number;
  locale: string;
  title: string;
  body: string;
  html?: string;
}

export function renderTemplate(
  id: string,
  vars: Record<string, unknown> = {},
  opts: { locale?: string; version?: number } = {},
): RenderedTemplate | null {
  const t = getTemplate(id, opts.locale ?? "en", opts.version);
  if (!t) return null;
  const title = substitute(t.title, vars);
  const body = substitute(t.body, vars);
  return {
    templateId: t.id,
    version: t.version,
    locale: t.locale,
    title,
    body,
    html: t.markdown ? renderMarkdown(body) : undefined,
  };
}

// Seed a handful of built-in templates so the system is usable out of the box.
const seed = (id: string, category: NotificationCategory, title: string, body: string, markdown = false) =>
  registerTemplate({ id, category, version: 1, locale: "en", title, body, markdown });

seed("daily_mission.ready", "daily_mission", "Your daily mission is ready", "Complete {{count}} tasks to keep your streak.");
seed("study_reminder", "study_reminder", "Time to study", "Pick up where you left off on **{{topic}}**.", true);
seed("mock_completed", "mock_completed", "Mock scored {{score}}", "Review your mistakes to lock in learnings.");
seed("ai_summary_ready", "ai_summary_ready", "Summary is ready", "Your AI summary for {{document}} is ready to view.");
seed("ocr_completed", "ocr_completed", "OCR finished", "{{pages}} pages extracted from {{document}}.");
seed("achievement_unlocked", "achievement_unlocked", "Achievement unlocked", "You earned **{{badge}}**. Well done.", true);
seed("security_alert", "security_alert", "Security alert", "{{message}}");

export function __resetTemplatesForTesting(): void {
  registry.clear();
}
