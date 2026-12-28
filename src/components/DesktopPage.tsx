import type { PropsWithChildren } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { colors, fonts } from "../theme/tokens";
import { desktop } from "../theme/desktop";
import { DesktopHeader } from "./DesktopHeader";

export interface DesktopPageProps extends PropsWithChildren {
  /** Ancho máximo del contenido (por defecto 1280). */
  maxWidth?: number;
  contentStyle?: StyleProp<ViewStyle>;
}

/** Página de escritorio: cabecera común + contenido centrado con scroll. */
export function DesktopPage({
  children,
  maxWidth = desktop.maxWidth,
  contentStyle,
}: DesktopPageProps) {
  return (
    <View style={styles.root}>
      <DesktopHeader maxWidth={maxWidth} showCategories={false} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { maxWidth },
          contentStyle,
        ]}
      >
        {children}
      </ScrollView>
    </View>
  );
}

export interface DesktopHeadingProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}

export function DesktopHeading({ title, subtitle, right }: DesktopHeadingProps) {
  return (
    <View style={styles.heading}>
      <View style={styles.headingText}>
        <Text accessibilityRole="header" style={styles.headingTitle}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.headingSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.blanco,
  },
  scroll: {
    flex: 1,
  },
  content: {
    width: "100%",
    alignSelf: "center",
    paddingHorizontal: desktop.pagePadding,
    paddingTop: 24,
    paddingBottom: 56,
    gap: 20,
  },
  heading: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 16,
  },
  headingText: {
    gap: 4,
    flexShrink: 1,
  },
  headingTitle: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 26,
    lineHeight: 32,
    color: colors.negro,
  },
  headingSubtitle: {
    fontFamily: fonts.main,
    fontSize: 15,
    lineHeight: 22,
    color: colors.gris4,
  },
});
