/**
 * Webhooks integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface WebhooksProvider {
  id: string;
  verify(input: { rawBody: string; signature: string; secret: string }): Promise<boolean>;
  dispatch(input: { url: string; payload: unknown; secret?: string }): Promise<{ status: number }>;
}

export const webhooksNotImplemented = () => {
  throw new Error("Webhooks integration not implemented yet");
};
