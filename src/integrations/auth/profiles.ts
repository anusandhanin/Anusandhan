/**
 * Profile service (Prompt 21.6).
 *
 * Provider-agnostic profile store. Defaults to an in-memory implementation
 * so tests and diagnostics work without a backend; a persistent adapter
 * can be registered later.
 */

import type { UserProfile } from "./types";

export interface ProfileStore {
  get(userId: string): Promise<UserProfile | null>;
  upsert(profile: UserProfile): Promise<UserProfile>;
  patch(userId: string, patch: Partial<UserProfile>): Promise<UserProfile>;
}

class MemoryProfileStore implements ProfileStore {
  private profiles = new Map<string, UserProfile>();

  async get(userId: string): Promise<UserProfile | null> {
    return this.profiles.get(userId) ?? null;
  }

  async upsert(profile: UserProfile): Promise<UserProfile> {
    const next = { ...profile, updatedAt: new Date().toISOString() };
    this.profiles.set(profile.userId, next);
    return next;
  }

  async patch(userId: string, patch: Partial<UserProfile>): Promise<UserProfile> {
    const existing = (await this.get(userId)) ?? defaultProfile(userId);
    const merged: UserProfile = {
      ...existing,
      ...patch,
      aiPreferences: { ...existing.aiPreferences, ...(patch.aiPreferences ?? {}) },
      notificationPreferences: { ...existing.notificationPreferences, ...(patch.notificationPreferences ?? {}) },
      selectedExams: patch.selectedExams ?? existing.selectedExams,
      subjects: patch.subjects ?? existing.subjects,
      metadata: { ...(existing.metadata ?? {}), ...(patch.metadata ?? {}) },
      updatedAt: new Date().toISOString(),
    };
    this.profiles.set(userId, merged);
    return merged;
  }

  __reset() {
    this.profiles.clear();
  }
}

export function defaultProfile(userId: string): UserProfile {
  return {
    userId,
    theme: "system",
    language: "en",
    timezone: "UTC",
    selectedExams: [],
    subjects: [],
    aiPreferences: { streaming: true, tone: "concise" },
    notificationPreferences: { email: true, push: false, inApp: true },
    updatedAt: new Date().toISOString(),
  };
}

let store: ProfileStore = new MemoryProfileStore();

export function registerProfileStore(next: ProfileStore): void {
  store = next;
}

export async function getProfile(userId: string): Promise<UserProfile> {
  return (await store.get(userId)) ?? defaultProfile(userId);
}

export async function updateProfile(userId: string, patch: Partial<UserProfile>): Promise<UserProfile> {
  return store.patch(userId, patch);
}

export function __resetProfilesForTesting(): void {
  if (store instanceof MemoryProfileStore) store.__reset();
}
