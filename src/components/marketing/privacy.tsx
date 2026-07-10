import { Lock, ShieldCheck, Trash2, History, Cloud } from "lucide-react";
import { Reveal } from "@/lib/motion";

const POINTS = [
  { icon: Lock,        title: "Private uploads",       body: "Your PDFs and notes stay in your account. Never shared, never used to train models." },
  { icon: ShieldCheck, title: "Secure authentication", body: "Modern auth with encrypted sessions and passwordless sign-in options." },
  { icon: Trash2,      title: "Delete data anytime",   body: "One tap removes an upload, a chapter, or your entire account." },
  { icon: History,     title: "Personal learning history", body: "Only you see what you've studied. Raman uses it to help — not to profile you." },
  { icon: Cloud,       title: "Safe cloud storage",    body: "Encrypted at rest, backed up daily, hosted in reliable data centres." },
];

export function MarketingPrivacy() {
  return (
    <section className="mk-section" style={{ background: "color-mix(in oklab, var(--a-lime) 10%, var(--warm-bg))" }}>
      <div className="mk-container">
        <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr] items-start">
          <Reveal>
            <div>
              <span className="mk-eyebrow"><span className="size-2 rounded-full" style={{ background: "var(--a-lime)" }} />Privacy & security</span>
              <h2 className="mt-5 font-heading font-extrabold tracking-[-0.03em] text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.02] text-[color:var(--warm-ink)]">
                Your study material <span className="italic text-[color:var(--a-indigo)]">stays yours.</span>
              </h2>
              <p className="mt-5 text-[color:var(--warm-ink)]/70 text-[17px] max-w-md">
                No selling data. No training on your notes. No dark patterns. Just a study space you can trust.
              </p>
            </div>
          </Reveal>

          <ul className="grid gap-4 sm:gap-5">
            {POINTS.map((p, i) => (
              <Reveal
                key={p.title}
                delay={i * 70}
                as="li"
                className="flex items-start gap-4 rounded-2xl bg-white/70 backdrop-blur border border-black/5 p-5"
              >
                <span className="shrink-0 size-10 rounded-xl grid place-items-center bg-[color:var(--warm-ink)]/[0.06]" aria-hidden="true">
                  <p.icon className="size-5 text-[color:var(--warm-ink)]" strokeWidth={2.2} />
                </span>
                <div>
                  <div className="font-heading text-[16px] font-extrabold text-[color:var(--warm-ink)]">{p.title}</div>
                  <p className="mt-1 text-[14px] leading-relaxed text-[color:var(--warm-ink)]/70">{p.body}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
