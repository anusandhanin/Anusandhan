/**
 * Phase 4 — Icon wrapper.
 *
 * Enforces the platform-wide stroke width and a small set of sizes so
 * icons stay optically balanced with the type scale. Existing lucide
 * imports keep working; new code should reach for `<Icon icon={X} />`.
 */

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const ICON_SIZE = { xs: 14, sm: 16, md: 20, lg: 24, xl: 28 } as const;
export type IconSize = keyof typeof ICON_SIZE;

type Props = {
  icon: LucideIcon;
  size?: IconSize;
  className?: string;
  strokeWidth?: number;
  "aria-label"?: string;
  "aria-hidden"?: boolean | "true" | "false";
};

export function Icon({
  icon: LucideCmp,
  size = "sm",
  strokeWidth = 1.75,
  className,
  ...aria
}: Props) {
  const px = ICON_SIZE[size];
  return (
    <LucideCmp
      width={px}
      height={px}
      strokeWidth={strokeWidth}
      className={cn("shrink-0", className)}
      aria-hidden={aria["aria-label"] ? undefined : (aria["aria-hidden"] ?? true)}
      aria-label={aria["aria-label"]}
    />
  );
}
