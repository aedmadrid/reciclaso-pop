import { StyleSheet, Text, View } from "react-native";
import { colors, radius, typography } from "../theme/tokens";

export type BadgeTone =
  | "verde"
  | "azul"
  | "lila"
  | "rojo"
  | "negro"
  | "neutro";

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONES: Record<BadgeTone, { background: string; color: string }> = {
  verde: { background: colors.verde, color: colors.negro },
  azul: { background: colors.azul, color: colors.negro },
  lila: { background: colors.lila, color: colors.negro },
  rojo: { background: colors.rojo, color: colors.blanco },
  negro: { background: colors.negro, color: colors.blanco },
  neutro: { background: colors.gris1, color: colors.gris5 },
};

/** Pastilla de estado. Es el único sitio, junto al asa de Sheet, con radios. */
export function Badge({ label, tone = "neutro" }: BadgeProps) {
  const palette = TONES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.background }]}>
      <Text style={[styles.label, { color: palette.color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  label: {
    ...typography.caption,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
});
