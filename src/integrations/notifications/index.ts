/**
 * Notifications integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface NotificationsProvider {
  id: string;
  push(input: { userId: string; title: string; body: string; url?: string; category?: string }): Promise<{ delivered: boolean }>;
}

export const notificationsNotImplemented = () => {
  throw new Error("Notifications integration not implemented yet");
};
