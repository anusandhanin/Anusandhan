/**
 * SessionProvider — React context wrapping useSessionController so any
 * descendant can read session state without prop drilling.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useSessionController } from "./session-controller";

type Ctrl = ReturnType<typeof useSessionController>;

export interface SessionContextValue extends Ctrl {
  elapsedMs: number;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ controller, children }: { controller: Ctrl; children: ReactNode }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!controller.state || controller.state.completed) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [controller.state]);

  const value = useMemo<SessionContextValue>(
    () => ({ ...controller, elapsedMs: controller.state ? now - controller.state.startedAt : 0 }),
    [controller, now],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const v = useContext(SessionContext);
  if (!v) throw new Error("useSession must be used inside <SessionProvider>");
  return v;
}

/** Non-throwing variant for optional consumers. */
export function useSessionOptional(): SessionContextValue | null {
  return useContext(SessionContext);
}
