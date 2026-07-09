/**
 * Email integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface EmailProvider {
  id: string;
  send(input: { to: string; from: string; subject: string; html: string; text?: string; templateId?: string; variables?: Record<string, unknown> }): Promise<{ messageId: string }>;
}

export const emailNotImplemented = () => {
  throw new Error("Email integration not implemented yet");
};
