import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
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
    console.info("[P0][AuthProvider] mount", {
      href: window.location.href,
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      console.info("[P0][AuthProvider] onAuthStateChange", {
        event,
        href: window.location.href,
        hasSession: !!s,
        userId: s?.user?.id ?? null,
      });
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
        setSession(data.session);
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
        setLoading(false);
      });

    return () => sub.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthCtx.Provider value={{ session, user: session?.user ?? null, loading, isAdmin, signOut }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
