import type { PropsWithChildren } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import {
  SafeAreaView,
  type Edge,
} from "react-native-safe-area-context";
import { colors } from "../theme/tokens";
import { isAppMode, isSheetMode } from "../lib/appMode";

export interface ScreenProps extends PropsWithChildren {
  /** Por defecto la pantalla hace scroll. Desactívalo para webviews o mapas. */
  scroll?: boolean;
  /** Aplica el gutter horizontal de 16px al contenido. */
  padded?: boolean;
  /** Bordes del safe area que se respetan. */
  edges?: readonly Edge[];
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

const DEFAULT_EDGES: readonly Edge[] = ["top", "left", "right", "bottom"];

/**
 * Contenedor base: SafeArea + ScrollView opcional.
 * El fondo es siempre el blanco de la AEDM.
 */
export function Screen({
  children,
  scroll = true,
  padded = false,
  edges = DEFAULT_EDGES,
  style,
  contentContainerStyle,
}: ScreenProps) {
  const contentStyle = [
    styles.content,
    padded && styles.padded,
    contentContainerStyle,
  ];

  if (isSheetMode()) {
    return (
      <View
        nativeID="rso-sheet-content"
        style={[styles.sheetContent, padded && styles.padded, contentContainerStyle]}
      >
        {children}
      </View>
    );
  }

  const effectiveEdges: readonly Edge[] =
    isAppMode() &&
    typeof navigator !== "undefined" &&
    /Android/i.test(navigator.userAgent)
      ? []
      : edges;

  return (
    <SafeAreaView edges={effectiveEdges} style={[styles.safe, style]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={contentStyle}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.blanco,
  },
  content: {
    flexGrow: 1,
  },
  flex: {
    flex: 1,
  },
  padded: {
    paddingHorizontal: 16,
  },
  sheetContent: {
    backgroundColor: colors.blanco,
  },
});
