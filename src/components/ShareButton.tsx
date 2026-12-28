import { useEffect, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { colors, fonts } from "../theme/tokens";

export function siteUrl(path: string): string {
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://reciclaso.aedm.org.es";
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

export interface ShareButtonProps {
  url: string;
  title: string;
  label?: string;
  iconOnly?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Compartir con la Web Share API (o copiar el enlace si no está). */
export function ShareButton({
  url,
  title,
  label = "Compartir",
  iconOnly = false,
  style,
}: ShareButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const share = async () => {
    const nav = typeof navigator !== "undefined" ? navigator : undefined;
    if (nav?.share) {
      try {
        await nav.share({ title, url });
        return;
      } catch {
        // cancelado o no soportado: probar a copiar
      }
    }
    try {
      await nav?.clipboard?.writeText(url);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
      return;
    } catch {
      // sin portapapeles
    }
    if (typeof window !== "undefined") {
      window.prompt("Copia el enlace", url);
    }
  };

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={() => {
        void share();
      }}
      style={({ pressed }) => [
        iconOnly ? styles.iconOnly : styles.button,
        style,
        pressed && styles.pressed,
      ]}
    >
      <MaterialIcons
        color={colors.negro}
        name={copied ? "check" : "share"}
        size={18}
      />
      {!iconOnly ? (
        <Text style={styles.label}>{copied ? "Copiado" : label}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.negro,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  iconOnly: {
    width: 36,
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.negro,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontFamily: fonts.main,
    fontWeight: "600",
    fontSize: 13,
    color: colors.negro,
  },
  pressed: {
    opacity: 0.7,
  },
});
