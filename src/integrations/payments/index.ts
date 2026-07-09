/**
 * Payments integration barrel (Prompt 21.5).
 */
export * from "./types";
export {
  FREE_PLAN,
  PRO_PLAN,
  TEAM_PLAN,
  getPlan,
  getDefaultPlan,
  listPlans,
  registerPlan,
} from "./plans";

/** Legacy P21.1 scaffold export retained. */
export interface PaymentsProvider {
  id: "stripe" | "paddle" | "razorpay";
  createCheckoutSession(input: {
    userId: string;
    priceId: string;
    successUrl: string;
    cancelUrl: string;
  }): Promise<{ url: string; sessionId: string }>;
  cancelSubscription(subscriptionId: string): Promise<void>;
  handleWebhook(rawBody: string, signature: string): Promise<{ type: string; data: unknown }>;
}

export const paymentsNotImplemented = () => {
  throw new Error("Payments provider not enabled. Ask the user to enable Stripe or Paddle.");
};
