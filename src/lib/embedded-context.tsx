// Embedded rendering context — when a reused route component is mounted
// inside another workspace (e.g. the Exam Hub), it should suppress its
// own AppShell/header/nav so the parent workspace owns the chrome.
//
// One component, two presentation modes: standalone routes remain
// unchanged; embedded consumers wrap children in <EmbeddedProvider>.

import { createContext, useContext, type ReactNode } from "react";

const EmbeddedContext = createContext<boolean>(false);

export function EmbeddedProvider({ children }: { children: ReactNode }) {
  return <EmbeddedContext.Provider value={true}>{children}</EmbeddedContext.Provider>;
}

export function useIsEmbedded(): boolean {
  return useContext(EmbeddedContext);
}
