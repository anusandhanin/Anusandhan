/**
 * Build a deep link into the Ask Raman workspace pre-loaded with
 * the caller's context. Used by every surface's `<RamanEntry>` menu
 * so opening Raman is one-click, zero-manual-prompting.
 */
import type { UniversalContext } from "./context-bus";

export type RamanDeepLink = {
  to: "/ask-raman";
  search: Record<string, string>;
};

export function buildRamanDeepLink(
  patch: Partial<UniversalContext> & { prompt?: string; action?: string },
): RamanDeepLink {
  const search: Record<string, string> = {};
  if (patch.prompt)             search.prompt = patch.prompt;
  if (patch.action)             search.action = patch.action;
  if (patch.surface)            search.surface = patch.surface;
  if (patch.subject)            search.subject = patch.subject;
  if (patch.chapter?.title)     search.chapter = patch.chapter.title;
  if (patch.chapter?.id)        search.chapterId = patch.chapter.id;
  if (patch.concept?.title)     search.concept = patch.concept.title;
  if (patch.document?.title)    search.doc = patch.document.title;
  if (patch.document?.id)       search.docId = patch.document.id;
  if (patch.selection)          search.selection = patch.selection.slice(0, 800);
  if (patch.mock?.id)           search.mockId = patch.mock.id;
  if (patch.pyq?.question)      search.pyq = patch.pyq.question.slice(0, 400);
  return { to: "/ask-raman", search };
}
