import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { PublishForm } from "./PublishForm";
import { Sheet } from "./Sheet";
import {
  closePublishDialog,
  usePublishDialogOpen,
} from "../lib/publishState";
import { useDesktop } from "../lib/responsive";
import { colors, fonts } from "../theme/tokens";
import { desktop } from "../theme/desktop";

/**
 * Publicar como superposición: bottom sheet en móvil y popover en escritorio,
 * sin salir de la pantalla en la que estás.
 */
export function PublishDialog() {
  const visible = usePublishDialogOpen();
  const desktopView = useDesktop();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, desktop.maxWidth);
  const popoverRight = Math.max(24, (width - contentWidth) / 2 + 24);

  const onPublished = (itemId: string) => {
    closePublishDialog();
    router.push({ pathname: "/item/[id]", params: { id: itemId } });
  };

  if (desktopView) {
    return (
      <Modal
        animationType="fade"
        onRequestClose={closePublishDialog}
        presentationStyle="overFullScreen"
        transparent
        visible={visible}
      >
        <View style={styles.root}>
          <Pressable
            accessibilityLabel="Cerrar publicar"
            accessibilityRole="button"
            onPress={closePublishDialog}
            style={styles.backdrop}
          />
          <View
            accessibilityViewIsModal
            style={[styles.popover, { right: popoverRight }]}
          >
            <View style={styles.caret} />
            <View style={styles.popoverHeader}>
              <Text style={styles.title}>Publicar reciclaje</Text>
              <Pressable
                accessibilityLabel="Cerrar"
                accessibilityRole="button"
                onPress={closePublishDialog}
                style={styles.closeButton}
              >
                <MaterialIcons color={colors.negro} name="close" size={22} />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={styles.popoverBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <PublishForm flush onPublished={onPublished} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Sheet
      onClose={closePublishDialog}
      title="Publicar reciclaje"
      visible={visible}
    >
      <ScrollView
        contentContainerStyle={styles.sheetBody}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <PublishForm flush onPublished={onPublished} />
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(4, 4, 6, 0.35)",
  },
  popover: {
    position: "absolute",
    top: 132,
    width: 480,
    maxWidth: "94%",
    maxHeight: "82%",
    backgroundColor: colors.blanco,
    borderWidth: 1,
    borderColor: colors.gris2,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 8,
  },
  caret: {
    position: "absolute",
    top: -8,
    right: 40,
    width: 16,
    height: 16,
    backgroundColor: colors.blanco,
    borderLeftWidth: 1,
    borderTopWidth: 1,
    borderColor: colors.gris2,
    transform: [{ rotate: "45deg" }],
  },
  popoverHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 8,
  },
  title: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 18,
    color: colors.negro,
  },
  closeButton: {
    padding: 6,
    borderRadius: 999,
  },
  popoverBody: {
    paddingBottom: 8,
  },
  sheetBody: {
    paddingBottom: 8,
  },
});
