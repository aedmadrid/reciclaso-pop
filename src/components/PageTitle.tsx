import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { useTitleStyle } from "../theme/title";
import { colors, layout, space, typography } from "../theme/tokens";

export interface PageTitleProps {
  title: string;
  subtitle?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Título de pantalla. TitleFont variable a 40/46 y padding horizontal 16:
 * peso 300 en teléfono y 200 en tablet/web, el equivalente nativo del h1 de
 * aedm.org.es. Nunca se usa 400 ni una negrita sintética.
 */
export function PageTitle({ title, subtitle, style }: PageTitleProps) {
  const titleStyle = useTitleStyle("display");

  return (
    <View style={[styles.wrap, style]}>
      <Text accessibilityRole="header" style={[styles.title, titleStyle]}>
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: layout.gutter,
    paddingTop: space.md,
    paddingBottom: space.sm,
    gap: space.xs,
  },
  title: {
    color: colors.negro,
  },
  subtitle: {
    ...typography.body,
    color: colors.gris4,
  },
});
