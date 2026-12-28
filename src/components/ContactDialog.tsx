import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import qrcode from "qrcode-generator";
import { Button } from "./Button";
import { Sheet } from "./Sheet";
import { chatDeepLink } from "./ContactButton";
import {
  closeContactDialog,
  useContactDialog,
} from "../lib/contactState";
import { useDesktop } from "../lib/responsive";
import { colors, fonts } from "../theme/tokens";
import { desktop } from "../theme/desktop";

const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=es.org.aedm.aso";

function openExternal(url: string): void {
  if (typeof window === "undefined") return;
  window.open(url, "_blank", "noopener,noreferrer");
}

function openDeepLink(url: string): void {
  if (typeof window === "undefined") return;
  window.location.href = url;
}

function qrDataUrl(text: string): string {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return qr.createDataURL(6, 2);
}

/**
 * Contactar fuera de ASO.app: popover en escritorio (Play Store + QR) y
 * bottom sheet en móvil (1. instalar ASO.app, 2. pulsar el botón).
 */
export function ContactDialog() {
  const target = useContactDialog();
  const desktopView = useDesktop();
  const { width, height } = useWindowDimensions();

  if (!target) return null;

  const username = target.username;
  const handle = `@${username}`;
  const deepLink = chatDeepLink(username, target.message);

  if (desktopView) {
    const panelWidth = 400;
    const panelHeight = 470;
    const anchor = target.anchor;
    const left = anchor
      ? Math.min(
          Math.max(16, anchor.x - panelWidth / 2),
          Math.max(16, width - panelWidth - 16),
        )
      : Math.max(16, (width - panelWidth) / 2);
    const top = anchor
      ? Math.min(
          Math.max(16, anchor.y + 14),
          Math.max(16, height - panelHeight - 16),
        )
      : Math.max(16, (height - panelHeight) / 2);
    const qr = qrDataUrl(deepLink);

    return (
      <Modal
        animationType="fade"
        onRequestClose={closeContactDialog}
        presentationStyle="overFullScreen"
        transparent
        visible
      >
        <View style={styles.root}>
          <Pressable
            accessibilityLabel="Cerrar contactar"
            accessibilityRole="button"
            onPress={closeContactDialog}
            style={styles.backdrop}
          />
          <View
            accessibilityViewIsModal
            style={[styles.popover, { left, top, width: panelWidth }]}
          >
            <View style={styles.header}>
              <Text style={styles.title}>Contactar con {handle}</Text>
              <Pressable
                accessibilityLabel="Cerrar"
                accessibilityRole="button"
                onPress={closeContactDialog}
                style={styles.closeButton}
              >
                <MaterialIcons color={colors.negro} name="close" size={22} />
              </Pressable>
            </View>

            <Text style={styles.subtitle}>
              El chat está en ASO.app. Ábrelo en tu móvil en dos pasos:
            </Text>

            <View style={styles.step}>
              <Text style={styles.stepTitle}>
                1. Descarga ASO.app en Play Store
              </Text>
              <Pressable
                accessibilityRole="link"
                onPress={() => openExternal(PLAY_STORE_URL)}
                style={({ pressed }) => [
                  styles.storeButton,
                  pressed && styles.pressed,
                ]}
              >
                <MaterialIcons
                  color={colors.negro}
                  name="shop"
                  size={18}
                />
                <Text style={styles.storeButtonText}>
                  Abrir Play Store
                </Text>
              </Pressable>
            </View>

            <View style={styles.step}>
              <Text style={styles.stepTitle}>
                2. Escanea este QR con ASO.app y se abrirá el chat
              </Text>
              <View style={styles.qrWrap}>
                <Image
                  accessibilityIgnoresInvertColors
                  accessibilityLabel={`QR para abrir el chat con ${handle} en ASO.app`}
                  source={{ uri: qr }}
                  style={styles.qr}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Sheet onClose={closeContactDialog} title={`Contactar con ${handle}`} visible>
      <ScrollView
        contentContainerStyle={styles.sheetContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>
          El chat está en ASO.app. Sigue estos pasos:
        </Text>

        <View style={styles.step}>
          <Text style={styles.stepTitle}>1. Instala ASO.app</Text>
          <Button
            icon={
              <MaterialIcons color={colors.negro} name="shop" size={18} />
            }
            label="Descargar en Play Store"
            onPress={() => openExternal(PLAY_STORE_URL)}
            variant="secondary"
          />
        </View>

        <View style={styles.step}>
          <Text style={styles.stepTitle}>2. Dale al botón</Text>
          <Button
            icon={
              <MaterialIcons
                color={colors.negro}
                name="chat-bubble-outline"
                size={20}
              />
            }
            label="Abrir chat en ASO.app"
            onPress={() => openDeepLink(deepLink)}
          />
          <Text style={styles.hint}>
            Se abrirá ASO.app con el chat de {handle}.
          </Text>
        </View>

        <Button
          label="Cancelar"
          onPress={closeContactDialog}
          variant="ghost"
        />
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(4, 4, 6, 0.35)",
  },
  popover: {
    position: "absolute",
    backgroundColor: colors.blanco,
    borderWidth: 1,
    borderColor: desktop.border,
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  title: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 18,
    color: colors.negro,
    flexShrink: 1,
  },
  closeButton: {
    padding: 6,
    borderRadius: 999,
  },
  subtitle: {
    fontFamily: fonts.main,
    fontSize: 14,
    lineHeight: 20,
    color: colors.gris5,
  },
  step: {
    gap: 8,
  },
  stepTitle: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 14,
    lineHeight: 20,
    color: colors.negro,
  },
  storeButton: {
    alignSelf: "flex-start",
    height: 40,
    borderRadius: 999,
    backgroundColor: colors.verde,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  storeButtonText: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 14,
    color: colors.negro,
  },
  pressed: {
    opacity: 0.72,
  },
  qrWrap: {
    alignSelf: "center",
    padding: 10,
    backgroundColor: colors.blanco,
    borderWidth: 1,
    borderColor: colors.gris2,
    borderRadius: 14,
  },
  qr: {
    width: 180,
    height: 180,
  },
  sheetContent: {
    gap: 16,
    paddingBottom: 12,
  },
  hint: {
    fontFamily: fonts.main,
    fontSize: 13,
    color: colors.gris4,
  },
});
