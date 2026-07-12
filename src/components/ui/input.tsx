import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    // Presentation-only Title Case: applies to `search` inputs (mirrors
    // AppSearch) or when the caller opts in via `data-title-case`.
    // Never affects email/password/url/number/tel where casing matters.
    const optIn = (props as Record<string, unknown>)["data-title-case"] !== undefined;
    const titleCase = optIn || type === "search";
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-xl border border-border bg-card px-3.5 text-[15px] transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-transparent disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          titleCase && "capitalize placeholder:normal-case",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
