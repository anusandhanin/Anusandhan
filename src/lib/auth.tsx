import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthState = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  signOut: () => Promise<void>;
};

const AuthCtx = createContext<AuthState>({
  session: null,
  user: null,
  loading: true,
  isAdmin: false,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let disposed = false;

    console.info("[P0][AuthProvider] mount", {
      href: window.location.href,
    });

    async function clearInvalidLocalSession(reason: string) {
      console.warn("[P0][AuthProvider] clearing invalid local session", {
        reason,
        href: window.location.href,
      });
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch (error) {
        console.warn("[P0][AuthProvider] local signOut failed", {
          message: error instanceof Error ? error.message : String(error),
          href: window.location.href,
        });
      }
    }

    async function applySession(event: string, s: Session | null) {
      console.info("[P0][AuthProvider] onAuthStateChange", {
        event,
        href: window.location.href,
        hasSession: !!s,
        userId: s?.user?.id ?? null,
      });

      if (!s?.user) {
        if (!disposed) {
          setSession(null);
          setIsAdmin(false);
          setLoading(false);
        }
        return;
      }

      console.info("[P0][AuthProvider] getUser:validate:start", {
        event,
        href: window.location.href,
      });

      const { data, error } = await supabase.auth.getUser();

      if (error || !data.user) {
        console.error("[P0][AuthProvider] getUser:validate:error", {
          event,
          message: error?.message ?? "No validated user returned",
          stack: error?.stack,
          href: window.location.href,
        });
        if (!disposed) {
          setSession(null);
          setIsAdmin(false);
          setLoading(false);
        }
        await clearInvalidLocalSession(error?.message ?? "No validated user returned");
        return;
      }

      console.info("[P0][AuthProvider] getUser:validate:success", {
        event,
        href: window.location.href,
        userId: data.user.id,
      });

      if (disposed) return;
      setSession(s);
      setLoading(false);
      if (s?.user) {
        // defer to avoid deadlocks
        setTimeout(() => {
          supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", s.user.id)
            .eq("role", "admin")
            .maybeSingle()
            .then(({ data }) => setIsAdmin(!!data));
        }, 0);
      } else {
        setIsAdmin(false);
      }
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      void applySession(event, s);
    });

    console.info("[P0][AuthProvider] getSession:start", {
      href: window.location.href,
    });

    supabase.auth.getSession()
      .then(({ data }) => {
        console.info("[P0][AuthProvider] getSession:success", {
          href: window.location.href,
          hasSession: !!data.session,
          userId: data.session?.user?.id ?? null,
        });
        return applySession("GET_SESSION_VALIDATION", data.session);
      })
      .catch((error) => {
        console.error("[P0][AuthProvider] getSession:error", {
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          href: window.location.href,
        });
        setSession(null);
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });

    return () => {
      disposed = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  // Memoize the context value so consumers don't re-render when this
  // provider re-renders for unrelated reasons.
  const value = useMemo(
    () => ({ session, user: session?.user ?? null, loading, isAdmin, signOut }),
    [session, loading, isAdmin, signOut],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
