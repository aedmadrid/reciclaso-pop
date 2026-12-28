import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { mediaUrl } from "../lib/api";
import { ShareButton } from "./ShareButton";
import { useFavorites } from "../lib/favorites";
import type { Photo } from "../lib/types";
import { colors, fonts } from "../theme/tokens";
import { desktop } from "../theme/desktop";

export interface DesktopPhotoGalleryProps {
  photos: Photo[];
  title: string;
  itemId: string;
  shareUrl?: string;
  isMine?: boolean;
  onEdit?: () => void;
}

/** Galería grande del detalle: foto cuadrada, flechas, contador y corazones. */
export function DesktopPhotoGallery({
  photos,
  title,
  itemId,
  shareUrl,
  isMine = false,
  onEdit,
}: DesktopPhotoGalleryProps) {
  const [index, setIndex] = useState(0);
  const { isFavorite, toggle } = useFavorites();
  const favorite = isFavorite(itemId);
  const total = photos.length;
  const photo = photos[Math.min(index, total - 1)];

  const go = (delta: number) => {
    if (total <= 1) return;
    setIndex((current) => (current + delta + total) % total);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.stage}>
        {photo ? (
          <Image
            accessibilityIgnoresInvertColors
            accessibilityLabel={`Foto de ${title}`}
            resizeMode="cover"
            source={{ uri: mediaUrl(photo.id) }}
            style={styles.photo}
          />
        ) : (
          <View style={styles.empty}>
            <MaterialIcons color={colors.gris3} name="image" size={48} />
          </View>
        )}

        {total > 1 ? (
          <>
            <Pressable
              accessibilityLabel="Foto anterior"
              accessibilityRole="button"
              onPress={() => go(-1)}
              style={({ pressed }) => [
                styles.arrow,
                styles.arrowLeft,
                pressed && styles.pressed,
              ]}
            >
              <MaterialIcons
                color={colors.negro}
                name="chevron-left"
                size={26}
              />
            </Pressable>
            <Pressable
              accessibilityLabel="Foto siguiente"
              accessibilityRole="button"
              onPress={() => go(1)}
              style={({ pressed }) => [
                styles.arrow,
                styles.arrowRight,
                pressed && styles.pressed,
              ]}
            >
              <MaterialIcons
                color={colors.negro}
                name="chevron-right"
                size={26}
              />
            </Pressable>
            <View style={styles.counter}>
              <Text style={styles.counterText}>
                {Math.min(index + 1, total)}/{total}
              </Text>
            </View>
          </>
        ) : null}

        <View style={styles.galleryActions}>
          {isMine ? (
            <Pressable
              accessibilityLabel="Editar anuncio"
              accessibilityRole="button"
              onPress={onEdit}
              style={styles.heart}
            >
              <MaterialIcons color={colors.negro} name="edit" size={20} />
            </Pressable>
          ) : (
            <Pressable
              accessibilityLabel={
                favorite
                  ? "Quitar de favoritos"
                  : "Añadir a favoritos"
              }
              accessibilityRole="button"
              onPress={() => toggle(itemId)}
              style={styles.heart}
            >
              <MaterialIcons
                color={favorite ? colors.rojo : colors.negro}
                name={favorite ? "favorite" : "favorite-border"}
                size={20}
              />
            </Pressable>
          )}
          {shareUrl ? (
            <ShareButton
              iconOnly
              label="Compartir"
              style={styles.shareCircle}
              title={title}
              url={shareUrl}
            />
          ) : null}
        </View>
      </View>

      {total > 1 ? (
        <View style={styles.thumbs}>
          {photos.slice(0, 4).map((thumb, position) => (
            <Pressable
              accessibilityLabel={`Ver foto ${position + 1}`}
              accessibilityRole="button"
              key={thumb.id}
              onPress={() => setIndex(position)}
              style={[
                styles.thumb,
                position === index && styles.thumbActive,
              ]}
            >
              <Image
                accessibilityIgnoresInvertColors
                source={{ uri: mediaUrl(thumb.id) }}
                style={styles.thumbImage}
              />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  stage: {
    position: "relative",
  },
  photo: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: desktop.radius,
    backgroundColor: colors.gris1,
  },
  empty: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: desktop.radius,
    backgroundColor: colors.gris1,
    alignItems: "center",
    justifyContent: "center",
  },
  arrow: {
    position: "absolute",
    top: "50%",
    marginTop: -21,
    width: 42,
    height: 42,
    borderRadius: 999,
    backgroundColor: colors.blanco,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowLeft: {
    left: 12,
  },
  arrowRight: {
    right: 12,
  },
  pressed: {
    opacity: 0.75,
  },
  counter: {
    position: "absolute",
    left: 14,
    bottom: 14,
    backgroundColor: "rgba(4,4,6,0.62)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  counterText: {
    fontFamily: fonts.main,
    fontWeight: "600",
    fontSize: 12,
    color: colors.blanco,
  },
  galleryActions: {
    position: "absolute",
    right: 14,
    bottom: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  heart: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: colors.blanco,
    alignItems: "center",
    justifyContent: "center",
  },
  shareCircle: {
    width: 40,
    height: 40,
    borderWidth: 0,
    backgroundColor: colors.blanco,
  },
  thumbs: {
    flexDirection: "row",
    gap: 8,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 8,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: colors.gris1,
  },
  thumbActive: {
    borderColor: colors.negro,
  },
  thumbImage: {
    width: "100%",
    height: "100%",
  },
});
