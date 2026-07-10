/**
 * Notification preferences (Prompt 21.7).
 *
 * Provider-agnostic in-memory store. Sensible defaults per category.
 */

import type {
  NotificationCategory,
  NotificationPreference,
  UserPreferences,
} from "./types";

const DEFAULTS: Partial<Record<NotificationCategory, NotificationPreference>> = {
  daily_mission: { category: "daily_mission", enabled: true, channels: ["in_app", "web_push"], frequency: "immediate" },
  study_reminder: { category: "study_reminder", enabled: true, channels: ["in_app"], frequency: "daily" },
  revision_reminder: { category: "revision_reminder", enabled: true, channels: ["in_app"], frequency: "daily" },
  mock_completed: { category: "mock_completed", enabled: true, channels: ["in_app"], frequency: "immediate" },
  exam_deadline: { category: "exam_deadline", enabled: true, channels: ["in_app", "email"], priority: "high" },
  application_opening: { category: "application_opening", enabled: true, channels: ["in_app", "email"], priority: "high" },
  ai_summary_ready: { category: "ai_summary_ready", enabled: true, channels: ["in_app"], frequency: "immediate" },
  ocr_completed: { category: "ocr_completed", enabled: true, channels: ["in_app"], frequency: "immediate" },
  achievement_unlocked: { category: "achievement_unlocked", enabled: true, channels: ["in_app"], frequency: "immediate" },
  subscription: { category: "subscription", enabled: true, channels: ["in_app", "email"], priority: "high" },
  system_announcement: { category: "system_announcement", enabled: true, channels: ["in_app"], priority: "normal" },
  security_alert: { category: "security_alert", enabled: true, channels: ["in_app", "email"], priority: "critical" },
};

const store = new Map<string, UserPreferences>();

export function defaultPreferences(userId: string): UserPreferences {
  return { userId, categories: { ...DEFAULTS }, updatedAt: new Date().toISOString() };
}

export function getPreferences(userId: string): UserPreferences {
  return store.get(userId) ?? defaultPreferences(userId);
}

export function updatePreferences(
  userId: string,
  patch: Partial<Record<NotificationCategory, Partial<NotificationPreference>>>,
): UserPreferences {
  const current = getPreferences(userId);
  const categories = { ...current.categories };
  for (const [k, v] of Object.entries(patch)) {
    const key = k as NotificationCategory;
    categories[key] = {
      ...(categories[key] ?? DEFAULTS[key] ?? { category: key, enabled: true, channels: ["in_app"] }),
      ...v,
      category: key,
    };
  }
  const next: UserPreferences = { userId, categories, updatedAt: new Date().toISOString() };
  store.set(userId, next);
  return next;
}

export function shouldDeliver(
  userId: string,
  category: NotificationCategory,
  channel: NotificationPreference["channels"][number],
): boolean {
  const pref = getPreferences(userId).categories[category] ?? DEFAULTS[category];
  if (!pref?.enabled) return false;
  return pref.channels.includes(channel);
}

export function __resetPreferencesForTesting(): void {
  store.clear();
}
