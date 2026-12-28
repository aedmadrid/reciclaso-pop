import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { colors, space, typography } from "../theme/tokens";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost";

export interface ButtonProps
  extends Omit<PressableProps, "children" | "style"> {
  label: string;
  variant?: ButtonVariant;
  loading?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

const LABEL_COLORS: Record<ButtonVariant, string> = {
  primary: colors.negro,
  secondary: colors.blanco,
  ghost: colors.negro,
};

const SPINNER_COLORS: Record<ButtonVariant, string> = {
  primary: colors.negro,
  secondary: colors.blanco,
  ghost: colors.negro,
};

/**
 * Botón del sistema: rectangular, ancho completo y con los tres niveles de
 * la web (verde, negro y fantasma). Estados pressed / disabled / loading.
 */
export function Button({
  label,
  variant = "primary",
  loading = false,
  disabled,
  icon,
  style,
  textStyle,
  accessibilityRole = "button",
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const labelColor = isDisabled ? colors.gris4 : LABEL_COLORS[variant];

  return (
    <Pressable
      {...rest}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <Spinner color={SPINNER_COLORS[variant]} />
      ) : (
        <View style={styles.content}>
          {icon ? <View style={styles.icon}>{icon}</View> : null}
          <Text
            numberOfLines={1}
            style={[styles.label, { color: labelColor }, textStyle]}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: space.md,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
  },
  primary: {
    backgroundColor: colors.verde,
  },
  secondary: {
    backgroundColor: colors.negro,
  },
  ghost: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: colors.gris2,
  },
  pressed: {
    opacity: 0.72,
  },
  disabled: {
    backgroundColor: colors.gris1,
    borderColor: colors.gris2,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  icon: {
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    ...typography.bodyStrong,
    textAlign: "center",
  },
});
