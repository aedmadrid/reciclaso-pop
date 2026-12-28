import type { PropsWithChildren, ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { colors, space, typography } from "../theme/tokens";

export interface CardProps extends PropsWithChildren {
  title?: string;
  footnote?: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Tarjeta rectangular con borde gris2, sin sombra y sin radios. */
export function Card({
  title,
  footnote,
  onPress,
  style,
  accessibilityLabel,
  children,
}: CardProps) {
  const content = (
    <>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {children ? <View style={styles.body}>{children}</View> : null}
      {footnote ? <View style={styles.footnote}>{footnote}</View> : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          pressed && styles.pressed,
          style,
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={[styles.card, style]}>{content}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.blanco,
    borderWidth: 1,
    borderColor: colors.gris2,
    padding: space.md,
    gap: space.sm,
    borderRadius: 12,
  },
  pressed: {
    backgroundColor: colors.gris1,
  },
  title: {
    ...typography.bodyStrong,
    color: colors.negro,
  },
  body: {
    gap: space.sm,
  },
  footnote: {
    borderTopWidth: 1,
    borderTopColor: colors.gris2,
    paddingTop: space.sm,
  },
});
