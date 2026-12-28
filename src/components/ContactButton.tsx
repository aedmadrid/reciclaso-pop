import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppMode } from "../lib/appMode";
import { openContactDialog } from "../lib/contactState";
import { colors, fonts } from "../theme/tokens";

export interface ContactButtonProps {
  username: string;
  label?: string;
  /** Enlace del reciclaje que se prellena en el primer mensaje. */
  itemUrl?: string;
  /** `primary` verde (acción principal) o `outline` con borde. */
  tone?: "primary" | "outline";
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function chatDeepLink(username: string, text?: string): string {
  const base = `asoapp://chat/user/${encodeURIComponent(username)}`;
  return text && text.trim()
    ? `${base}?text=${encodeURIComponent(text)}`
    : base;
}

/**
 * Abre el chat 1-1 del perfil en ASO.app.
 *
 * - Dentro del webview de ASO.app (`?app=1`): `<a href="asoapp://chat/user/…">`
 *   real, que su JS inyectado intercepta y abre la pantalla nativa.
 * - Fuera de la app: abre `ContactDialog` (popover en PC con Play Store + QR;
 *   bottom sheet en móvil con pasos y botón al deep link).
 */
export function ContactButton({
  username,
  label = "Contactar",
  itemUrl,
  tone = "primary",
  compact = false,
  style,
}: ContactButtonProps) {
  const appMode = useAppMode();
  const message = itemUrl
    ? `Hola, estoy interesado en ${itemUrl}`
    : undefined;
  const uri = chatDeepLink(username, message);
  const primary = tone === "primary";

  if (Platform.OS === "web" && appMode) {
    return (
      <Pressable
        accessibilityLabel={`${label} a @${username} en ASO.app`}
        accessibilityRole="button"
        onPress={() => {
          if (typeof window === "undefined") return;
          const rn = (
            window as unknown as {
              ReactNativeWebView?: { postMessage?: (data: string) => void };
            }
          ).ReactNativeWebView;
          if (rn?.postMessage) {
            rn.postMessage(JSON.stringify({ type: "link", url: uri }));
            return;
          }
          window.location.href = uri;
        }}
        style={({ pressed }) => [
          styles.fallback,
          primary ? styles.primary : styles.outline,
          compact && styles.fallbackCompact,
          pressed && styles.pressed,
          style,
        ]}
      >
        <View style={styles.row}>
          <MaterialIcons
            color={colors.negro}
            name="chat-bubble-outline"
            size={compact ? 18 : 20}
          />
          <Text style={[styles.label, compact && styles.labelCompact]}>
            {label}
          </Text>
        </View>
      </Pressable>
    );
  }

  const handlePress = (event?: GestureResponderEvent) => {
    if (Platform.OS === "web") {
      const native = event?.nativeEvent as unknown as
        | { pageX?: number; pageY?: number }
        | undefined;
      const anchor =
        typeof native?.pageX === "number" &&
        typeof native?.pageY === "number"
          ? { x: native.pageX, y: native.pageY }
          : undefined;
      openContactDialog(username, anchor, message);
      return;
    }
    void Linking.openURL(uri);
  };

  return (
    <Pressable
      accessibilityLabel={`${label} a @${username} en ASO.app`}
      accessibilityRole="button"
      onPress={handlePress}
      style={({ pressed }) => [
        styles.fallback,
        primary ? styles.primary : styles.outline,
        compact && styles.fallbackCompact,
        pressed && styles.pressed,
        style,
      ]}
    >
      <View style={styles.row}>
        <MaterialIcons
          color={colors.negro}
          name="chat-bubble-outline"
          size={compact ? 18 : 20}
        />
        <Text style={[styles.label, compact && styles.labelCompact]}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 15,
    color: colors.negro,
  },
  labelCompact: {
    fontSize: 13,
  },
  fallback: {
    minHeight: 48,
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
  },
  fallbackCompact: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  primary: {
    backgroundColor: colors.verde,
  },
  outline: {
    borderWidth: 1,
    borderColor: colors.negro,
    backgroundColor: "transparent",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  pressed: {
    opacity: 0.72,
  },
});
