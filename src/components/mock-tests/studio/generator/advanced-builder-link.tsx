import { SlidersHorizontal } from "lucide-react";

export function AdvancedBuilderLink({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="text-center">
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground underline underline-offset-4 decoration-dotted"
      >
        <SlidersHorizontal className="size-3.5" />
        Advanced Builder
      </button>
    </div>
  );
}
