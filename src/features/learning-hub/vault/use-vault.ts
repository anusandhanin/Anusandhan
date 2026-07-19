import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { searchLearningAssets, type UnifiedAsset } from "@/lib/learning-assets.functions";

export type VaultSectionKey = "recent" | "favorites" | "edited" | "most_used" | "pinned";

export interface VaultData {
  recent: UnifiedAsset[];
  edited: UnifiedAsset[];
  favorites: UnifiedAsset[];
  most_used: UnifiedAsset[];
  pinned: UnifiedAsset[];
  isLoading: boolean;
}

/**
 * Reuses the unified search endpoint to build a client-side "vault".
 * Favorites / pinned are read from localStorage (extensible — a future
 * server-side table can back these without changing the UI).
 */
export function useLearningVault(): VaultData {
  const search = useServerFn(searchLearningAssets);

  const { data, isFetching } = useQuery({
    queryKey: ["learning-vault"],
    queryFn: () => search({ data: { q: "", limit: 40 } }),
    staleTime: 30_000,
  });

  const items = (data?.items ?? []) as UnifiedAsset[];
  const pinnedIds = readPinnedIds();
  const favIds = readFavoriteIds();

  return useMemo(() => {
    const recent = [...items]
      .sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at))
      .slice(0, 8);
    const edited = recent.slice(0, 6);
    const pinned = items.filter((i) => pinnedIds.has(assetKey(i))).slice(0, 6);
    const favorites = items.filter((i) => favIds.has(assetKey(i))).slice(0, 6);
    // "Most used" heuristic: group by asset_type frequency, pick top-N.
    const most_used = [...items]
      .sort((a, b) => rank(b, items) - rank(a, items))
      .slice(0, 6);
    return { recent, edited, favorites, most_used, pinned, isLoading: isFetching };
  }, [items, isFetching, pinnedIds, favIds]);
}

function assetKey(a: UnifiedAsset) {
  return `${a.asset_type}:${a.id}`;
}
function rank(a: UnifiedAsset, all: UnifiedAsset[]) {
  return all.filter((x) => x.asset_type === a.asset_type).length;
}

const PIN_KEY = "learning-hub:pinned";
const FAV_KEY = "learning-hub:favorites";

function readSet(k: string) {
  if (typeof window === "undefined") return new Set<string>();
  try {
    return new Set<string>(JSON.parse(localStorage.getItem(k) ?? "[]"));
  } catch {
    return new Set<string>();
  }
}
export function readPinnedIds() {
  return readSet(PIN_KEY);
}
export function readFavoriteIds() {
  return readSet(FAV_KEY);
}
export function togglePinned(id: string) {
  const s = readPinnedIds();
  s.has(id) ? s.delete(id) : s.add(id);
  localStorage.setItem(PIN_KEY, JSON.stringify([...s]));
}
export function toggleFavorite(id: string) {
  const s = readFavoriteIds();
  s.has(id) ? s.delete(id) : s.add(id);
  localStorage.setItem(FAV_KEY, JSON.stringify([...s]));
}
