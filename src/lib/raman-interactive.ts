// Phase 22 — Interactive Learning Experience
// Client-only heuristic parser that turns Raman's markdown responses into
// interactive question blocks. Never hardcodes educational content — it only
// detects the *shape* of what Raman already produced.

export type InteractiveSegment =
  | { type: "markdown"; text: string }
  | { type: "mcq"; prompt: string; options: string[]; multi: boolean }
  | { type: "tf"; prompt: string }
  | { type: "yesno"; prompt: string }
  | { type: "fib"; prompt: string; blanks: number }
  | { type: "numerical"; prompt: string };

const OPTION_RE =
  /^\s*(?:[-*]\s*)?(?:\(?([A-Fa-f]|[1-6])[).:\]]|[○◯▢☐])\s+(.+?)\s*$/;

function isTF(a: string, b: string) {
  return /^\s*true\s*$/i.test(a) && /^\s*false\s*$/i.test(b);
}
function isYN(a: string, b: string) {
  return /^\s*yes\s*$/i.test(a) && /^\s*no\s*$/i.test(b);
}

/**
 * Split assistant markdown into interactive + plain markdown segments.
 * Only converts a block when the pattern is unambiguous — otherwise the
 * text falls through to normal markdown rendering.
 */
export function parseRamanContent(text: string): InteractiveSegment[] {
  const out: InteractiveSegment[] = [];
  const lines = text.split(/\r?\n/);
  let buf: string[] = [];
  const flush = () => {
    if (!buf.length) return;
    const t = buf.join("\n").trimEnd();
    if (t.trim()) out.push({ type: "markdown", text: t });
    buf = [];
  };

  let i = 0;
  while (i < lines.length) {
    const ln = lines[i];

    // Fenced code block — never parse inside.
    if (/^\s*```/.test(ln)) {
      buf.push(ln);
      i++;
      while (i < lines.length) {
        buf.push(lines[i]);
        if (/^\s*```/.test(lines[i])) { i++; break; }
        i++;
      }
      continue;
    }

    // Look ahead for question + option list.
    const q = ln.match(/^(.+\?)\s*$/);
    if (q) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      const opts: string[] = [];
      while (j < lines.length) {
        const om = lines[j].match(OPTION_RE);
        if (!om) break;
        opts.push(om[2].trim());
        j++;
      }
      if (opts.length >= 2 && opts.length <= 6) {
        flush();
        const prompt = q[1].trim();
        if (opts.length === 2 && isTF(opts[0], opts[1])) {
          out.push({ type: "tf", prompt });
        } else if (opts.length === 2 && isYN(opts[0], opts[1])) {
          out.push({ type: "yesno", prompt });
        } else {
          const multi = /select all|choose all|multiple correct|more than one/i.test(prompt);
          out.push({ type: "mcq", prompt, options: opts, multi });
        }
        i = j;
        continue;
      }
    }

    // Fill-in-the-blank: contains 3+ underscores anywhere.
    if (/_{3,}/.test(ln) && ln.trim().length > 5) {
      flush();
      const blanks = (ln.match(/_{3,}/g) || []).length;
      out.push({ type: "fib", prompt: ln.trim(), blanks });
      i++;
      continue;
    }

    // Explicit numerical marker: "[numerical] ..." or "Numerical: ..."
    const numM = ln.match(/^\s*(?:\[numerical\]|numerical:)\s*(.+)$/i);
    if (numM) {
      flush();
      out.push({ type: "numerical", prompt: numM[1].trim() });
      i++;
      continue;
    }

    buf.push(ln);
    i++;
  }
  flush();
  return out;
}

export function hasInteractiveContent(segs: InteractiveSegment[]) {
  return segs.some((s) => s.type !== "markdown");
}
