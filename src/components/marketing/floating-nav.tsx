import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Sparkles, Menu, X } from "lucide-react";
import { useAuth } from "@/lib/auth";

const NAV = [
  { to: "/classroom", label: "Classroom", dot: "var(--a-lime)" },
  { to: "/exam-hub", label: "Exam Hub", dot: "var(--a-orange)" },
  { to: "/raman", label: "Raman", dot: "var(--a-blue)" },
  { to: "/pricing", label: "Pricing", dot: "var(--a-coral)" },
  { to: "/about", label: "About", dot: "var(--a-emerald)" },
];

export function FloatingNav() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="sticky top-0 z-50 pointer-events-none">
      <div className="mk-container">
        <nav
          aria-label="Primary"
          className={`pointer-events-auto mt-3 sm:mt-5 flex items-center justify-between gap-3 rounded-full border transition-all duration-300 ${
            scrolled
              ? "bg-white/85 backdrop-blur-xl border-black/5 shadow-[0_20px_50px_-24px_rgba(20,20,40,0.22)]"
              : "bg-white/60 backdrop-blur-md border-black/5 shadow-[0_10px_28px_-20px_rgba(20,20,40,0.18)]"
          }`}
          style={{ paddingInline: "0.6rem", paddingBlock: "0.5rem" }}
        >
          <Link to="/" className="flex items-center gap-2 pl-2 pr-3 shrink-0" aria-label="Anusandhan home">
            <div
              className="size-9 rounded-2xl grid place-items-center text-white shrink-0"
              style={{ background: "linear-gradient(135deg, var(--a-blue), var(--a-indigo))" }}
            >
              <Sparkles className="size-[18px]" aria-hidden />
            </div>
            <span className="font-heading text-[17px] font-extrabold tracking-tight text-[color:var(--warm-ink)]">
              Anusandhan
            </span>
          </Link>

          <div className="hidden lg:flex items-center gap-1 text-[14px]">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="group relative px-3.5 h-10 inline-flex items-center gap-2 rounded-full font-medium text-[color:var(--warm-ink)]/80 hover:text-[color:var(--warm-ink)] hover:bg-black/[0.04] transition"
                activeProps={{ className: "!text-[color:var(--warm-ink)] bg-black/[0.04]", "aria-current": "page" }}
              >
                <span
                  className="size-1.5 rounded-full opacity-70 group-hover:opacity-100 transition"
                  style={{ backgroundColor: n.dot }}
                  aria-hidden
                />
                {n.label}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-2 pr-1 shrink-0">
            {user ? (
              <button onClick={() => navigate({ to: "/dashboard" })} className="hidden sm:inline-flex items-center h-10 px-4 rounded-full bg-[color:var(--warm-ink)] text-white text-[14px] font-semibold hover:-translate-y-0.5 transition">
                Dashboard
              </button>
            ) : (
              <>
                <Link to="/auth" className="hidden sm:inline-flex items-center h-10 px-3.5 rounded-full text-[14px] font-medium text-[color:var(--warm-ink)]/75 hover:text-[color:var(--warm-ink)] hover:bg-black/[0.04] transition">
                  Sign in
                </Link>
                <Link
                  to="/auth"
                  className="inline-flex items-center h-10 px-4 sm:px-5 rounded-full bg-[color:var(--warm-ink)] text-white text-[14px] font-semibold hover:-translate-y-0.5 transition shadow-[0_10px_20px_-12px_rgba(20,20,40,0.45)]"
                >
                  Start free
                </Link>
              </>
            )}
            <button
              className="lg:hidden size-10 grid place-items-center rounded-full hover:bg-black/[0.05] transition"
              onClick={() => setOpen((o) => !o)}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
            >
              {open ? <X className="size-[18px]" /> : <Menu className="size-[18px]" />}
            </button>
          </div>
        </nav>

        {open && (
          <div className="lg:hidden pointer-events-auto mt-2 rounded-3xl bg-white/95 backdrop-blur-xl border border-black/5 shadow-[0_20px_50px_-24px_rgba(20,20,40,0.22)] p-2 animate-fade-up">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 px-4 py-3 rounded-2xl text-[15px] font-medium text-[color:var(--warm-ink)] hover:bg-black/[0.04] transition"
              >
                <span className="size-2 rounded-full" style={{ backgroundColor: n.dot }} aria-hidden />
                {n.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
