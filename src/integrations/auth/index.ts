/**
 * Auth integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface AuthProvider {
  id: string;
  signIn(input: { email?: string; provider?: 'google' | 'apple' | 'phone' | 'passkey' | 'magic-link' }): Promise<{ userId: string }>;
  signOut(userId: string): Promise<void>;
  getUser(userId: string): Promise<{ id: string; email?: string; roles: string[] } | null>;
}

export const authNotImplemented = () => {
  throw new Error("Auth integration not implemented yet");
};
