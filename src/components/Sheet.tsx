import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PropsWithChildren, ReactNode } from "react";
import {
  Animated,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, space } from "../theme/tokens";

export interface SheetProps extends PropsWithChildren {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** Contenido opcional a la derecha del título (por ejemplo, un botón). */
  headerRight?: ReactNode;
}

type SheetState = "peek" | "half" | "full";

const PEEK_VISIBLE = 110;
const TOP_INSET = 24;

/**
 * Hoja inferior estilo EditorDeHorarios: 3 estados (peek / half / full), asa
 * arrastrable, esquinas superiores de 28 px, sombra y sin borde verde.
 */
export function Sheet({
  visible,
  onClose,
  title,
  headerRight,
  children,
}: SheetProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const fullTop = Math.max(18, TOP_INSET);
  const halfVisible = Math.min(480, Math.max(320, windowHeight * 0.62));

  const snapY = useCallback(
    (state: SheetState) =>
      state === "peek"
        ? windowHeight - PEEK_VISIBLE
        : state === "half"
          ? windowHeight - halfVisible
          : fullTop,
    [windowHeight, fullTop, halfVisible],
  );

  const [state, setState] = useState<SheetState>("half");
  const [anim] = useState(() => new Animated.Value(snapY("half")));
  const dragging = useRef(false);
  const startVal = useRef(0);
  const wasVisible = useRef(false);

  useEffect(() => {
    if (visible && !wasVisible.current) {
      setState("half");
      anim.setValue(snapY("half"));
    }
    wasVisible.current = visible;
  }, [visible, anim, snapY]);

  useEffect(() => {
    if (dragging.current || !visible) return;
    Animated.timing(anim, {
      toValue: snapY(state),
      duration: 350,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [state, windowHeight, visible, anim, snapY]);

  const nearestState = useCallback(
    (y: number): SheetState => {
      const snaps: [SheetState, number][] = [
        ["peek", snapY("peek")],
        ["half", snapY("half")],
        ["full", snapY("full")],
      ];
      return snaps.reduce((best, cur) =>
        Math.abs(cur[1] - y) < Math.abs(best[1] - y) ? cur : best,
      )[0];
    },
    [snapY],
  );

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 4,
        onPanResponderGrant: () => {
          dragging.current = true;
          startVal.current = (anim as unknown as { __getValue(): number }).__getValue();
        },
        onPanResponderMove: (_, gesture) => {
          const next = Math.max(
            fullTop,
            Math.min(
              windowHeight - PEEK_VISIBLE,
              startVal.current + gesture.dy,
            ),
          );
          anim.setValue(next);
        },
        onPanResponderRelease: (_, gesture) => {
          dragging.current = false;
          if (Math.abs(gesture.dy) < 6) {
            setState(
              state === "peek" ? "half" : state === "half" ? "full" : "half",
            );
            return;
          }
          const next = Math.max(
            fullTop,
            Math.min(
              windowHeight - PEEK_VISIBLE,
              startVal.current + gesture.dy,
            ),
          );
          const target = nearestState(next);
          if (target === state) {
            Animated.timing(anim, {
              toValue: snapY(target),
              duration: 250,
              useNativeDriver: Platform.OS !== "web",
            }).start();
          } else {
            setState(target);
          }
        },
        onPanResponderTerminate: () => {
          dragging.current = false;
          const current = (anim as unknown as { __getValue(): number }).__getValue();
          const target = nearestState(current);
          if (target === state) {
            Animated.timing(anim, {
              toValue: snapY(target),
              duration: 250,
              useNativeDriver: Platform.OS !== "web",
            }).start();
          } else {
            setState(target);
          }
        },
      }),
    [anim, windowHeight, fullTop, state, nearestState, snapY],
  );

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      presentationStyle="overFullScreen"
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Cerrar"
          accessibilityRole="button"
          onPress={onClose}
          style={styles.backdrop}
        />
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              height: windowHeight,
              paddingBottom: Math.max(insets.bottom, space.md),
              transform: [{ translateY: anim }],
            },
          ]}
        >
          <View {...pan.panHandlers} style={styles.handleArea}>
            <View style={styles.handle} />
          </View>

          {title || headerRight ? (
            <View style={styles.header}>
              {title ? <Text style={styles.title}>{title}</Text> : <View />}
              {headerRight}
            </View>
          ) : null}

          <View style={styles.body}>{children}</View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(4, 4, 6, 0.45)",
  },
  sheet: {
    width: "100%",
    maxWidth: 520,
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.1)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.15,
    shadowRadius: 30,
    paddingHorizontal: 20,
    paddingTop: 0,
    overflow: "hidden",
  },
  handleArea: {
    width: "100%",
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 12,
    ...({ touchAction: "none" } as object),
  },
  handle: {
    width: 40,
    height: 6,
    borderRadius: 9999,
    backgroundColor: "#d4d4d4",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
    paddingBottom: space.sm,
  },
  title: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 20,
    lineHeight: 26,
    color: colors.negro,
    flexShrink: 1,
  },
  body: {
    flex: 1,
    gap: space.md,
    paddingBottom: space.sm,
  },
});
