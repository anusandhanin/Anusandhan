// Shared markdown renderer for Anusandhan.
// Renders GitHub-flavored markdown, KaTeX math (inline `$…$` and block `$$…$$`),
// and syntax-highlighted code. Long equations scroll horizontally on mobile.
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";

export function MarkdownView({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const normalizedText = text
    // Gemini and many textbooks commonly emit LaTeX with \(...\) / \[...\].
    // remark-math only parses dollar delimiters, so normalize before rendering.
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, eq) => `$$\n${eq.trim()}\n$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, eq) => `$${eq.trim()}$`)
    // Preserve literal currency ($5) — escape any $ followed by a digit and
    // not part of a math expression so remark-math skips it.
    .replace(/(^|[\s(])\$(\d)/g, (_, pre, d) => `${pre}\\$${d}`);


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
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, [rehypeHighlight, { ignoreMissing: true }]]}
      >
        {normalizedText}
      </ReactMarkdown>
    </div>
  );
}
