import { useCallback, useEffect, useState } from "react";

type PanelKey = "desktop:left:collapsed" | "desktop:right:collapsed";

function read(key: PanelKey, fallback: boolean): boolean {
  if (typeof window === "undefined") return fallback;
  try {
    const v = window.localStorage.getItem(key);
    if (v == null) return fallback;
    return v === "1";
  } catch {
    return fallback;
  }
}

function write(key: PanelKey, value: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value ? "1" : "0");
  } catch {
    // ignore
  }
}

function usePersistedBool(key: PanelKey, fallback: boolean) {
  const [value, setValue] = useState<boolean>(fallback);
  useEffect(() => {
    setValue(read(key, fallback));
  }, [key, fallback]);
  const update = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setValue((prev) => {
        const resolved = typeof next === "function" ? (next as (p: boolean) => boolean)(prev) : next;
        write(key, resolved);
        return resolved;
      });
    },
    [key],
  );
  return [value, update] as const;
}

export function useDesktopPanels() {
  const [leftCollapsed, setLeftCollapsed] = usePersistedBool("desktop:left:collapsed", false);
  const [rightCollapsed, setRightCollapsed] = usePersistedBool("desktop:right:collapsed", false);
  return {
    leftCollapsed,
    setLeftCollapsed,
    toggleLeft: () => setLeftCollapsed((v) => !v),
    rightCollapsed,
    setRightCollapsed,
    toggleRight: () => setRightCollapsed((v) => !v),
  };
}
