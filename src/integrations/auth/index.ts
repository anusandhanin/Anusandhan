/**
 * Auth integration barrel (Prompt 21.6).
 *
 * Additive layer on top of the P21.1 scaffold interface. Application code
 * imports helpers from here — never a provider-specific SDK.
 */

export * from "./types";
export * from "./roles";
export * from "./permissions";
export * from "./session";
export * from "./profiles";
export * from "./audit";

/** Legacy scaffold export retained so P21.1 callers do not break. */
export interface AuthProvider {
  id: string;
  signIn(input: { email?: string; provider?: "google" | "apple" | "phone" | "passkey" | "magic-link" }): Promise<{ userId: string }>;
  signOut(userId: string): Promise<void>;
  getUser(userId: string): Promise<{ id: string; email?: string; roles: string[] } | null>;
}

export const authNotImplemented = () => {
  throw new Error("Auth integration not implemented yet");
};
