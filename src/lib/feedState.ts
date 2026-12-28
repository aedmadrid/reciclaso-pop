import { useSyncExternalStore } from "react";
import type { Item } from "./types";

export type StatusFilter = "todos" | "disponible" | "regalado" | "favoritos" | "karma" | "reportados";
export type SortOrder = "recientes" | "antiguos";

export interface FeedUiState {
  query: string;
  status: StatusFilter;
  sort: SortOrder;
}

const INITIAL: FeedUiState = {
  query: "",
  status: "disponible",
  sort: "recientes",
};

let state: FeedUiState = INITIAL;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): FeedUiState {
  return state;
}

function getServerSnapshot(): FeedUiState {
  return INITIAL;
}

export function useFeedUi(): FeedUiState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export const feedUi = {
  setQuery(query: string) {
    if (state.query === query) return;
    state = { ...state, query };
    emit();
  },
  setStatus(status: StatusFilter) {
    if (state.status === status) return;
    state = { ...state, status };
    emit();
  },
  setSort(sort: SortOrder) {
    if (state.sort === sort) return;
    state = { ...state, sort };
    emit();
  },
  reset() {
    state = INITIAL;
    emit();
  },
};

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Filtra y ordena en cliente el feed ya cargado (búsqueda tipo Wallapop). */
export function applyFeedFilters(
  items: Item[],
  ui: FeedUiState,
  favoriteIds: string[] = [],
): Item[] {
  const needle = normalize(ui.query);
  const favorites = new Set(favoriteIds);
  if (ui.status === "karma" || ui.status === "reportados") return [];
  const filtered = items.filter((item) => {
    if (ui.status === "favoritos") {
      if (!favorites.has(item.id)) return false;
    } else if (ui.status !== "todos" && item.status !== ui.status) {
      return false;
    }
    if (!needle) return true;
    const haystack = normalize(
      [
        item.title,
        item.description,
        item.author?.username ?? "",
        item.author?.display_name ?? "",
      ].join(" "),
    );
    return haystack.includes(needle);
  });

  return [...filtered].sort((a, b) => {
    const ta = Date.parse(a.created_at) || 0;
    const tb = Date.parse(b.created_at) || 0;
    return ui.sort === "recientes" ? tb - ta : ta - tb;
  });
}
