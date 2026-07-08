import type { ReactNode } from "react";

type Tone = "light" | "tint" | "dark" | "dark-veil";

const toneClass: Record<Tone, string> = {
  light: "band-light",
  tint: "band-tint",
  dark: "band-dark",
  "dark-veil": "band-dark-veil",
};

/**
 * Full-width section band that establishes visual rhythm on the homepage.
 * Alternate `tone` across sections to create a scrolling story.
 */
export function Band({
  tone = "light",
  aurora = false,
  className = "",
  children,
}: {
  tone?: Tone;
  aurora?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`${toneClass[tone]} ${className}`}>
      {aurora && <div className="aurora-blobs" aria-hidden />}
      <div className="relative z-10">{children}</div>
    </section>
  );
}
