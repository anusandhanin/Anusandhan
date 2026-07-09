/**
 * Payments layer types (Prompt 21.5).
 *
 * Provider-agnostic. Application code imports only from
 * `@/integrations/payments` — adapter modules stay private.
 */

export type PaymentProviderId = "stripe" | "paddle" | "razorpay" | "manual";
export type BillingInterval = "month" | "year" | "lifetime" | "one_time";
export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "unpaid"
  | "paused";

export interface PriceRef {
  provider: PaymentProviderId;
  priceId: string;
  currency: string;
  amountCents: number;
  interval: BillingInterval;
}

export interface Plan {
  id: string; // internal plan key: "free" | "pro" | "team" | ...
  name: string;
  description?: string;
  tier: number; // higher = more capable
  prices: PriceRef[];
  entitlements: EntitlementGrant[];
  isDefault?: boolean;
}

export interface EntitlementGrant {
  key: string; // feature key: "ai.requests_per_day", "notes.max"
  /** Boolean gates ("feature enabled") use `enabled`; quotas use `limit`. */
  enabled?: boolean;
  limit?: number;
  meta?: Record<string, string | number | boolean>;
}

export interface CheckoutSessionRequest {
  userId: string;
  planId: string;
  priceId: string;
  successUrl: string;
  cancelUrl: string;
  couponId?: string;
  metadata?: Record<string, string>;
}

export interface CheckoutSession {
  provider: PaymentProviderId;
  sessionId: string;
  url: string;
  expiresAt?: number;
}

export interface Subscription {
  provider: PaymentProviderId;
  subscriptionId: string;
  userId: string;
  planId: string;
  status: SubscriptionStatus;
  currentPeriodEnd?: number;
  cancelAtPeriodEnd?: boolean;
  trialEndsAt?: number;
}

export type PaymentEventType =
  | "checkout.completed"
  | "subscription.created"
  | "subscription.updated"
  | "subscription.canceled"
  | "invoice.paid"
  | "invoice.failed";

export interface PaymentEvent {
  provider: PaymentProviderId;
  type: PaymentEventType;
  userId?: string;
  planId?: string;
  subscription?: Subscription;
  receivedAt: number;
  raw?: unknown;
}

export interface PaymentsProviderAdapter {
  id: PaymentProviderId;
  createCheckoutSession(req: CheckoutSessionRequest): Promise<CheckoutSession>;
  cancelSubscription(subscriptionId: string): Promise<void>;
  parseWebhook(rawBody: string, signature: string): Promise<PaymentEvent>;
}
