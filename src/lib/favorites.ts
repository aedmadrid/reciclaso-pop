import { useEffect, useState } from "react";
import { setItemFavorite } from "./api";

const STORAGE_KEY = "rso_favoritos";
const CLIENT_ID_KEY = "rso_client_id";

function getClientId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = window.localStorage.getItem(CLIENT_ID_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      window.localStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

let ids: string[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function readStorage(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === "string");
  } catch {
    return [];
  }
}

function notifyNative() {
  if (typeof window === "undefined") return;
  const rn = (
    window as unknown as {
      ReactNativeWebView?: { postMessage?: (data: string) => void };
    }
  ).ReactNativeWebView;
  if (!rn?.postMessage) return;
  try {
    rn.postMessage(JSON.stringify({ type: "reciclaso-favorites", ids }));
  } catch {
    /* noop */
  }
}

function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  ids = readStorage();
  notifyNative();
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    /* sin almacenamiento (modo privado): se queda solo en memoria */
  }
}

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  ensureLoaded();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getFavorites(): string[] {
  ensureLoaded();
  return ids;
}

/** Marca o desmarca un material como favorito (persistente en localStorage). */
export function toggleFavorite(itemId: string): void {
  ensureLoaded();
  const isAdding = !ids.includes(itemId);
  ids = isAdding
    ? [...ids, itemId]
    : ids.filter((id) => id !== itemId);
  persist();
  notifyNative();
  emit();
  void setItemFavorite(itemId, isAdding, getClientId()).catch(() => undefined);
}

/**
 * Favoritos del navegador. Arranca vacío también en cliente para que la
 * hidratación coincida con el SSR y carga localStorage en un efecto.
 */
export function useFavorites() {
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    const update = () => setFavorites([...getFavorites()]);
    update();
    return subscribe(update);
  }, []);

  return {
    ids: favorites,
    isFavorite: (itemId: string) => favorites.includes(itemId),
    toggle: toggleFavorite,
  };
}
