/**
 * Mind Maps V4 — Offline banner + queue indicator.
 *
 * Shows a warm-toned banner when offline, plus a small pill counting
 * queued edits. Uses the browser online/offline events; the route can
 * also pass an explicit `pendingCount`.
 */

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CloudOff, RefreshCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isOnline, onOnline } from "@/lib/mind-maps/v4/offline-queue";
import { prefersReducedMotion } from "@/lib/mind-maps/v4/a11y";

interface OfflineBannerProps {
  pendingCount: number;
  onRetry?: () => void;
}

export function OfflineBanner({ pendingCount, onRetry }: OfflineBannerProps) {
  const [online, setOnline] = useState<boolean>(true);
  const reduce = prefersReducedMotion();

  useEffect(() => {
    setOnline(isOnline());
    const off1 = onOnline(() => setOnline(true));
    const handleOffline = () => setOnline(false);
    window.addEventListener("offline", handleOffline);
    return () => {
      off1();
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const showBanner = !online || pendingCount > 0;

  return (
    <AnimatePresence>
      {showBanner && (
        <motion.div
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
          transition={{ duration: reduce ? 0 : 0.2 }}
          role="status"
          aria-live="polite"
          className="pointer-events-auto flex items-center gap-3 rounded-lg border border-amber-200/70 bg-amber-50 px-3 py-2 text-sm text-amber-900 shadow-sm"
        >
          {online ? (
            <CloudOff className="size-4 shrink-0" />
          ) : (
            <WifiOff className="size-4 shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <div className="font-medium">
              {online ? "Syncing your changes" : "You're offline"}
            </div>
            <div className="truncate text-xs text-amber-900/80">
              {pendingCount > 0
                ? `${pendingCount} change${pendingCount === 1 ? "" : "s"} queued locally`
                : "Your edits will sync automatically when you're back online"}
            </div>
          </div>
          {online && pendingCount > 0 && onRetry && (
            <Button size="sm" variant="ghost" onClick={onRetry} className="h-7 gap-1 text-amber-900">
              <RefreshCw className="size-3.5" /> Retry
            </Button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
