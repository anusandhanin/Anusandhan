import { Link } from "@tanstack/react-router";
import { StateCard } from "@/components/admin/ui";
import { Wrench } from "lucide-react";

/**
 * Canonical "planned but not shipped" placeholder for admin routes.
 * Uses the shared StateCard so every unfinished surface looks identical.
 */
export function ComingSoonPanel({
  title,
  description,
  crossLink,
}: {
  title: string;
  description?: string;
  crossLink?: { href: string; label: string };
}) {
  return (
    <StateCard
      tone="info"
      icon={<Wrench className="size-5" />}
      title={title}
      description={description}
      primaryAction={
        crossLink
          ? { label: crossLink.label, to: crossLink.href }
          : { label: "Back to Dashboard", to: "/admin" }
      }
    />
  );
}

// Kept for legacy call sites that previously rendered a raw anchor tag.
export function _ComingSoonLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      to={href}
      className="inline-flex h-8 items-center rounded-md border border-border/60 bg-background px-3 text-xs font-medium hover:bg-muted"
    >
      {label} →
    </Link>
  );
}
