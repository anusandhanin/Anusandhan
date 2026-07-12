import { forwardRef, type InputHTMLAttributes } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * AppSearch — the canonical search input.
 *
 * Rounded, glass-tinted, leading icon, optional clear button. Consumes app
 * tokens (`--card`, `--border`, `--ring`) so it inherits theme + focus ring
 * from the shell.
 */
export type AppSearchProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  onClear?: () => void;
};

export const AppSearch = forwardRef<HTMLInputElement, AppSearchProps>(
  function AppSearch({ className, value, onClear, placeholder = "Search…", ...rest }, ref) {
    const showClear = typeof value === "string" && value.length > 0 && Boolean(onClear);
    return (
      <div className={cn("relative flex items-center", className)}>
        <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden />
        <input
          ref={ref}
          type="search"
          value={value}
          placeholder={placeholder}
          className={cn(
            "h-10 w-full rounded-full border border-border/60 bg-card/70 backdrop-blur-sm",
            "pl-9 pr-9 text-sm text-foreground placeholder:text-muted-foreground",
            "capitalize placeholder:normal-case",
            "shadow-[var(--shadow-card,0_1px_2px_rgba(0,0,0,0.04))]",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            "transition-colors",
          )}
          {...rest}
        />
        {showClear ? (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear search"
            className="absolute right-2 grid size-6 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>
    );
  },
);
