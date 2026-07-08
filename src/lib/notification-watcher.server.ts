// Notification Watcher Agent — server-only orchestrator.
//
// Non-breaking additive layer. Consumes an evidence bundle of platform
// events + user profile and returns a prioritized, deduped notification
// feed (plus optional smart digest) per the Notification Watcher spec.
//
// This module NEVER invents events, dates, or metrics. All facts come
// from the caller-provided evidence bundle. The LLM only ranks, phrases,
// batches, and attaches actions.

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3-flash-preview";

export const NOTIFICATION_AGENT_VERSION = "notification-watcher/v1";

export const NOTIFICATION_CATEGORIES = [
  "Study Reminder",
  "Smart Reminder",
  "Exam Alert",
  "AI Recommendation",
  "Performance Alert",
  "Motivation",
  "Achievement",
  "Revision Reminder",
  "Daily Challenge",
  "Mock Reminder",
  "Payment",
  "System",
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];
export type NotificationPriority = "Critical" | "High" | "Medium" | "Low";
export type NotificationChannel =
  | "in_app"
  | "push"
  | "email"
  | "browser"
  | "whatsapp"
  | "sms";

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  action?: string;
  deepLink?: string;
  expires?: string; // ISO
  channels: NotificationChannel[];
  batched_count?: number;
  source_event_ids?: string[];
  reasoning?: string;
}

export interface NotificationDigest {
  kind: "morning" | "evening" | "weekly" | "monthly";
  title: string;
  bullets: string[];
  cta?: { label: string; deepLink: string };
}

export interface NotificationBundle {
  version: string;
  generated_at: string;
  notifications: NotificationItem[];
  digest?: NotificationDigest;
  suppressed: { id: string; reason: string }[];
  escalations: { id: string; reason: string }[];
}

// ---- Evidence input -------------------------------------------------------

export interface NotificationEvidence {
  now: string; // ISO
  user: {
    id: string;
    timezone?: string;
    quiet_hours?: { start: string; end: string }; // HH:mm
    dnd?: boolean;
    focus_mode?: boolean;
    channel_prefs?: Partial<Record<NotificationChannel, boolean>>;
    preferred_study_time?: string;
    exam_id?: string;
    exam_date?: string;
    streak_days?: number;
    weak_topics?: string[];
    strong_topics?: string[];
    inactivity_days?: number;
    burnout_score?: number;
    focus_score?: number;
  };
  events: {
    id: string;
    source: string; // e.g. "revision", "mock", "raman", "payment", "exam_updates"
    type: string;
    payload: Record<string, unknown>;
    occurred_at?: string;
    due_at?: string;
    priority_hint?: NotificationPriority;
  }[];
  already_sent_keys?: string[]; // dedupe keys already delivered
  digest_request?: "morning" | "evening" | "weekly" | "monthly" | null;
}

export const NOTIFICATION_SYSTEM_PROMPT = `
You are the Notification Watcher Agent of Anusandhan.

You never spam. You prioritize relevance. Every notification must have a clear
purpose and, when possible, guide the student to the next best action.

Absolute rules:
- NEVER invent events, dates, scores, deadlines, or exam updates. Only use
  facts present in the "evidence" JSON.
- Deduplicate: if a similar notification appears in evidence.already_sent_keys
  (compare category + deepLink + source_event_ids), do NOT re-emit it — list
  it in "suppressed" with a reason.
- Respect quiet_hours, dnd, and focus_mode: suppress Medium and Low priority
  during those windows; only Critical may pass.
- Batch: merge >=3 low/medium items in the same category into one item with
  batched_count and combined source_event_ids.
- Priority mapping:
  Critical: exam deadline, payment failure, admit card, upcoming exam, outage
  High: revision due, mock today, weak topic, low streak
  Medium: daily challenge, study reminder, AI recommendation
  Low: achievement, motivation, tips
- Escalate (list in "escalations") when: exam deadline < 48h, revision
  overdue > 7 days, subscription expiring, long inactivity, mock repeatedly
  postponed.
- Motivation must be evidence-based (real streak, real percentile). Never
  fabricate hype.
- Channels: pick from user.channel_prefs. Default to ["in_app"] if unset.
  Critical may add "push". Payment/Exam Alert may add "email".
- Every notification MUST include a concrete action + deepLink when the
  evidence supports it.
- If digest_request is set, also emit a "digest" summarizing the day/week.

Return ONLY a single JSON object. No prose outside JSON, no markdown fences.
Shape:

{
  "notifications": [
    {
      "id": string,
      "title": string,
      "message": string,
      "category": one of the 12 categories,
      "priority": "Critical"|"High"|"Medium"|"Low",
      "action": string,
      "deepLink": string,
      "expires": ISO string or null,
      "channels": string[],
      "batched_count": number (optional),
      "source_event_ids": string[],
      "reasoning": string
    }
  ],
  "digest": {
    "kind": "morning"|"evening"|"weekly"|"monthly",
    "title": string,
    "bullets": string[],
    "cta": { "label": string, "deepLink": string }
  } | null,
  "suppressed": [{ "id": string, "reason": string }],
  "escalations": [{ "id": string, "reason": string }]
}
`.trim();

// ---- Deterministic pre-processing ----------------------------------------

/**
 * Pre-computes hints the LLM must respect: quiet-hour status, escalation
 * flags, and a dedupe key set. Keeps agent output stable and cheap.
 */
export function preprocessEvidence(ev: NotificationEvidence) {
  const now = new Date(ev.now);
  const quiet = isQuietHours(now, ev.user.timezone, ev.user.quiet_hours);
  const dedupe = new Set(ev.already_sent_keys ?? []);

  const escalationHints: { id: string; reason: string }[] = [];
  for (const e of ev.events) {
    if (e.type === "exam_deadline" && e.due_at) {
      const hrs = (new Date(e.due_at).getTime() - now.getTime()) / 36e5;
      if (hrs > 0 && hrs < 48)
        escalationHints.push({ id: e.id, reason: "exam deadline <48h" });
    }
    if (e.type === "revision_due" && e.due_at) {
      const days = (now.getTime() - new Date(e.due_at).getTime()) / 864e5;
      if (days > 7)
        escalationHints.push({ id: e.id, reason: "revision overdue >7d" });
    }
    if (e.source === "payment" && e.type === "subscription_expiring")
      escalationHints.push({ id: e.id, reason: "subscription expiring" });
  }
  if ((ev.user.inactivity_days ?? 0) > 5)
    escalationHints.push({ id: "user", reason: "long inactivity" });

  return { quiet, dedupe: [...dedupe], escalationHints };
}

function isQuietHours(
  now: Date,
  _tz?: string,
  window?: { start: string; end: string },
): boolean {
  if (!window) return false;
  const hm = now.toISOString().slice(11, 16);
  const { start, end } = window;
  return start <= end ? hm >= start && hm < end : hm >= start || hm < end;
}

// ---- Agent call -----------------------------------------------------------

export interface NotificationAgentResult {
  bundle: NotificationBundle;
  raw: string;
  model: string;
}

export async function runNotificationWatcher(
  evidence: NotificationEvidence,
  apiKey: string,
): Promise<NotificationAgentResult> {
  const hints = preprocessEvidence(evidence);

  const body = {
    model: MODEL,
    messages: [
      { role: "system", content: NOTIFICATION_SYSTEM_PROMPT },
      {
        role: "user",
        content: JSON.stringify({
          evidence,
          preprocessing_hints: hints,
          categories: NOTIFICATION_CATEGORIES,
        }),
      },
    ],
    response_format: { type: "json_object" },
  };

  const res = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Notification agent gateway ${res.status}: ${txt}`);
  }

  const json = (await res.json()) as {
    choices: { message: { content: string } }[];
  };
  const raw = json.choices?.[0]?.message?.content ?? "{}";

  let parsed: Partial<NotificationBundle> = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = {};
  }

  const bundle: NotificationBundle = {
    version: NOTIFICATION_AGENT_VERSION,
    generated_at: evidence.now,
    notifications: (parsed.notifications ?? []).map((n) => ({
      ...n,
      channels: n.channels?.length ? n.channels : ["in_app"],
    })),
    digest: parsed.digest ?? undefined,
    suppressed: parsed.suppressed ?? [],
    escalations: parsed.escalations ?? hints.escalationHints,
  };

  return { bundle, raw, model: MODEL };
}
