import { Image, Pressable, StyleSheet, View } from "react-native";
import { useAppMode } from "../lib/appMode";

/** Banda superior de la AEDM (la misma que en gestion-mercadillo). */
export function AedmBanner() {
  const appMode = useAppMode();
  if (appMode) return null;

  const openAedm = () => {
    if (typeof window === "undefined") return;
    window.open("https://aedm.org.es/", "_blank", "noopener,noreferrer");
  };

  return (
    <Pressable
      accessibilityLabel="Asociación de estudiantes de diseño de Madrid"
      accessibilityRole="link"
      onPress={openAedm}
      style={styles.band}
    >
      <View style={styles.side}>
        <Image
          accessibilityIgnoresInvertColors
          accessibilityLabel="Asociación de estudiantes de diseño de Madrid"
          resizeMode="cover"
          source={{ uri: "/banda/aso.jpg" }}
          style={styles.aso}
        />
      </View>
      <View style={[styles.side, styles.sideRight]}>
        <Image
          accessibilityIgnoresInvertColors
          accessibilityLabel="Este sitio es parte de la AEDM"
          resizeMode="cover"
          source={{ uri: "/banda/aedm.jpg" }}
          style={styles.aedm}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  band: {
    height: 40,
    backgroundColor: "#000",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  side: {
    flex: 1,
    alignItems: "flex-start",
  },
  sideRight: {
    alignItems: "flex-end",
  },
  aso: {
    height: 40,
    aspectRatio: 1758 / 219,
  },
  aedm: {
    height: 40,
    aspectRatio: 1420 / 219,
  },
});
