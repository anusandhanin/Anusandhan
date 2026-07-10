/**
 * Notification types (Prompt 21.7).
 */

export type NotificationCategory =
  | "daily_mission"
  | "study_reminder"
  | "revision_reminder"
  | "mock_completed"
  | "exam_deadline"
  | "application_opening"
  | "ai_summary_ready"
  | "ocr_completed"
  | "achievement_unlocked"
  | "subscription"
  | "system_announcement"
  | "security_alert"
  | (string & {});

export type NotificationPriority = "low" | "normal" | "high" | "critical";
export type NotificationChannel = "in_app" | "web_push" | "email" | "mobile_push";

export interface NotificationRecord {
  id: string;
  userId: string | "broadcast";
  category: NotificationCategory;
  priority: NotificationPriority;
  title: string;
  body: string;
  url?: string;
  data?: Record<string, unknown>;
  createdAt: string;
  readAt?: string;
  archivedAt?: string;
  deletedAt?: string;
  groupKey?: string;
}

export interface NotificationPreference {
  category: NotificationCategory;
  enabled: boolean;
  channels: NotificationChannel[];
  frequency?: "immediate" | "hourly" | "daily";
  priority?: NotificationPriority;
  quietHours?: { start: string; end: string; timezone?: string };
}

export interface UserPreferences {
  userId: string;
  categories: Partial<Record<NotificationCategory, NotificationPreference>>;
  updatedAt: string;
}

export interface NotificationTemplate {
  id: string;
  category: NotificationCategory;
  version: number;
  locale: string;
  title: string;
  body: string;
  markdown?: boolean;
  variables?: string[];
}

export interface WebPushSubscription {
  id: string;
  userId: string;
  endpoint: string;
  keysHash: string; // masked; raw keys never stored here
  createdAt: string;
  lastSeenAt?: string;
}

export interface DeliveryAttempt {
  id: string;
  notificationId: string;
  channel: NotificationChannel;
  status: "queued" | "sent" | "failed" | "skipped";
  latencyMs?: number;
  error?: string;
  attemptedAt: string;
}

export interface EmailAdapter {
  id: string;
  send(input: { to: string; subject: string; html: string; text?: string }): Promise<{ id: string }>;
}

export interface MobilePushAdapter {
  id: string;
  send(input: { userId: string; title: string; body: string; data?: Record<string, unknown> }): Promise<{ id: string }>;
}
