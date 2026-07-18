import { Sparkles } from "lucide-react";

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
    <div className="mx-auto max-w-xl rounded-md border border-dashed border-border/60 bg-background p-10 text-center">
      <div className="mx-auto grid size-10 place-items-center rounded-md bg-muted text-muted-foreground">
        <Sparkles className="size-4" />
      </div>
      <h2 className="mt-4 text-lg font-semibold tracking-tight">{title}</h2>
      {description && (
        <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
      )}
      {crossLink && (
        <a
          href={crossLink.href}
          className="mt-4 inline-flex h-8 items-center rounded-md border border-border/60 bg-background px-3 text-xs font-medium hover:bg-muted"
        >
          {crossLink.label} →
        </a>
      )}
    </div>
  );
}
