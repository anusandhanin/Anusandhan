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
        {text}
      </ReactMarkdown>
    </div>
  );
}
