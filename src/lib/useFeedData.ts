import { useCallback, useEffect, useRef, useState } from "react";
import { getFeed, messageForError } from "./api";
import type { Item } from "./types";
import { useSession } from "../store/session";

const PAGE_LIMIT = 20;

/** Estado y carga del feed compartidos por el móvil y el escritorio. */
export function useFeedData() {
  const { me } = useSession();

  const [items, setItems] = useState<Item[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generation = useRef(0);

  const load = useCallback(async (mode: "initial" | "refresh") => {
    const id = ++generation.current;
    if (mode === "initial") setInitialLoading(true);
    else setRefreshing(true);
    setError(null);

    try {
      const page = await getFeed(null, PAGE_LIMIT);
      if (id !== generation.current) return;
      setItems(page.items);
      setNextCursor(page.nextCursor);
    } catch (loadError) {
      if (id === generation.current) setError(messageForError(loadError));
    } finally {
      if (id === generation.current) {
        setInitialLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  // La respuesta del feed cambia con la sesión (aparece o no el autor).
  useEffect(() => {
    void load("initial");
  }, [load, me?.sub]);

  const loadMore = useCallback(async () => {
    if (initialLoading || refreshing || loadingMore || !nextCursor) return;

    const id = generation.current;
    setLoadingMore(true);
    try {
      const page = await getFeed(nextCursor, PAGE_LIMIT);
      if (id !== generation.current) return;
      setItems((previous) => {
        const seen = new Set(previous.map((item) => item.id));
        return [
          ...previous,
          ...page.items.filter((item) => !seen.has(item.id)),
        ];
      });
      setNextCursor(page.nextCursor);
    } catch (loadError) {
      if (id === generation.current) setError(messageForError(loadError));
    } finally {
      if (id === generation.current) setLoadingMore(false);
    }
  }, [initialLoading, loadingMore, nextCursor, refreshing]);

  const refresh = useCallback(() => {
    void load("refresh");
  }, [load]);

  return {
    me,
    items,
    initialLoading,
    refreshing,
    loadingMore,
    error,
    load,
    loadMore,
    refresh,
  };
}
