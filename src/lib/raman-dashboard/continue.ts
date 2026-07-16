/**
 * Continue Learning — resolve the single most-relevant "next thing"
 * so the learner never has to decide.
 *
 * Priority:
 *   1. Active/recent Raman conversation (last 24h)
 *   2. Last chapter in progress
 *   3. Overdue revision
 *   4. Recommended action
 *   5. Fresh chat
 */

import type { RamanContextSnapshot } from "@/lib/raman-context";

export type NextAction = {
  kind: "chat" | "chapter" | "revision" | "quiz" | "upload" | "fresh";
  title: string;
  subtitle?: string;
  href: string;
  search?: Record<string, string>;
};

export function resolveNextAction(
  ctx: RamanContextSnapshot,
  lastChat: { id: string; title: string | null; updated_at: string } | null,
): NextAction {
  if (lastChat) {
    const ageMs = Date.now() - new Date(lastChat.updated_at).getTime();
    if (ageMs < 24 * 60 * 60 * 1000) {
      return {
        kind: "chat",
        title: lastChat.title || "Continue your conversation",
        subtitle: "Pick up where you left off with Raman",
        href: "/raman/tutor",
        search: { session: lastChat.id },
      };
    }
  }
  if (ctx.chapter?.label) {
    return {
      kind: "chapter",
      title: `Continue ${ctx.chapter.label}`,
      subtitle: "Resume the chapter you're reading",
      href: `/classroom/${ctx.chapter.slug}`,
    };
  }
  const overdue = ctx.si?.revision?.overdue?.[0];
  if (overdue) {
    return {
      kind: "revision",
      title: `Revise ${overdue.title}`,
      subtitle: "Overdue — protect last week's mastery",
      href: "/raman/tutor",
    };
  }
  const rec = ctx.si?.recommendations?.[0];
  if (rec?.title) {
    return {
      kind: "quiz",
      title: rec.title,
      subtitle: rec.reason ?? "Recommended next step",
      href: rec.cta?.to ?? "/raman/tutor",
    };
  }
  return {
    kind: "fresh",
    title: "Start a new conversation",
    subtitle: "Ask Raman anything — text, PDFs, images or math",
    href: "/raman/tutor",
  };
}

