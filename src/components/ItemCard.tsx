import type { ReactNode } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { Avatar } from "./Avatar";
import { Badge } from "./Badge";
import { Card } from "./Card";
import { mediaUrl } from "../lib/api";
import type { Item } from "../lib/types";
import { colors, space, typography } from "../theme/tokens";

export interface ItemCardProps {
  item: Item;
  onPress?: () => void;
  /** Acciones extra (por ejemplo, Regalar / Borrar en el perfil). */
  footer?: ReactNode;
  /** Oculta la fila del autor si la pantalla ya la muestra aparte. */
  showAuthor?: boolean;
}

function statusLabel(status: Item["status"]): string {
  return status === "regalado" ? "Regalado" : "Disponible";
}

function authorName(item: Item): string | null {
  if (!item.author) return null;
  if (item.author.username) return `@${item.author.username}`;
  return item.author.display_name?.trim() || null;
}

/** Tarjeta del feed: foto, título, descripción corta, estado y autor. */
export function ItemCard({
  item,
  onPress,
  footer,
  showAuthor = true,
}: ItemCardProps) {
  const first = item.photos[0];
  const name = authorName(item);

  return (
    <Card
      accessibilityLabel={item.title}
      onPress={onPress}
      style={styles.card}
    >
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
          <Text style={styles.photoEmptyText}>Sin foto</Text>
        </View>
      )}

      <View style={styles.badges}>
        <Badge
          label={statusLabel(item.status)}
          tone={item.status === "regalado" ? "neutro" : "verde"}
        />
      </View>

      <Text numberOfLines={2} style={styles.title}>
        {item.title}
      </Text>
      <Text numberOfLines={2} style={styles.description}>
        {item.description}
      </Text>

      {showAuthor && name ? (
        <View style={styles.author}>
          <Avatar
            label={name}
            size={24}
            uri={item.author?.avatar_url ?? undefined}
          />
          <Text numberOfLines={1} style={styles.authorName}>
            {name}
          </Text>
        </View>
      ) : null}

      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingBottom: space.sm,
  },
  photo: {
    width: "100%",
    aspectRatio: 4 / 3,
    backgroundColor: colors.gris1,
  },
  photoEmpty: {
    width: "100%",
    aspectRatio: 4 / 3,
    backgroundColor: colors.gris1,
    alignItems: "center",
    justifyContent: "center",
  },
  photoEmptyText: {
    ...typography.caption,
    color: colors.gris4,
  },
  badges: {
    flexDirection: "row",
    gap: space.xs,
  },
  title: {
    ...typography.bodyStrong,
    color: colors.negro,
  },
  description: {
    ...typography.body,
    color: colors.gris5,
  },
  author: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  authorName: {
    ...typography.caption,
    color: colors.gris4,
    flexShrink: 1,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.gris2,
    paddingTop: space.sm,
    gap: space.sm,
  },
});
