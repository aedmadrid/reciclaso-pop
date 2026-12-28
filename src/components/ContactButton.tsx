import { createElement } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { colors, fonts } from "../theme/tokens";

export interface ContactButtonProps {
  username: string;
  label?: string;
  /** `primary` verde (acción principal) o `outline` con borde. */
  tone?: "primary" | "outline";
  compact?: boolean;
}

export function chatDeepLink(username: string): string {
  return `asoapp://chat/user/${encodeURIComponent(username)}`;
}

/**
 * Abre el chat 1-1 del perfil en ASO.app.
 *
 * En web se pinta un `<a href="asoapp://chat/user/…">` real: dentro del
 * webview de ASO.app su JS inyectado intercepta el click y abre la pantalla
 * nativa del chat; en el navegador lanza el deep link del sistema.
 */
export function ContactButton({
  username,
  label = "Contactar",
  tone = "primary",
  compact = false,
}: ContactButtonProps) {
  const uri = chatDeepLink(username);
  const primary = tone === "primary";

  if (Platform.OS === "web") {
    const anchorStyle: Record<string, unknown> = {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      minHeight: compact ? 40 : 48,
      paddingLeft: compact ? 14 : 20,
      paddingRight: compact ? 14 : 20,
      paddingTop: compact ? 8 : 12,
      paddingBottom: compact ? 8 : 12,
      borderRadius: 999,
      textDecoration: "none",
      backgroundColor: primary ? colors.verde : "transparent",
      borderWidth: primary ? 0 : 1.5,
      borderStyle: "solid",
      borderColor: colors.negro,
      boxSizing: "border-box",
    };

    return createElement(
      "a",
      {
        href: uri,
        "aria-label": `${label} a @${username} en ASO.app`,
        style: anchorStyle,
      },
      createElement(MaterialIcons, {
        color: colors.negro,
        name: "chat-bubble-outline",
        size: compact ? 18 : 20,
        key: "icon",
      }),
      createElement(
        Text,
        {
          key: "label",
          style: [
            styles.label,
            { color: colors.negro },
            compact && styles.labelCompact,
            { textDecorationLine: "none" },
          ],
        },
        label,
      ),
    );
  }

  return (
    <Pressable
      accessibilityLabel={`${label} a @${username} en ASO.app`}
      accessibilityRole="link"
      onPress={() => {
        void Linking.openURL(uri);
      }}
      style={({ pressed }) => [
        styles.fallback,
        primary ? styles.primary : styles.outline,
        compact && styles.fallbackCompact,
        pressed && styles.pressed,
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
    borderWidth: 1.5,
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
