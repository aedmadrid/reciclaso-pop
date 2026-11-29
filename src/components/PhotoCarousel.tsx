import { useCallback, useState } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { mediaUrl } from "../lib/api";
import type { Photo } from "../lib/types";
import { colors } from "../theme/tokens";

export interface PhotoCarouselProps {
  photos: Photo[];
  title: string;
}

/** Carrusel horizontal de hasta 3 fotos con puntos de posición. */
export function PhotoCarousel({ photos, title }: PhotoCarouselProps) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0) setWidth(next);
  }, []);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width <= 0) return;
      const page = Math.round(event.nativeEvent.contentOffset.x / width);
      setIndex(Math.max(0, Math.min(page, photos.length - 1)));
    },
    [photos.length, width],
  );

  if (photos.length === 0) {
    return <View style={[styles.empty, { aspectRatio: 4 / 3 }]} />;
  }

  return (
    <View onLayout={onLayout}>
      <ScrollView
        accessibilityLabel={`Fotos de ${title}`}
        horizontal
        onScroll={onScroll}
        pagingEnabled
        scrollEventThrottle={16}
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
      >
        {photos.slice(0, 3).map((photo, position) => (
          <Image
            accessibilityIgnoresInvertColors
            accessibilityLabel={`Foto ${position + 1} de ${title}`}
            key={photo.id}
            resizeMode="cover"
            source={{ uri: mediaUrl(photo.id) }}
            style={[styles.photo, { width: width || 320 }]}
          />
        ))}
      </ScrollView>

      {photos.length > 1 ? (
        <View style={styles.dots}>
          {photos.slice(0, 3).map((photo, position) => (
            <View
              key={photo.id}
              style={[styles.dot, position === index && styles.dotActive]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    backgroundColor: colors.gris1,
  },
  photo: {
    aspectRatio: 4 / 3,
    backgroundColor: colors.gris1,
  },
  empty: {
    width: "100%",
    backgroundColor: colors.gris1,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    paddingTop: 8,
  },
  dot: {
    width: 7,
    height: 7,
    backgroundColor: colors.gris2,
  },
  dotActive: {
    backgroundColor: colors.negro,
  },
});
