/**
 * Payments integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface PaymentsProvider {
  id: 'stripe' | 'paddle' | 'razorpay';
  createCheckoutSession(input: { userId: string; priceId: string; successUrl: string; cancelUrl: string }): Promise<{ url: string; sessionId: string }>;
  cancelSubscription(subscriptionId: string): Promise<void>;
  handleWebhook(rawBody: string, signature: string): Promise<{ type: string; data: unknown }>;
}

export const paymentsNotImplemented = () => {
  throw new Error("Payments integration not implemented yet");
};
