import { useEffect, useState } from "react";

/**
 * Lightweight confetti burst — CSS only, no dependency.
 * Trigger by mounting <Confetti trigger={someKey} />.
 */
export function Confetti({ trigger, count = 40 }: { trigger: unknown; count?: number }) {
  const [key, setKey] = useState(0);
  useEffect(() => setKey((k) => k + 1), [trigger]);
  if (trigger === false || trigger == null) return null;
  return (
    <div key={key} className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {Array.from({ length: count }).map((_, i) => {
        const left = Math.random() * 100;
        const delay = Math.random() * 0.25;
        const duration = 1.2 + Math.random() * 0.8;
        const rotate = Math.random() * 360;
        const hues = [10, 40, 140, 200, 260, 320];
        const hue = hues[i % hues.length];
        return (
          <span
            key={i}
            className="absolute top-[-10px] block h-2 w-2 rounded-sm"
            style={{
              left: `${left}%`,
              background: `hsl(${hue} 85% 55%)`,
              transform: `rotate(${rotate}deg)`,
              animation: `confetti-fall ${duration}s cubic-bezier(0.2, 0.8, 0.2, 1) ${delay}s forwards`,
            }}
          />
        );
      })}
      <style>{`
        @keyframes confetti-fall {
          0%   { transform: translate3d(0,-10px,0) rotate(0deg); opacity: 1; }
          100% { transform: translate3d(0, 100vh, 0) rotate(720deg); opacity: 0; }
        }
      `}</style>
    </div>
  );
}
