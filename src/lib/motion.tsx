import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";

/** IntersectionObserver-based reveal hook. Returns [ref, visible]. */
export function useReveal<T extends HTMLElement = HTMLDivElement>(
  options: IntersectionObserverInit = { threshold: 0.15, rootMargin: "0px 0px -60px 0px" },
) {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          setVisible(true);
          io.disconnect();
          break;
        }
      }
    }, options);
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return [ref, visible] as const;
}

type RevealProps = {
  children: ReactNode;
  delay?: number;          // ms
  y?: number;              // px offset
  as?: keyof JSX.IntrinsicElements;
  className?: string;
  style?: CSSProperties;
};

/**
 * Reveal: fades + rises children into view on first intersection.
 * Consistent motion language across the site.
 */
export function Reveal({ children, delay = 0, y = 16, as = "div", className = "", style }: RevealProps) {
  const [ref, visible] = useReveal<HTMLElement>();
  const Tag = as as unknown as React.ElementType;
  return (
    <Tag
      ref={ref as React.Ref<HTMLElement>}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : `translateY(${y}px)`,
        transition: `opacity 480ms cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms, transform 520ms cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms`,
        willChange: "opacity, transform",
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}
