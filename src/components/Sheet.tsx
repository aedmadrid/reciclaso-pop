import type { PropsWithChildren, ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTitleWeight } from "../theme/title";
import { colors, radius, space, typography } from "../theme/tokens";

export interface SheetProps extends PropsWithChildren {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** Contenido opcional a la derecha del título (por ejemplo, un botón). */
  headerRight?: ReactNode;
}

/**
 * Hoja inferior sobre el Modal nativo: backdrop, asa y contenido.
 * No usa librerías de bottom sheets.
 */
export function Sheet({
  visible,
  onClose,
  title,
  headerRight,
  children,
}: SheetProps) {
  const insets = useSafeAreaInsets();
  const titleWeight = useTitleWeight();

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="overFullScreen"
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.root}
      >
        <Pressable
          accessibilityLabel="Cerrar"
          accessibilityRole="button"
          onPress={onClose}
          style={styles.backdrop}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, space.md) },
          ]}
        >
          <View style={styles.handle} />
          {title || headerRight ? (
            <View style={styles.header}>
              {title ? (
                <Text style={[styles.title, { fontWeight: titleWeight }]}>
                  {title}
                </Text>
              ) : (
                <View />
              )}
              {headerRight}
            </View>
          ) : null}
          <View style={styles.body}>{children}</View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(4, 4, 6, 0.55)",
  },
  sheet: {
    backgroundColor: colors.blanco,
    borderTopWidth: 2,
    borderTopColor: colors.verde,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    maxHeight: "88%",
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.gris3,
    marginBottom: space.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
    paddingBottom: space.sm,
  },
  title: {
    ...typography.h2,
    color: colors.negro,
    flexShrink: 1,
  },
  body: {
    gap: space.md,
    paddingBottom: space.sm,
  },
});
