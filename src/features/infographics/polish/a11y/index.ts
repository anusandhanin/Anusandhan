/**
 * Accessibility audit helpers — used by the polish overlay and CI to
 * confirm keyboard workflows, screen reader labels, contrast, and
 * reduced-motion compliance.
 */

export interface A11yFinding {
  id: string;
  severity: "critical" | "warning" | "info";
  message: string;
  hint: string;
}

const REQUIRED_ARIA_ON = ["button", "a", "input", "textarea", "select"];

export function auditRoot(root: ParentNode): A11yFinding[] {
  const findings: A11yFinding[] = [];
  const nodes = root.querySelectorAll<HTMLElement>(REQUIRED_ARIA_ON.join(","));
  nodes.forEach((el, i) => {
    const label =
      el.getAttribute("aria-label") ||
      el.getAttribute("aria-labelledby") ||
      el.textContent?.trim();
    if (!label) {
      findings.push({
        id: `label-${i}`,
        severity: "critical",
        message: `${el.tagName.toLowerCase()} without accessible name`,
        hint: "Add aria-label or visible text.",
      });
    }
  });
  const imgs = root.querySelectorAll("img:not([alt])");
  imgs.forEach((_, i) =>
    findings.push({
      id: `img-${i}`,
      severity: "critical",
      message: "Image without alt attribute",
      hint: "Use alt=\"\" for decorative images.",
    }),
  );
  return findings;
}

/** Relative luminance contrast ratio per WCAG. */
export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = luminance(fgHex);
  const l2 = luminance(bgHex);
  const [a, b] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (a + 0.05) / (b + 0.05);
}

export function meetsAA(fgHex: string, bgHex: string, large = false): boolean {
  return contrastRatio(fgHex, bgHex) >= (large ? 3 : 4.5);
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}
