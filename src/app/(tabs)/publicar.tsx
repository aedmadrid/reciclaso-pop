import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { DesktopHeading, DesktopPage } from "../../components/DesktopPage";
import { PageTitle } from "../../components/PageTitle";
import { PublishForm } from "../../components/PublishForm";
import { Screen } from "../../components/Screen";
import { useDesktop } from "../../lib/responsive";

/** Ruta directa /publicar; la entrada normal abre PublishDialog (sheet/popover). */
export default function PublicarScreen() {
  const router = useRouter();
  const desktopView = useDesktop();

  const onPublished = (itemId: string) => {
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
  };

  if (desktopView) {
    return (
      <DesktopPage>
        <View style={styles.narrow}>
          <DesktopHeading
            subtitle="Cuenta qué reciclaje publicas. Las fotos se reducen antes de subirlas."
            title="Publicar reciclaje"
          />
          <PublishForm onPublished={onPublished} />
        </View>
      </DesktopPage>
    );
  }

  return (
    <Screen>
      <PageTitle
        subtitle="Cuenta qué reciclaje publicas. Las fotos se reducen antes de subirlas."
        title="Publicar"
      />
      <PublishForm onPublished={onPublished} />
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
});
