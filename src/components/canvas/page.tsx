/**
 * PageCanvas — the warm workspace surface every authenticated page opens on.
 * Applies the Home page's warm background so pages feel like the next chapter,
 * not a different app. Handles container width and generous vertical rhythm.
 */
import type { ReactNode } from "react";

export function PageCanvas({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`-mx-4 sm:-mx-6 lg:-mx-8 -my-4 sm:-my-6 min-h-[calc(100dvh-4rem)] bg-canvas-bg text-canvas-ink ${className}`}
    >
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 pb-24 lg:pb-16 pt-6 sm:pt-8">
        {children}
      </div>
    </div>
  );
}
