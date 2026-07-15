/**
 * Raman Quest — mentor voice.
 *
 * Pure functions that pick what Raman says between rooms. Never punishes,
 * never scolds; encourages, celebrates, and highlights the next tiny win.
 */
import type { RoomResult, QuestRoom } from "./types";

export function ramanIntroLine(room: QuestRoom): string {
  switch (room.role) {
    case "briefing": return `Let's set the scene for ${room.title}.`;
    case "warmup":   return "A quick warm-up to get your mind moving.";
    case "core":     return "Now the main event — take your time.";
    case "puzzle":   return "This one rewards careful thinking.";
    case "application": return "Time to apply what you know.";
    case "boss":     return "Final room. You've got this.";
    case "reflection": return "Let's pause and reflect together.";
  }
}

export function ramanFeedbackLine(result: RoomResult): string {
  const acc = result.accuracyPct;
  const hinted = result.hintsUsed > 0;
  if (acc >= 95) return "Beautifully done — that was almost flawless.";
  if (acc >= 85) return "Strong finish. You made that look easy.";
  if (acc >= 70) return hinted
    ? "Nice — the hints helped, and that's exactly what they're for."
    : "Nice — solid work under your own steam.";
  if (acc >= 50) return "You're getting there. Let's tighten it up in the next room.";
  return "Try again — you're closer than it feels. One more hint if you want it.";
}

export function ramanEncouragement(roomIndex: number, roomTotal: number): string {
  const remaining = roomTotal - roomIndex - 1;
  if (remaining === 0) return "Last room complete. Let's see how you did.";
  if (remaining === 1) return "One more room to go — you're almost home.";
  return `${remaining} rooms to go — keep the momentum.`;
}

/** Streak-aware micro-line for the inter-room bubble. */
export function ramanStreakLine(combo: number): string | null {
  if (combo >= 12) return "Twelve in a row. I'm raising the difficulty.";
  if (combo >= 7)  return "Seven straight — you're locked in.";
  if (combo >= 3)  return "Three correct in a row. Momentum.";
  return null;
}

/** Mistake-aware bubble line. Never scolds; names the pattern gently. */
export function ramanMistakeLine(accuracyPct: number, hintsUsed: number): string {
  if (accuracyPct >= 60) return "Small slip. The concept is landing.";
  if (hintsUsed > 0)     return "The hints helped — that's what they're for. Let's try one more.";
  return "Nice attempt. Let's practice one more before moving on.";
}
