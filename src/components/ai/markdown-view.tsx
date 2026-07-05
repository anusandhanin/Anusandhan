// Shared markdown renderer for Anusandhan.
// Renders GitHub-flavored markdown, KaTeX math (inline `$…$` and block `$$…$$`),
// syntax-highlighted code, and safely-sanitized inline SVG diagrams (either
// fenced ```svg blocks or raw <svg>…</svg> in the response).
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import DOMPurify from "dompurify";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";

// Extract svg blocks (fenced ```svg ... ``` OR raw <svg>...</svg>) from text
// and return an ordered list of segments. Each segment is either a markdown
// string or a raw svg string ready to sanitize + render.
type Segment = { kind: "md"; text: string } | { kind: "svg"; svg: string };

function splitSvgSegments(text: string): Segment[] {
  const segments: Segment[] = [];
  // Match either ```svg ... ``` fenced block or a top-level <svg ...>...</svg>.
  const regex = /```svg\s*\n?([\s\S]*?)```|(<svg\b[\s\S]*?<\/svg>)/gi;
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > lastIndex) {
      segments.push({ kind: "md", text: text.slice(lastIndex, m.index) });
    }
    const svg = (m[1] ?? m[2] ?? "").trim();
    if (svg) segments.push({ kind: "svg", svg });
    lastIndex = m.index + m[0].length;
  }
  if (lastIndex < text.length) {
    segments.push({ kind: "md", text: text.slice(lastIndex) });
  }
  if (segments.length === 0) segments.push({ kind: "md", text });
  return segments;
}

function sanitizeSvg(raw: string): string {
  // Ensure we always feed DOMPurify a proper <svg> root.
  const trimmed = raw.trim();
  const wrapped = /^<svg\b/i.test(trimmed) ? trimmed : `<svg xmlns="http://www.w3.org/2000/svg">${trimmed}</svg>`;
  return DOMPurify.sanitize(wrapped, {
    USE_PROFILES: { svg: true, svgFilters: true },
    // Strip any <script> or event handlers even if the profile allowed them.
    FORBID_TAGS: ["script", "foreignObject"],
    FORBID_ATTR: ["onload", "onclick", "onerror", "onmouseover", "onmouseenter"],
  });
}

function normalizeMarkdown(text: string): string {
  return text
    // Gemini and many textbooks commonly emit LaTeX with \(...\) / \[...\].
    // remark-math only parses dollar delimiters, so normalize before rendering.
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, eq) => `$$\n${eq.trim()}\n$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, eq) => `$${eq.trim()}$`)
    // Preserve literal currency ($5) — escape any $ followed by a digit and
    // not part of a math expression so remark-math skips it.
    .replace(/(^|[\s(])\$(\d)/g, (_, pre, d) => `${pre}\\$${d}`);
}

export function MarkdownView({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const segments = splitSvgSegments(text);

  return (
    <div
      className={
        "prose prose-sm sm:prose-base dark:prose-invert max-w-none " +
        "prose-headings:font-heading prose-headings:text-foreground " +
        "prose-p:text-foreground prose-strong:text-foreground " +
        "prose-pre:bg-slate-900 prose-pre:text-slate-100 prose-pre:rounded-xl prose-pre:p-3 prose-pre:overflow-x-auto " +
        "prose-code:before:hidden prose-code:after:hidden prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-[0.85em] " +
        "prose-a:text-brand prose-table:text-sm prose-th:bg-muted " +
        "[&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&_.katex-display]:py-1 " +
        "[&_.katex]:text-[0.95em] [&_table]:block [&_table]:overflow-x-auto " +
        (className ?? "")
      }
    >
      {segments.map((seg, i) =>
        seg.kind === "svg" ? (
          <figure
            key={i}
            className="not-prose my-3 flex justify-center overflow-x-auto rounded-xl border border-border bg-background p-3 [&_svg]:h-auto [&_svg]:max-w-full"
            // Sanitized above — safe to inject as SVG element tree.
            dangerouslySetInnerHTML={{ __html: sanitizeSvg(seg.svg) }}
          />
        ) : (
          <ReactMarkdown
            key={i}
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[rehypeKatex, [rehypeHighlight, { ignoreMissing: true }]]}
          >
            {normalizeMarkdown(seg.text)}
          </ReactMarkdown>
        ),
      )}
    </div>
  );
}
