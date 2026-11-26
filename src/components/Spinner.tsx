import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { colors, space, typography } from "../theme/tokens";

export type SpinnerSize = "small" | "large" | number;

export interface SpinnerProps {
  size?: SpinnerSize;
  color?: string;
  /** Muestra el indicador con espacio vertical y, si hay label, texto al lado. */
  padded?: boolean;
  label?: string;
}

/** Indicador de carga de la app. */
export function Spinner({
  size = "small",
  color = colors.negro,
  padded = false,
  label,
}: SpinnerProps) {
  return (
    <View
      accessibilityLabel={label ?? "Cargando"}
      accessibilityRole="progressbar"
      style={[styles.wrap, padded && styles.padded]}
    >
      <ActivityIndicator color={color} size={size} />
      {label ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    minHeight: 20,
  },
  padded: {
    paddingVertical: space.md,
  },
  label: {
    ...typography.caption,
    color: colors.gris4,
  },
});
