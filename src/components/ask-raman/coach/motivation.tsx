// Ask Raman — Motivation strip. Only shown when there is genuine progress
// to reference. Never generic quotes.

import { Sparkles } from "lucide-react";

export function MotivationStrip({ message }: { message: string }) {
  return (
    <p className="mt-2 text-[11.5px] text-muted-foreground inline-flex items-center gap-1.5">
      <Sparkles className="size-3 text-brand" /> {message}
    </p>
  );
}
