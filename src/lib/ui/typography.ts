/**
 * Presentation helpers for the Naming & Typography Standard.
 * Pure functions — no state, no side effects. Safe to import anywhere.
 */

const SMALL_WORDS = new Set([
  "a", "an", "and", "as", "at", "but", "by", "for", "if", "in", "of",
  "on", "or", "the", "to", "vs", "via", "with",
]);

/**
 * Convert a free-form string into Title Case for display only.
 * Preserves ALLCAPS acronyms (>=2 chars) and lowercases connective words
 * except when they are the first/last token.
 */
export function toTitleCase(input: string): string {
  if (!input) return "";
  const words = input.trim().split(/\s+/);
  return words
    .map((word, index) => {
      if (/^[A-Z]{2,}$/.test(word)) return word;
      const lower = word.toLowerCase();
      if (index !== 0 && index !== words.length - 1 && SMALL_WORDS.has(lower)) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

/**
 * Tailwind className fragment that renders typed text in Title Case
 * without changing the underlying value. Attach to any text input so
 * search behavior stays case-insensitive while presentation improves.
 */
export const TITLE_CASE_INPUT_CLASS =
  "capitalize placeholder:normal-case";
