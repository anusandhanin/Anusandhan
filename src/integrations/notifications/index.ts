/**
 * Notifications integration barrel (Prompt 21.7).
 */

export * from "./types";
export * from "./inbox";
export * from "./preferences";
export * from "./templates";
export * from "./webpush";
export * from "./center";

// Legacy scaffold export kept for back-compat with the P21.1 barrel.
export interface NotificationsProvider {
  id: string;
  push(input: { userId: string; title: string; body: string; url?: string; category?: string }): Promise<{ delivered: boolean }>;
}

export const notificationsNotImplemented = () => {
  throw new Error("Notifications integration not implemented yet");
};
