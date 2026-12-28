import type { ReactNode } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { mediaUrl } from "../lib/api";
import { useFavorites } from "../lib/favorites";
import { relativeTime } from "../lib/time";
import type { Item } from "../lib/types";
import { colors, fonts } from "../theme/tokens";
import { desktop } from "../theme/desktop";

export interface DesktopItemCardProps {
  item: Item;
  onPress?: () => void;
  footer?: ReactNode;
  showAuthor?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Solo en la lista de admin: nº de reportes a mostrar arriba. */
  reportCount?: number;
  isMine?: boolean;
  onEdit?: () => void;
}

function authorName(item: Item): string | null {
  if (!item.author) return null;
  if (item.author.username) return `@${item.author.username}`;
  return item.author.display_name?.trim() || null;
}

/** Tarjeta de escritorio con aire a Wallapop: foto cuadrada y pills sobre ella. */
export function DesktopItemCard({
  item,
  onPress,
  footer,
  showAuthor = true,
  style,
  reportCount,
  isMine = false,
  onEdit,
}: DesktopItemCardProps) {
  const first = item.photos[0];
  const name = showAuthor ? authorName(item) : null;
  const time = relativeTime(item.created_at);
  const meta = [name, time].filter(Boolean).join(" · ") || "ReciclASO POP";
  const gifted = item.status === "regalado";
  const { isFavorite, toggle } = useFavorites();
  const favorite = isFavorite(item.id);

  return (
    <View style={style}>
      <Pressable
        accessibilityLabel={item.title}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={styles.photoWrap}>
          {first ? (
            <Image
              accessibilityIgnoresInvertColors
              accessibilityLabel={`Foto de ${item.title}`}
              resizeMode="cover"
              source={{ uri: mediaUrl(first.id) }}
              style={styles.photo}
            />
          ) : (
            <View style={styles.photoEmpty}>
              <MaterialIcons color={colors.gris3} name="image" size={36} />
            </View>
          )}

          {reportCount !== undefined && reportCount > 0 ? (
            <View style={styles.topBadge}>
              <MaterialIcons color={colors.rojo} name="flag" size={14} />
              <Text style={styles.topBadgeText}>
                {reportCount} reporte{reportCount === 1 ? "" : "s"}
              </Text>
            </View>
          ) : gifted ? (
            <View style={styles.topBadge}>
              <MaterialIcons
                color={colors.negro}
                name="check-circle"
                size={14}
              />
              <Text style={styles.topBadgeText}>Ya entregado</Text>
            </View>
          ) : (
            <View style={styles.pricePill}>
              <Text style={styles.priceText}>Disponible</Text>
            </View>
          )}

          {isMine ? (
            <Pressable
              accessibilityLabel={`Editar ${item.title}`}
              accessibilityRole="button"
              onPress={(event) => {
                event.stopPropagation?.();
                onEdit?.();
              }}
              style={styles.heart}
            >
              <MaterialIcons color={colors.negro} name="edit" size={18} />
            </Pressable>
          ) : (
            <Pressable
              accessibilityLabel={
                favorite
                  ? `Quitar ${item.title} de favoritos`
                  : `Añadir ${item.title} a favoritos`
              }
              accessibilityRole="button"
              onPress={(event) => {
                event.stopPropagation?.();
                toggle(item.id);
              }}
              style={styles.heart}
            >
              <MaterialIcons
                color={favorite ? colors.rojo : colors.negro}
                name={favorite ? "favorite" : "favorite-border"}
                size={18}
              />
            </Pressable>
          )}
        </View>

        <View style={styles.textWrap}>
          <Text numberOfLines={2} style={styles.title}>
            {item.title}
          </Text>
          <Text numberOfLines={1} style={styles.meta}>
            {meta} · {item.views_count ?? 0} vis. · {item.favorites_count ?? 0} favs
          </Text>
        </View>
      </Pressable>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
  },
  pressed: {
    opacity: 0.78,
  },
  photoWrap: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: desktop.radius,
    overflow: "hidden",
    backgroundColor: colors.gris1,
  },
  photo: {
    width: "100%",
    height: "100%",
  },
  photoEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  topBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: colors.blanco,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  topBadgeText: {
    fontFamily: fonts.main,
    fontWeight: "600",
    fontSize: 12,
    color: colors.negro,
  },
  pricePill: {
    position: "absolute",
    left: 10,
    bottom: 10,
    backgroundColor: colors.blanco,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  priceText: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 14,
    color: colors.negro,
  },
  heart: {
    position: "absolute",
    right: 10,
    bottom: 10,
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: colors.blanco,
    alignItems: "center",
    justifyContent: "center",
  },
  textWrap: {
    gap: 2,
    paddingHorizontal: 2,
  },
  title: {
    fontFamily: fonts.main,
    fontWeight: "500",
    fontSize: 15,
    lineHeight: 20,
    color: colors.negro,
  },
  meta: {
    fontFamily: fonts.main,
    fontSize: 13,
    lineHeight: 18,
    color: colors.gris4,
  },
  footer: {
    marginTop: 8,
    flexDirection: "row",
    gap: 8,
  },
});
