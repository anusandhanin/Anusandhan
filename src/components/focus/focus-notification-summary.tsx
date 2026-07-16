/**
 * FocusNotificationSummary — surfaces the "You have N updates"
 * banner after Focus Mode drains its queue. Consumers pass the
 * `QueuedNotification[]` returned by `useFocusEngine`.
 */
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { QueuedNotification } from "@/lib/focus-mode/focus-notification-queue";
import { cn } from "@/lib/utils";

interface Props {
  items: QueuedNotification[];
  onDismiss: () => void;
  onOpen?: (item: QueuedNotification) => void;
  className?: string;
}

export function FocusNotificationSummary({ items, onDismiss, onOpen, className }: Props) {
  if (items.length === 0) return null;
  return (
    <aside
      role="status"
      className={cn(
        "fixed bottom-4 right-4 z-40 w-full max-w-sm rounded-2xl border bg-card p-4 shadow-lg print:hidden",
        className,
      )}
    >
      <header className="flex items-center gap-2 mb-2">
        <Bell className="h-4 w-4 text-primary" aria-hidden />
        <p className="text-sm font-medium">
          You have {items.length} update{items.length === 1 ? "" : "s"}
        </p>
        <button
          type="button" onClick={onDismiss} aria-label="Dismiss updates"
          className="ml-auto p-1 rounded-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </header>
      <ul className="space-y-1 max-h-56 overflow-y-auto">
        {items.slice(0, 6).map((n) => (
          <li key={n.id}>
            <button
              type="button" onClick={() => onOpen?.(n)}
              className="w-full text-left rounded-md px-2 py-1 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="block text-sm font-medium truncate">{n.title}</span>
              {n.body && <span className="block text-xs text-muted-foreground truncate">{n.body}</span>}
            </button>
          </li>
        ))}
        {items.length > 6 && (
          <li className="text-xs text-muted-foreground pl-2">+{items.length - 6} more</li>
        )}
      </ul>
      <div className="flex justify-end mt-2">
        <Button size="sm" variant="ghost" onClick={onDismiss}>Got it</Button>
      </div>
    </aside>
  );
}
