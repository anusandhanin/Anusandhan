import { Link, useNavigate } from "@tanstack/react-router";
import { Moon, Sun, Sparkles, LogOut, Menu, X, Crown } from "lucide-react";
import { useState } from "react";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/auth";

// Anusandhan V3 — public marketing navigation.
// IA: Home · Classroom · Exam Hub · Raman Mentor · Pricing · About
type NavItem = { to: string; label: string; premium?: boolean };
const NAV: NavItem[] = [
  { to: "/", label: "Home" },
  { to: "/classroom", label: "Classroom" },
  { to: "/exam-hub", label: "Exam Hub" },
  { to: "/raman", label: "Raman" },
  { to: "/pricing", label: "Pricing" },
  { to: "/about", label: "About" },
];

export function SiteHeader() {
  const { theme, toggle } = useTheme();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  return (
    <nav aria-label="Primary" className="sticky top-0 z-50 bg-background/75 backdrop-blur-xl border-b border-border/60">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 px-4 sm:px-6 py-3">
        <Link
          to="/"
          className="flex items-center gap-2.5 min-w-0 shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[oklch(0.48_0.20_268)]"
          aria-label="Anusandhan home"
        >
          <div className="size-9 rounded-2xl bg-gradient-to-br from-[oklch(0.65_0.14_240)] via-[oklch(0.48_0.20_268)] to-[oklch(0.55_0.22_300)] grid place-items-center text-white shadow-brand">
            <Sparkles className="size-5" aria-hidden />
          </div>
          <span className="font-heading text-xl font-bold tracking-tight text-foreground">Anusandhan</span>
        </Link>

        <div className="hidden lg:flex items-center gap-1 text-sm" role="menubar">
          {NAV.slice(1).map((n) => (
            <Link
              key={n.to}
              to={n.to}
              role="menuitem"
              className="relative px-3 py-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.48_0.20_268)]"
              activeProps={{ className: "text-foreground bg-muted", "aria-current": "page" }}
            >
              <span className="inline-flex items-center gap-1.5">
                {n.label}
                {n.premium && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-[oklch(0.75_0.16_75)] to-[oklch(0.68_0.20_45)] px-1.5 py-0.5 text-[9px] font-bold text-white uppercase tracking-wider">
                    <Crown className="size-2.5" aria-hidden /> Premium
                  </span>
                )}
              </span>
            </Link>
          ))}
        </div>


        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={toggle}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="size-10 grid place-items-center rounded-full hover:bg-muted transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.48_0.20_268)]"
          >
            {theme === "dark" ? <Sun className="size-[18px]" aria-hidden /> : <Moon className="size-[18px]" aria-hidden />}

          </button>
          {user ? (
            <>
              <Link
                to="/dashboard"
                className="hidden md:inline-flex px-4 h-10 items-center text-sm font-semibold bg-[oklch(0.48_0.20_268)] text-white rounded-full shadow-brand hover:brightness-110 hover:-translate-y-0.5 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.48_0.20_268)]"
              >
                Open Dashboard
              </Link>
              <button
                onClick={async () => { await signOut(); navigate({ to: "/" }); }}
                className="hidden md:grid size-10 place-items-center rounded-full hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.48_0.20_268)]"
                aria-label="Sign out"
              >
                <LogOut className="size-[18px]" aria-hidden />
              </button>
            </>
          ) : (
            <>
              <Link to="/auth" className="hidden sm:inline-flex items-center h-10 px-4 text-sm font-semibold text-muted-foreground hover:text-foreground rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.48_0.20_268)]">Sign in</Link>
              <Link
                to="/auth"
                className="inline-flex items-center h-10 px-4 sm:px-5 text-sm font-semibold text-white rounded-full bg-[oklch(0.48_0.20_268)] shadow-brand hover:brightness-110 hover:-translate-y-0.5 transition whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.48_0.20_268)]"
              >
                Start free
              </Link>
            </>
          )}
          <button
            className="lg:hidden size-10 grid place-items-center rounded-full hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.48_0.20_268)]"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="size-[18px]" aria-hidden /> : <Menu className="size-[18px]" aria-hidden />}
          </button>

        </div>
      </div>
      {open && (
        <div className="lg:hidden border-t border-border px-4 py-3 flex flex-col gap-1 bg-background">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              onClick={() => setOpen(false)}
              className="px-3 py-3 rounded-xl text-sm font-medium text-foreground hover:bg-muted transition inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.48_0.20_268)]"
              activeProps={{ "aria-current": "page" }}
            >
              {n.label}
              {n.premium && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-[oklch(0.75_0.16_75)] to-[oklch(0.68_0.20_45)] px-1.5 py-0.5 text-[9px] font-bold text-white uppercase tracking-wider">
                  <Crown className="size-2.5" /> Premium
                </span>
              )}
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
}
