import { memo } from "react";

export const ReadingProgressBar = memo(function ReadingProgressBar({ pct }: { pct: number }) {
  return (
    <div
      className="fixed top-0 left-0 right-0 z-40 h-[3px] bg-transparent pointer-events-none"
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Reading progress"
    >
      <div
        className="h-full bg-gradient-to-r from-brand via-brand to-primary transition-transform duration-150 ease-out origin-left"
        style={{ transform: `scaleX(${pct / 100})` }}
      />
    </div>
  );
});
