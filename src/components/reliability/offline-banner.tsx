/**
 * OfflineBanner — sticky top strip shown when connectivity drops.
 *
 * Also surfaces pending sync count from the shared offline queue.
 * Additive: mount once (in `AppShell`) and it self-hides when online
 * with nothing queued.
 */

import { useSyncExternalStore } from "react";
import { CloudOff, RefreshCw } from "lucide-react";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { getOfflineQueue } from "@/lib/reliability";

function subscribeQueue(cb: () => void) {
  return getOfflineQueue().subscribe(cb);
}
function getQueueSize() {
  return getOfflineQueue().size();
}
function getServerSize() {
  return 0;
}

export function OfflineBanner() {
  const online = useOnlineStatus();
  const pending = useSyncExternalStore(subscribeQueue, getQueueSize, getServerSize);

  if (online && pending === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 w-full bg-amber-500/10 border-b border-amber-500/30 text-amber-900 dark:text-amber-100 text-xs"
    >
      <div className="max-w-7xl mx-auto px-4 py-1.5 flex items-center gap-2">
        {online ? (
          <RefreshCw className="size-3.5 animate-spin" aria-hidden />
        ) : (
          <CloudOff className="size-3.5" aria-hidden />
        )}
        <span className="font-medium">
          {online
            ? `Syncing ${pending} pending change${pending === 1 ? "" : "s"}…`
            : "You're offline — your work is being saved locally."}
        </span>
      </div>
    </div>
  );
}
