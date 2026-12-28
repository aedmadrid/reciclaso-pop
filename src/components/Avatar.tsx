import { Image, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../theme/tokens";

export interface AvatarProps {
  uri?: string | null;
  label: string;
  size?: number;
  /** Círculo completo; por defecto usa squircle como ProfileAvatar de ASO.app. */
  round?: boolean;
}

/** Avatar squircle (como en ASO.app) o círculo si `round`, con inicial si no hay foto. */
export function Avatar({ uri, label, size = 32, round }: AvatarProps) {
  const initial = label.replace(/^@/, "").trim().charAt(0).toUpperCase() || "?";
  const squircleRadius = Math.max(6, Math.round(size * 0.25));

  return (
    <View
      accessibilityLabel={label}
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: round ? 999 : squircleRadius,
          borderCurve: "continuous",
        } as never,
      ]}
    >
      {uri ? (
        <Image
          accessibilityIgnoresInvertColors
          source={{ uri }}
          style={{ width: size, height: size }}
        />
      ) : (
        <Text style={[styles.initial, { fontSize: size * 0.45 }]}>
          {initial}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.gris2,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  round: {
    borderRadius: 999,
  },
  initial: {
    fontFamily: fonts.title,
    fontWeight: "300",
    color: colors.negro,
  },
});
