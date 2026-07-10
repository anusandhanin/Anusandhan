/**
 * Auth types (Prompt 21.6).
 *
 * Provider-agnostic definitions consumed by session/permission/role/profile
 * modules. No provider-specific types leak into application code.
 */

export type Role =
  | "student"
  | "premium_student"
  | "teacher"
  | "institution"
  | "moderator"
  | "administrator"
  | "super_admin"
  | (string & {});

export type Permission =
  | "profile.read"
  | "profile.write"
  | "storage.read"
  | "storage.write"
  | "storage.delete"
  | "admin.observability"
  | "admin.storage"
  | "admin.auth"
  | (string & {});

export interface AuthUser {
  id: string;
  email?: string;
  displayName?: string;
  roles: Role[];
  permissions: Permission[];
  createdAt?: string;
}

export interface SessionInfo {
  id: string;
  userId: string;
  deviceId?: string;
  userAgent?: string;
  ipHash?: string;
  issuedAt: string;
  expiresAt: string;
  lastActivityAt: string;
  refreshCount: number;
}

export interface AuthContext {
  user: AuthUser | null;
  session: SessionInfo | null;
}

export interface UserProfile {
  userId: string;
  displayName?: string;
  avatarUrl?: string;
  theme?: "light" | "dark" | "system";
  language?: string;
  timezone?: string;
  selectedExams: string[];
  subjects: string[];
  aiPreferences: {
    defaultModel?: string;
    streaming?: boolean;
    tone?: "concise" | "detailed" | "socratic";
  };
  notificationPreferences: {
    email?: boolean;
    push?: boolean;
    inApp?: boolean;
  };
  subscription?: {
    planId: string;
    status: "active" | "trialing" | "past_due" | "canceled" | "none";
    renewsAt?: string;
  };
  metadata?: Record<string, unknown>;
  updatedAt: string;
}

export type AuthErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "session_expired"
  | "session_invalid"
  | "ownership_denied";

export class AuthError extends Error {
  constructor(public code: AuthErrorCode, message?: string) {
    super(message ?? code);
    this.name = "AuthError";
  }
}
