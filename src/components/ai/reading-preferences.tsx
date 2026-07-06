// Slice C — Reading Preferences panel for AI Notes.
//
// Client-only. Scopes styling changes to `#note-main` so the rest of the
// application (nav, sidebar, dialogs) is untouched. Persisted in
// localStorage; no cookies, no backend change.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Type } from "lucide-react";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";

export type ReadingPrefs = {
  textSize: "sm" | "md" | "lg";
  width: "narrow" | "comfortable" | "wide";
  spacing: "compact" | "comfortable" | "relaxed";
  theme: "light" | "dark" | "sepia";
  font: "ui" | "reading";
};

const DEFAULTS: ReadingPrefs = {
  textSize: "md",
  width: "comfortable",
  spacing: "comfortable",
  theme: "light",
  font: "ui",
};

const STORAGE_KEY = (uid: string | null | undefined) =>
  `ai-notes:reading-prefs:${uid ?? "anon"}`;

function loadPrefs(uid: string | null | undefined): ReadingPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY(uid));
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<ReadingPrefs>) };
  } catch {
    return DEFAULTS;
  }
}

function savePrefs(uid: string | null | undefined, prefs: ReadingPrefs) {
  try { localStorage.setItem(STORAGE_KEY(uid), JSON.stringify(prefs)); }
  catch { /* ignore */ }
}

export function useReadingPrefs(uid: string | null | undefined) {
  const [prefs, setPrefs] = useState<ReadingPrefs>(() => DEFAULTS);

  // Hydrate on mount / when user changes.
  useEffect(() => {
    setPrefs(loadPrefs(uid));
  }, [uid]);

  const update = useCallback((patch: Partial<ReadingPrefs>) => {
    setPrefs((p) => {
      const next = { ...p, ...patch };
      savePrefs(uid, next);
      return next;
    });
  }, [uid]);

  const reset = useCallback(() => {
    setPrefs(DEFAULTS);
    savePrefs(uid, DEFAULTS);
  }, [uid]);

  // Class map applied to the note surface only.
  const surfaceClass = useMemo(() => [
    "reading-surface",
    `reading-size-${prefs.textSize}`,
    `reading-width-${prefs.width}`,
    `reading-spacing-${prefs.spacing}`,
    `reading-theme-${prefs.theme}`,
    `reading-font-${prefs.font}`,
  ].join(" "), [prefs]);

  return { prefs, update, reset, surfaceClass };
}

// ---------------- Panel UI ----------------

const SIZES: { id: ReadingPrefs["textSize"]; label: string }[] = [
  { id: "sm", label: "Small" }, { id: "md", label: "Medium" }, { id: "lg", label: "Large" },
];
const WIDTHS: { id: ReadingPrefs["width"]; label: string }[] = [
  { id: "narrow", label: "Narrow" }, { id: "comfortable", label: "Comfortable" }, { id: "wide", label: "Wide" },
];
const SPACINGS: { id: ReadingPrefs["spacing"]; label: string }[] = [
  { id: "compact", label: "Compact" }, { id: "comfortable", label: "Comfortable" }, { id: "relaxed", label: "Relaxed" },
];
const THEMES: { id: ReadingPrefs["theme"]; label: string }[] = [
  { id: "light", label: "Light" }, { id: "dark", label: "Dark" }, { id: "sepia", label: "Sepia" },
];
const FONTS: { id: ReadingPrefs["font"]; label: string; sample: string }[] = [
  { id: "ui", label: "Default", sample: "Aa" },
  { id: "reading", label: "Reading", sample: "Aa" },
];

export function ReadingPreferencesButton({
  prefs, onChange, onReset,
}: {
  prefs: ReadingPrefs;
  onChange: (patch: Partial<ReadingPrefs>) => void;
  onReset: () => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center justify-center size-9 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Reading preferences"
          title="Reading preferences"
        >
          <Type className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-3 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Reading preferences</h3>
          <button
            onClick={onReset}
            className="text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-2"
          >
            Reset
          </button>
        </div>

        <PrefRow label="Text size">
          <Segmented value={prefs.textSize} options={SIZES} onChange={(v) => onChange({ textSize: v })} />
        </PrefRow>
        <PrefRow label="Width">
          <Segmented value={prefs.width} options={WIDTHS} onChange={(v) => onChange({ width: v })} />
        </PrefRow>
        <PrefRow label="Line spacing">
          <Segmented value={prefs.spacing} options={SPACINGS} onChange={(v) => onChange({ spacing: v })} />
        </PrefRow>
        <PrefRow label="Theme">
          <Segmented value={prefs.theme} options={THEMES} onChange={(v) => onChange({ theme: v })} />
        </PrefRow>
        <PrefRow label="Font">
          <div className="grid grid-cols-2 gap-1" role="radiogroup" aria-label="Font">
            {FONTS.map((f) => (
              <button
                key={f.id}
                role="radio"
                aria-checked={prefs.font === f.id}
                onClick={() => onChange({ font: f.id })}
                className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors ${
                  prefs.font === f.id ? "bg-brand text-brand-foreground border-brand" : "bg-card border-border hover:bg-muted"
                }`}
              >
                <span>{f.label}</span>
                <span className={f.id === "reading" ? "font-serif text-base" : "font-sans text-base"}>{f.sample}</span>
              </button>
            ))}
          </div>
        </PrefRow>

        <p className="text-[11px] text-muted-foreground">
          Preferences apply only to Notes reading and are saved on this device.
        </p>
      </PopoverContent>
    </Popover>
  );
}

function PrefRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div>
      {children}
    </div>
  );
}

function Segmented<T extends string>({
  value, options, onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-muted">
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`px-2 py-1.5 rounded-md text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors ${
            value === o.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
