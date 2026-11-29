import { Image, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../theme/tokens";

export interface AvatarProps {
  uri?: string | null;
  label: string;
  size?: number;
}

/** Avatar cuadrado (esquinas rectas) o inicial si no hay foto. */
export function Avatar({ uri, label, size = 32 }: AvatarProps) {
  const initial = label.replace(/^@/, "").trim().charAt(0).toUpperCase() || "?";

  return (
    <View
      accessibilityLabel={label}
      style={[styles.wrap, { width: size, height: size }]}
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
  initial: {
    fontFamily: fonts.title,
    fontWeight: "300",
    color: colors.negro,
  },
});
