import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { DesktopHeading, DesktopPage } from "../../components/DesktopPage";
import { PageTitle } from "../../components/PageTitle";
import { PublishForm } from "../../components/PublishForm";
import { Screen } from "../../components/Screen";
import { getItem } from "../../lib/api";
import { useDesktop } from "../../lib/responsive";
import type { Item } from "../../lib/types";

/**
 * Ruta directa /publicar; la entrada normal abre PublishDialog (sheet/popover).
 * Con ?edit=<id> edita un anuncio propio en vez de crear uno nuevo.
 */
export default function PublicarScreen() {
  const router = useRouter();
  const desktopView = useDesktop();
  const params = useLocalSearchParams<{ edit?: string | string[] }>();
  const editId = Array.isArray(params.edit) ? params.edit[0] : params.edit;

  const [editItem, setEditItem] = useState<Item | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    setLoadError(null);
    getItem(editId)
      .then((item) => {
        if (!cancelled) setEditItem(item);
      })
      .catch(() => {
        if (!cancelled) setLoadError("No se pudo cargar el anuncio.");
      });
    return () => {
      cancelled = true;
    };
  }, [editId]);

  const onPublished = useCallback((itemId: string) => {
    if (typeof window !== "undefined") {
      const bridge = (
        window as unknown as {
          ReactNativeWebView?: { postMessage?: (data: string) => void };
        }
      ).ReactNativeWebView;
      if (bridge?.postMessage) {
        bridge.postMessage(
          JSON.stringify({ type: "reciclaso-published", id: itemId }),
        );
        return;
      }
    }
    router.push({ pathname: "/item/[id]", params: { id: itemId } });
  }, [router]);

  const heading = editId
    ? {
        subtitle: "Cambia el título, la descripción o las fotos.",
        title: "Editar reciclaje",
      }
    : {
        subtitle: "Cuenta qué reciclaje publicas.",
        title: "Publicar reciclaje",
      };

  const body =
    editId && loadError ? (
      <Text style={styles.error}>{loadError}</Text>
    ) : editId && !editItem ? null : (
      <PublishForm editItem={editId ? editItem : null} onPublished={onPublished} />
    );

  if (desktopView) {
    return (
      <DesktopPage>
        <View style={styles.narrow}>
          <DesktopHeading subtitle={heading.subtitle} title={heading.title} />
          {body}
        </View>
      </DesktopPage>
    );
  }

  return (
    <Screen>
      <PageTitle subtitle={heading.subtitle} title={heading.title} />
      {body}
    </Screen>
  );
}

const styles = StyleSheet.create({
  narrow: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    gap: 20,
  },
  error: {
    padding: 20,
    textAlign: "center",
  },
});
