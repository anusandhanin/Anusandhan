/**
 * SoftDivider — the only line-based separator on the canvas.
 * Use sparingly. Whitespace almost always reads better.
 */
export function SoftDivider({ className = "" }: { className?: string }) {
  return <hr className={`border-0 h-px bg-canvas-hairline ${className}`} />;
}
