import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { GraduationCap, Loader2, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/lib/auth";

function safeRedirectPath(value: string | null | undefined): string {
  if (!value) return "/dashboard";
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin !== window.location.origin) return "/dashboard";
    if (url.pathname === "/auth" || url.pathname === "/auth-callback") return "/dashboard";
    return `${url.pathname}${url.search}${url.hash}` || "/dashboard";
  } catch {
    return value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
  }
}

function getRedirectTarget(): string {
  if (typeof window === "undefined") return "/dashboard";
  const params = new URLSearchParams(window.location.search);
  return safeRedirectPath(params.get("redirect") ?? params.get("next"));
}

function friendlyAuthError(raw: string | undefined): string {
  const m = (raw ?? "").toLowerCase();
  if (!m) return "Something went wrong. Please try again.";
  if (m.includes("invalid login") || m.includes("invalid credentials")) return "Email or password is incorrect.";
  if (m.includes("email not confirmed")) return "Please confirm your email — check your inbox for the link.";
  if (m.includes("already registered") || m.includes("user already")) return "An account with this email already exists. Try signing in instead.";
  if (m.includes("password") && m.includes("6")) return "Password must be at least 6 characters.";
  if (m.includes("rate") && m.includes("limit")) return "Too many attempts. Please wait a moment and try again.";
  if (m.includes("network") || m.includes("failed to fetch")) return "Network hiccup — check your connection and retry.";
  return raw ?? "Something went wrong.";
}


export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in or sign up — Anusandhan" },
      { name: "description", content: "Sign in to Anusandhan to track your progress, take quizzes, and build study streaks." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  useEffect(() => {
    console.info("[P0][AuthPage] mount", {
      href: window.location.href,
      redirectTarget: getRedirectTarget(),
      hasUser: !!user,
      authLoading,
    });
    if (!authLoading && user) navigate({ to: getRedirectTarget() as never });
  }, [authLoading, user, navigate]);

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const redirectTarget = getRedirectTarget();
      console.info("[P0][AuthPage] email auth submit", {
        mode,
        href: window.location.href,
        redirectTarget,
        hasEmail: email.trim().length > 0,
      });
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth-callback?next=${encodeURIComponent(redirectTarget)}`,
            data: { full_name: name },
          },
        });
        if (error) throw error;
        toast.success("Account created! Check your inbox to confirm.");
      } else {
        console.info("[P0][AuthPage] signInWithPassword:start", {
          href: window.location.href,
          redirectTarget,
          hasEmail: email.trim().length > 0,
        });
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          console.error("[P0][AuthPage] signInWithPassword:error", {
            message: error.message,
            name: error.name,
            status: "status" in error ? error.status : undefined,
            stack: error.stack,
            href: window.location.href,
          });
          throw error;
        }
        console.info("[P0][AuthPage] signInWithPassword:success", {
          href: window.location.href,
          redirectTarget,
        });
        console.info("[P0][AuthPage] getUser:post-signin:start", {
          href: window.location.href,
          redirectTarget,
        });
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError || !userData.user) {
          console.error("[P0][AuthPage] getUser:post-signin:error", {
            message: userError?.message ?? "No validated user returned",
            name: userError?.name,
            stack: userError?.stack,
            href: window.location.href,
          });
          throw userError ?? new Error("Sign-in session could not be validated.");
        }
        console.info("[P0][AuthPage] getUser:post-signin:success", {
          href: window.location.href,
          redirectTarget,
          userId: userData.user.id,
        });
        toast.success("Welcome back!");
        navigate({ to: redirectTarget as never });
      }
    } catch (err: any) {
      console.error("[P0][AuthPage] email auth caught", {
        message: err?.message,
        name: err?.name,
        stack: err?.stack,
        href: window.location.href,
      });
      toast.error(friendlyAuthError(err?.message));

    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true);
    const redirectTarget = getRedirectTarget();
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/auth-callback?next=${encodeURIComponent(redirectTarget)}`,
    });
    if (result.error) {
      toast.error(friendlyAuthError(result.error.message));
      setLoading(false);

      return;
    }
    if (result.redirected) return;
    navigate({ to: redirectTarget as never });
  };

  return (
    <div className="min-h-dvh bg-surface flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center gap-2 justify-center mb-8">
          <div className="size-10 bg-brand rounded-xl grid place-items-center text-brand-foreground">
            <GraduationCap className="size-5" />
          </div>
          <span className="font-heading text-2xl font-bold">Anusandhan</span>
        </Link>

        <div className="bg-card border border-border rounded-3xl p-8 shadow-soft">
          <div className="flex gap-1 p-1 bg-muted rounded-full mb-6">
            <button
              onClick={() => setMode("signin")}
              className={`flex-1 py-2 rounded-full text-sm font-semibold transition ${mode === "signin" ? "bg-card shadow-soft" : "text-muted-foreground"}`}
            >Sign in</button>
            <button
              onClick={() => setMode("signup")}
              className={`flex-1 py-2 rounded-full text-sm font-semibold transition ${mode === "signup" ? "bg-card shadow-soft" : "text-muted-foreground"}`}
            >Sign up</button>
          </div>

          <button
            onClick={handleGoogle}
            disabled={loading}
            className="w-full mb-4 flex items-center justify-center gap-3 py-3 border border-border rounded-xl font-semibold hover:bg-muted transition disabled:opacity-50"
          >
            <svg className="size-5" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.1A6.97 6.97 0 0 1 5.47 12c0-.73.13-1.44.36-2.1V7.07H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.83z"/><path fill="#EA4335" d="M12 4.75c1.62 0 3.06.56 4.2 1.65l3.15-3.15C17.45 1.46 14.97.5 12 .5 7.7.5 3.99 2.97 2.18 6.57l3.66 2.84C6.71 6.68 9.14 4.75 12 4.75z"/></svg>
            Continue with Google
          </button>

          <div className="flex items-center gap-3 my-4">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground uppercase tracking-wider">or</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <form onSubmit={handleEmail} className="space-y-3">
            {mode === "signup" && (
              <input
                type="text" required value={name} onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full px-4 py-3 bg-background border border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-ring"
              />
            )}
            <input
              type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
              className="w-full px-4 py-3 bg-background border border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                aria-label="Password"
                className="w-full px-4 py-3 pr-12 bg-background border border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-r-xl"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>

            <button
              type="submit" disabled={loading}
              className="w-full py-3 bg-brand text-brand-foreground font-semibold rounded-xl shadow-brand hover:scale-[1.01] transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              {mode === "signup" ? "Create account" : "Sign in"}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-muted-foreground mt-6">
          By continuing you agree to our <Link to="/terms" className="underline">Terms</Link> and <Link to="/privacy" className="underline">Privacy Policy</Link>.
        </p>
      </div>
    </div>
  );
}
