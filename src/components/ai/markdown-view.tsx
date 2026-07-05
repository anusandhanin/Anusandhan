// Shared markdown renderer for Anusandhan.
// Renders GitHub-flavored markdown, KaTeX math, syntax-highlighted code, and
// safely-sanitized inline SVG diagrams. During streaming, incomplete SVG
// blocks are hidden behind a "Drawing diagram…" skeleton so students never
// see raw XML or markdown fences.
import { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import DOMPurify from "dompurify";
import { SvgDiagram, SvgDrawingSkeleton } from "./svg-diagram";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";

type Segment =
  | { kind: "md"; text: string }
  | { kind: "svg"; svg: string }
  | { kind: "svg-pending" };

// Split the text into markdown / completed-svg / pending-svg segments.
// A "pending" segment appears when the text contains an opening ```svg fence
// or <svg ...> tag without its matching closer — during streaming.
function splitSegments(text: string): Segment[] {
  const segments: Segment[] = [];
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

  const remainder = text.slice(lastIndex);
  // Look for an incomplete svg / fence in the remainder.
  const fenceOpen = /```svg\b/i.exec(remainder);
  const svgOpen = /<svg\b/i.exec(remainder);
  let cutAt = -1;
  if (fenceOpen && svgOpen) cutAt = Math.min(fenceOpen.index, svgOpen.index);
  else if (fenceOpen) cutAt = fenceOpen.index;
  else if (svgOpen) cutAt = svgOpen.index;

  if (cutAt >= 0) {
    if (cutAt > 0) segments.push({ kind: "md", text: remainder.slice(0, cutAt) });
    segments.push({ kind: "svg-pending" });
  } else if (remainder) {
    segments.push({ kind: "md", text: remainder });
  }

  if (segments.length === 0) segments.push({ kind: "md", text });
  return segments;
}

function sanitizeSvg(raw: string): string {
  const trimmed = raw.trim();
  const wrapped = /^<svg\b/i.test(trimmed) ? trimmed : `<svg xmlns="http://www.w3.org/2000/svg">${trimmed}</svg>`;
  return DOMPurify.sanitize(wrapped, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ["script", "foreignObject"],
    FORBID_ATTR: ["onload", "onclick", "onerror", "onmouseover", "onmouseenter"],
  });
}

function normalizeMarkdown(text: string): string {
  return text
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, eq) => `$$\n${eq.trim()}\n$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, eq) => `$${eq.trim()}$`)
    .replace(/(^|[\s(])\$(\d)/g, (_, pre, d) => `${pre}\\$${d}`);
}

export function MarkdownView({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const segments = useMemo(() => splitSegments(text), [text]);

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
      {segments.map((seg, i) => {
        if (seg.kind === "svg-pending") return <SvgDrawingSkeleton key={i} />;
        if (seg.kind === "svg") return <SvgDiagram key={i} svg={sanitizeSvg(seg.svg)} />;
        return (
          <ReactMarkdown
            key={i}
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[rehypeKatex, [rehypeHighlight, { ignoreMissing: true }]]}
          >
            {normalizeMarkdown(seg.text)}
          </ReactMarkdown>
        );
      })}
    </div>
  );
}
