// Phase 22–23 — Interactive Learning Experience
// Client-only heuristic parser that turns Raman's markdown responses into
// interactive question blocks. Never hardcodes educational content — it only
// detects the *shape* of what Raman already produced.

export type InteractiveSegment =
  | { type: "markdown"; text: string }
  | { type: "mcq"; prompt: string; options: string[]; multi: boolean; answer?: string | string[]; explanation?: string }
  | { type: "tf"; prompt: string; answer?: string; explanation?: string }
  | { type: "yesno"; prompt: string; answer?: string; explanation?: string }
  | { type: "fib"; prompt: string; blanks: number; answer?: string[]; explanation?: string }
  | { type: "numerical"; prompt: string; answer?: string; explanation?: string }
  | { type: "order"; prompt: string; items: string[]; answer?: string[]; explanation?: string }
  | { type: "match"; prompt: string; left: string[]; right: string[]; answer?: Record<string, string>; explanation?: string }
  | { type: "ar"; prompt: string; assertion: string; reason: string; answer?: string; explanation?: string }
  | { type: "mermaid"; code: string }
  | { type: "formula"; latex: string; label?: string }
  | { type: "definition"; term: string; body: string }
  | { type: "timeline"; title?: string; items: { when: string; text: string }[] }
  | { type: "steps"; title?: string; items: string[] }
  | { type: "memory"; text: string }
  | { type: "image_ref"; subject: string }
  | { type: "disclosure"; label: string; body: string };

const OPTION_RE =
  /^\s*(?:[-*]\s*)?(?:\(?([A-Fa-f]|[1-6])[).:\]]|[○◯▢☐])\s+(.+?)\s*$/;

const ANSWER_RE = /^\s*(?:\*+\s*)?(?:answer|ans|correct answer|correct)\s*[:=]\s*\*?\s*(.+?)\s*\*?\s*$/i;
const EXPLAIN_RE = /^\s*(?:\*+\s*)?(?:explanation|explain|because|reason)\s*[:=]\s*(.+)$/i;

function letterToIndex(s: string): number | null {
  const m = s.trim().match(/^([A-Fa-f])\b/);
  if (!m) return null;
  return m[1].toUpperCase().charCodeAt(0) - 65;
}

function isTF(a: string, b: string) {
  return /^\s*true\s*$/i.test(a) && /^\s*false\s*$/i.test(b);
}
function isYN(a: string, b: string) {
  return /^\s*yes\s*$/i.test(a) && /^\s*no\s*$/i.test(b);
}

// Parses "Answer: B", "Answer: True", "Answer: 42 m/s", "Answer: apple, banana".
// Returns { answer, explanation, consumed } where consumed = number of lines to skip.
function parseAnswerBlock(
  lines: string[], start: number, opts?: string[],
): { answer?: string | string[]; explanation?: string; consumed: number } {
  let i = start;
  while (i < lines.length && !lines[i].trim()) i++;
  const am = i < lines.length ? lines[i].match(ANSWER_RE) : null;
  if (!am) return { consumed: 0 };
  const raw = am[1].trim().replace(/\*+$/, "").trim();
  let answer: string | string[] = raw;
  if (opts) {
    const idx = letterToIndex(raw);
    if (idx != null && idx < opts.length) answer = opts[idx];
  }
  if (raw.includes(",") && !opts) answer = raw.split(",").map((s) => s.trim()).filter(Boolean);
  const advance = i - start + 1;
  // Look for explanation on next non-blank line.
  let j = i + 1;
  while (j < lines.length && !lines[j].trim()) j++;
  let explanation: string | undefined;
  if (j < lines.length) {
    const em = lines[j].match(EXPLAIN_RE);
    if (em) {
      const chunks = [em[1].trim()];
      let k = j + 1;
      while (k < lines.length && lines[k].trim() && !lines[k].match(/^(?:#{1,6}\s|\s*[-*]\s|.+\?$)/)) {
        chunks.push(lines[k].trim());
        k++;
      }
      explanation = chunks.join(" ");
      return { answer, explanation, consumed: advance + (k - i - 1) };
    }
  }
  return { answer, explanation, consumed: advance };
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

    // Fenced code block — intercept ```mermaid for diagram rendering.
    const fence = ln.match(/^\s*```(\w+)?\s*$/);
    if (fence) {
      const lang = (fence[1] || "").toLowerCase();
      const code: string[] = [];
      let k = i + 1;
      while (k < lines.length && !/^\s*```/.test(lines[k])) {
        code.push(lines[k]);
        k++;
      }
      if (lang === "mermaid" && code.length) {
        flush();
        out.push({ type: "mermaid", code: code.join("\n") });
        i = k + 1;
        continue;
      }
      // Passthrough as markdown code block.
      buf.push(ln);
      for (const c of code) buf.push(c);
      if (k < lines.length) buf.push(lines[k]);
      i = k + 1;
      continue;
    }

    // Display-math block ($$ ... $$) → Formula spotlight card.
    if (/^\s*\$\$\s*$/.test(ln)) {
      const math: string[] = [];
      let k = i + 1;
      while (k < lines.length && !/^\s*\$\$\s*$/.test(lines[k])) {
        math.push(lines[k]);
        k++;
      }
      if (math.length) {
        flush();
        // Look back at the last buf line for a "Formula:" label.
        let label: string | undefined;
        const prev = out.length ? out[out.length - 1] : null;
        if (prev && prev.type === "markdown") {
          const m = prev.text.trim().match(/(?:^|\n)\s*(?:\*+\s*)?formula\s*(?:\(([^)]+)\))?\s*[:\-]\s*$/i);
          if (m) {
            label = m[1] || "Formula";
            prev.text = prev.text.replace(m[0], "").trimEnd();
            if (!prev.text.trim()) out.pop();
          }
        }
        out.push({ type: "formula", latex: math.join("\n").trim(), label });
        i = k + 1;
        continue;
      }
    }

    // Labeled section headings that map to visual cards / progressive disclosure.
    // Match "**Definition:** term — body", "Timeline:", "Steps:", "Memory trick:",
    // "Example:", "Common mistake:", "Deeper:", "Practice question:", "Visual:".
    const labelM = ln.match(/^\s*(?:\*+\s*)?(definition|timeline|steps?|procedure|memory trick|mnemonic|example|common mistake|mistake|deeper|deep dive|practice(?: question)?|visual|note)\s*[:\-]\s*(.*)$/i);
    if (labelM) {
      const rawLabel = labelM[1].toLowerCase();
      const rest = labelM[2].trim();
      // Collect following block: consecutive non-empty lines + optional list.
      let k = i + 1;
      const body: string[] = [];
      // Allow one blank then a list.
      while (k < lines.length) {
        const t = lines[k];
        if (!t.trim()) {
          // Peek: if next line is a list or continuation, keep going.
          const nxt = lines[k + 1] ?? "";
          if (/^\s*(?:[-*]\s+|\d+[.)]\s+)/.test(nxt)) { k++; continue; }
          break;
        }
        // Stop at a new labeled section or heading.
        if (labelM && /^\s*(?:\*+\s*)?(definition|timeline|steps?|procedure|memory trick|mnemonic|example|common mistake|mistake|deeper|deep dive|practice(?: question)?|visual|note)\s*[:\-]/i.test(t)) break;
        if (/^#{1,6}\s/.test(t)) break;
        body.push(t);
        k++;
      }
      const fullBody = (rest ? rest + (body.length ? "\n" : "") : "") + body.join("\n");
      const listItems = body
        .map((l) => l.match(/^\s*(?:[-*]\s+|\d+[.)]\s+)(.+)$/))
        .filter((m): m is RegExpMatchArray => !!m)
        .map((m) => m[1].trim());

      if (rawLabel === "definition") {
        const dashIdx = rest.search(/\s[—–-]\s/);
        const term = dashIdx > 0 ? rest.slice(0, dashIdx).trim() : rest.replace(/[.:]\s*$/, "").trim();
        const bodyText = dashIdx > 0 ? rest.slice(dashIdx + 3).trim() : body.join("\n").trim();
        if (term) {
          flush();
          out.push({ type: "definition", term, body: bodyText });
          i = k;
          continue;
        }
      }
      if (rawLabel === "timeline" && listItems.length >= 2) {
        const items = listItems
          .map((s) => {
            const m = s.match(/^([\d/–\-]+(?:\s*(?:BCE?|CE|AD|BC))?|\d{3,4}(?:\s*[–-]\s*\d{2,4})?|[A-Z][a-z]+\s+\d{3,4})\s*[—–:\-]\s*(.+)$/);
            if (m) return { when: m[1].trim(), text: m[2].trim() };
            const m2 = s.match(/^(\S+)\s+(.+)$/);
            return m2 ? { when: m2[1], text: m2[2] } : { when: "•", text: s };
          });
        flush();
        out.push({ type: "timeline", title: rest || undefined, items });
        i = k;
        continue;
      }
      if ((rawLabel === "steps" || rawLabel === "step" || rawLabel === "procedure") && listItems.length >= 2) {
        flush();
        out.push({ type: "steps", title: rest || undefined, items: listItems });
        i = k;
        continue;
      }
      if (rawLabel === "memory trick" || rawLabel === "mnemonic") {
        flush();
        out.push({ type: "memory", text: fullBody });
        i = k;
        continue;
      }
      if (rawLabel === "visual") {
        flush();
        out.push({ type: "image_ref", subject: rest || "this concept" });
        i = k;
        continue;
      }
      // Progressive disclosure for the rest.
      if (["example", "common mistake", "mistake", "deeper", "deep dive", "practice", "practice question", "note"].includes(rawLabel)) {
        if (fullBody.trim().length > 20) {
          flush();
          out.push({ type: "disclosure", label: rawLabel === "mistake" ? "common mistake" : rawLabel, body: fullBody });
          i = k;
          continue;
        }
      }
    }

    // Inline image reference: "See the diagram of X", "Refer to a figure showing Y".
    const imgM = ln.match(/(?:see|refer to|imagine|picture|visualize)\s+(?:the\s+)?(?:a\s+|an\s+)?(diagram|graph|figure|chart|circuit|geometry figure|illustration|image)\s+(?:of|showing|depicting|for)\s+([^.!?]+)[.!?]?/i);
    if (imgM) {
      flush();
      buf.push(ln); // keep prose intact
      out.push({ type: "image_ref", subject: imgM[2].trim() });
      i++;
      flush();
      continue;
    }



    // Assertion–Reason: block starting with "Assertion:" then "Reason:" + options.
    const arA = ln.match(/^\s*(?:\*+\s*)?assertion\s*[:\-]\s*(.+)$/i);
    if (arA) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      const arR = j < lines.length ? lines[j].match(/^\s*(?:\*+\s*)?reason\s*[:\-]\s*(.+)$/i) : null;
      if (arR) {
        let k = j + 1;
        while (k < lines.length && !lines[k].trim()) k++;
        const opts: string[] = [];
        while (k < lines.length) {
          const om = lines[k].match(OPTION_RE);
          if (!om) break;
          opts.push(om[2].trim());
          k++;
        }
        if (opts.length >= 4 && opts.length <= 5) {
          flush();
          const { answer, explanation, consumed } = parseAnswerBlock(lines, k, opts);
          out.push({
            type: "ar",
            prompt: "Choose the correct option:",
            assertion: arA[1].trim(),
            reason: arR[1].trim(),
            answer: typeof answer === "string" ? answer : undefined,
            explanation,
          });
          i = k + consumed;
          continue;
        }
      }
    }

    // Ordering / Sequence: heading like "Arrange in order:" or "Put in sequence:" then numbered items.
    const orderM = ln.match(/^\s*(?:\*+\s*)?(?:arrange(?: in order)?|put in (?:order|sequence)|order the following|sequence the following)\s*[:\-]\s*(.*)$/i);
    if (orderM) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      const items: string[] = [];
      while (j < lines.length) {
        const om = lines[j].match(/^\s*(?:[-*]\s*|\d+[.)]\s*|\(?[A-Fa-f][).:]\s*)(.+?)\s*$/);
        if (!om) break;
        items.push(om[1].trim());
        j++;
      }
      if (items.length >= 3 && items.length <= 8) {
        flush();
        const { answer, explanation, consumed } = parseAnswerBlock(lines, j);
        out.push({
          type: "order",
          prompt: orderM[1].trim() || "Arrange in the correct order:",
          items,
          answer: Array.isArray(answer) ? answer : typeof answer === "string" ? answer.split(/[,→>-]+/).map((s) => s.trim()).filter(Boolean) : undefined,
          explanation,
        });
        i = j + consumed;
        continue;
      }
    }

    // Match-the-following: heading + lines like "A - X" or "1 → apple" or table rows.
    const matchM = ln.match(/^\s*(?:\*+\s*)?(?:match the following|match the (?:columns|pairs))\s*[:\-]?\s*(.*)$/i);
    if (matchM) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      const left: string[] = [];
      const right: string[] = [];
      const pairRe = /^\s*(?:[-*]\s*)?(?:\(?[A-Fa-f1-9][).:]\s*)?(.+?)\s*(?:—|-{1,2}|→|=>|:|\|)\s*(.+?)\s*$/;
      while (j < lines.length) {
        const pm = lines[j].match(pairRe);
        if (!pm) break;
        left.push(pm[1].trim());
        right.push(pm[2].trim());
        j++;
      }
      if (left.length >= 2 && left.length <= 8) {
        flush();
        const { explanation, consumed } = parseAnswerBlock(lines, j);
        // Correct pairing is left[i] → right[i] (as authored). We shuffle right for the UI.
        const answerMap: Record<string, string> = {};
        left.forEach((l, idx) => { answerMap[l] = right[idx]; });
        out.push({
          type: "match",
          prompt: matchM[1].trim() || "Match the following:",
          left,
          right,
          answer: answerMap,
          explanation,
        });
        i = j + consumed;
        continue;
      }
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
        const multi = /select all|choose all|multiple correct|more than one/i.test(prompt);
        const { answer, explanation, consumed } = parseAnswerBlock(lines, j, opts);
        if (opts.length === 2 && isTF(opts[0], opts[1])) {
          out.push({ type: "tf", prompt, answer: typeof answer === "string" ? answer : undefined, explanation });
        } else if (opts.length === 2 && isYN(opts[0], opts[1])) {
          out.push({ type: "yesno", prompt, answer: typeof answer === "string" ? answer : undefined, explanation });
        } else {
          out.push({
            type: "mcq",
            prompt,
            options: opts,
            multi,
            answer: multi ? (Array.isArray(answer) ? answer : undefined) : (typeof answer === "string" ? answer : undefined),
            explanation,
          });
        }
        i = j + consumed;
        continue;
      }
    }

    // Fill-in-the-blank: contains 3+ underscores anywhere.
    if (/_{3,}/.test(ln) && ln.trim().length > 5) {
      flush();
      const blanks = (ln.match(/_{3,}/g) || []).length;
      const { answer, explanation, consumed } = parseAnswerBlock(lines, i + 1);
      out.push({
        type: "fib",
        prompt: ln.trim(),
        blanks,
        answer: Array.isArray(answer) ? answer : typeof answer === "string" ? [answer] : undefined,
        explanation,
      });
      i = i + 1 + consumed;
      continue;
    }

    // Explicit numerical marker: "[numerical] ..." or "Numerical: ..."
    const numM = ln.match(/^\s*(?:\[numerical\]|numerical:)\s*(.+)$/i);
    if (numM) {
      flush();
      const { answer, explanation, consumed } = parseAnswerBlock(lines, i + 1);
      out.push({
        type: "numerical",
        prompt: numM[1].trim(),
        answer: typeof answer === "string" ? answer : undefined,
        explanation,
      });
      i = i + 1 + consumed;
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

/** Compare a student answer to an authored key with tolerance for whitespace/case. */
export function isAnswerCorrect(seg: InteractiveSegment, given: string | string[]): boolean | null {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  switch (seg.type) {
    case "mcq":
      if (seg.answer == null) return null;
      if (seg.multi) {
        const key = (seg.answer as string[]).map(norm).sort();
        const val = (given as string[]).map(norm).sort();
        return key.length === val.length && key.every((k, i) => k === val[i]);
      }
      return norm(String(given)) === norm(String(seg.answer));
    case "tf":
    case "yesno":
    case "numerical":
      if (seg.answer == null) return null;
      return norm(String(given)) === norm(String(seg.answer));
    case "fib":
      if (!seg.answer) return null;
      return (given as string[]).every((v, i) => norm(v) === norm(seg.answer![i] ?? ""));
    case "order":
      if (!seg.answer) return null;
      return (given as string[]).every((v, i) => norm(v) === norm(seg.answer![i] ?? ""));
    case "ar":
      if (seg.answer == null) return null;
      return norm(String(given)) === norm(String(seg.answer));
    default:
      return null;
  }
}
