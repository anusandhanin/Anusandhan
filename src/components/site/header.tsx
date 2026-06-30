import { Link, useNavigate } from "@tanstack/react-router";
import { Moon, Sun, Sparkles, LogOut, Menu, X, Search } from "lucide-react";
import { useState } from "react";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { UniversalSearch, useUniversalSearch } from "./universal-search";

export function SiteHeader() {
  const { theme, toggle } = useTheme();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const search = useUniversalSearch();

  return (
    <>
    <nav className="sticky top-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 px-3 sm:px-4 py-3">
        <Link to="/" className="flex items-center gap-2 min-w-0 shrink">
          <div className="size-9 shrink-0 rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
            <Sparkles className="size-5" />
          </div>
          <span className="font-heading text-base sm:text-xl font-bold tracking-tight bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent truncate">Anusandhan</span>
        </Link>

        <div className="hidden md:flex gap-6 lg:gap-8 text-sm font-medium text-muted-foreground">
          <Link to="/categories" className="hover:text-foreground transition-colors">Categories</Link>
          <Link to="/leaderboard" className="hover:text-foreground transition-colors">Leaderboard</Link>
          <Link to="/about" className="hover:text-foreground transition-colors">About</Link>
          <Link to="/contact" className="hover:text-foreground transition-colors">Contact</Link>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            onClick={() => search.setOpen(true)}
            aria-label="Search"
            className="hidden sm:flex items-center gap-2 px-3 h-10 rounded-full bg-muted/60 hover:bg-muted text-xs text-muted-foreground transition"
          >
            <Search className="size-4" />
            <span className="hidden sm:inline">Search</span>
            <kbd className="hidden md:inline text-[10px] px-1 py-0.5 bg-background rounded font-mono">⌘K</kbd>
          </button>
          <button
            onClick={() => search.setOpen(true)}
            aria-label="Search"
            className="sm:hidden size-11 grid place-items-center rounded-full hover:bg-muted transition"
          >
            <Search className="size-[18px]" />
          </button>
          <button
            onClick={toggle}
            aria-label="Toggle theme"
            className="size-11 grid place-items-center rounded-full hover:bg-muted transition"
          >
            {theme === "dark" ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
          </button>
          {user ? (
            <>
              <Link
                to="/dashboard"
                className="hidden md:inline-flex px-4 h-10 items-center text-sm font-semibold bg-brand text-brand-foreground rounded-full shadow-brand"
              >
                Dashboard
              </Link>
              <button
                onClick={async () => { await signOut(); navigate({ to: "/" }); }}
                className="hidden md:grid size-11 place-items-center rounded-full hover:bg-muted"
                aria-label="Sign out"
              >
                <LogOut className="size-[18px]" />
              </button>
            </>
          ) : (
            <>
              <Link to="/auth" className="hidden sm:inline-flex items-center h-10 px-4 text-sm font-semibold text-muted-foreground">Login</Link>
              <Link to="/auth" className="inline-flex items-center h-10 px-4 sm:px-5 text-sm font-semibold bg-brand text-brand-foreground rounded-full shadow-brand whitespace-nowrap">
                Get Started
              </Link>
            </>
          )}
          <button className="md:hidden size-11 grid place-items-center rounded-full hover:bg-muted" onClick={() => setOpen((o) => !o)} aria-label="Menu">
            {open ? <X className="size-[18px]" /> : <Menu className="size-[18px]" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="md:hidden border-t border-border px-4 py-3 flex flex-col gap-3 bg-background">
          <Link to="/categories" onClick={() => setOpen(false)}>Categories</Link>
          <Link to="/leaderboard" onClick={() => setOpen(false)}>Leaderboard</Link>
          <Link to="/about" onClick={() => setOpen(false)}>About</Link>
          <Link to="/contact" onClick={() => setOpen(false)}>Contact</Link>
        </div>
      )}
    </nav>
    <UniversalSearch open={search.open} onClose={() => search.setOpen(false)} />
    </>
  );
}
