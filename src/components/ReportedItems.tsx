import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { Button } from "./Button";
import { DesktopItemCard } from "./DesktopItemCard";
import { EmptyState } from "./EmptyState";
import { Spinner } from "./Spinner";
import { getReportedItems, messageForError } from "../lib/api";
import { useDesktop } from "../lib/responsive";
import type { Item } from "../lib/types";
import { desktop } from "../theme/desktop";

/** Categoría de admin: materiales con más reportes y su nº de reportes. */
export function ReportedItems() {
  const router = useRouter();
  const desktopView = useDesktop();
  const { width } = useWindowDimensions();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getReportedItems();
      setItems(result.items);
    } catch (loadError) {
      setError(messageForError(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Spinner label="Cargando reportados…" padded />;

  if (error) {
    return (
      <EmptyState
        action={<Button label="Reintentar" onPress={() => void load()} />}
        description={error}
        title="No se pudieron cargar los reportados"
      />
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        description="Cuando alguien reporte un reciclaje aparecerá aquí."
        title="No hay reciclajes reportados"
      />
    );
  }

  const gap = 16;
  const available = desktopView
    ? Math.max(320, Math.min(width, desktop.maxWidth) - desktop.pagePadding * 2)
    : Math.max(280, Math.min(width, 720) - 32);
  const columns = desktopView
    ? available >= 1100
      ? 5
      : available >= 850
        ? 4
        : 3
    : 2;
  const cardWidth = Math.floor((available - gap * (columns - 1)) / columns);

  return (
    <View style={[styles.grid, { gap }]}>
      {items.map((item) => (
        <DesktopItemCard
          item={item}
          key={item.id}
          onPress={() =>
            router.push({
              pathname: "/item/[id]",
              params: { id: item.id },
            })
          }
          reportCount={item.reports_count ?? 0}
          style={{ width: cardWidth }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
});
