/**
 * Flashcards V5 — progressive UI reveal.
 *
 * The interface should reveal itself naturally instead of overwhelming
 * the learner. Given raw session state, `deriveReveal()` returns which
 * secondary surfaces are currently allowed to render. The consumer
 * (home.tsx / review-session.tsx) reads flags — never state variables.
 *
 * The rule of thumb:
 *   - First review, back not yet shown  → card + Show answer only.
 *   - First flip                          → confidence buttons.
 *   - After first rating                  → Raman quick actions.
 *   - After 3 ratings                     → live session insights.
 *   - After completion                    → reflection panel.
 *
 * Pure — no React.
 */

export interface RevealFlags {
  /** Confidence rating row. */
  confidence: boolean;
  /** Raman inline actions (Explain, Simpler, Related). */
  ramanActions: boolean;
  /** Live session insights (accuracy chip, streak). */
  liveInsights: boolean;
  /** Reflection card at the end of the session. */
  reflection: boolean;
  /** Memory heatmap on the Home surface. */
  heatmap: boolean;
}

export interface RevealInput {
  /** Number of cards the student has rated this session. */
  ratedThisSession: number;
  /** Whether the current card back face is visible. */
  flipped: boolean;
  /** Whether the session is complete. */
  complete: boolean;
  /** Total lifetime cards reviewed — used to decide heatmap visibility. */
  lifetimeReviews: number;
}

export function deriveReveal(input: RevealInput): RevealFlags {
  const { ratedThisSession, flipped, complete, lifetimeReviews } = input;
  return {
    confidence: flipped,
    ramanActions: flipped && ratedThisSession >= 1,
    liveInsights: ratedThisSession >= 3,
    reflection: complete,
    heatmap: lifetimeReviews >= 5,
  };
}
