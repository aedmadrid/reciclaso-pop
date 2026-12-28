import { StyleSheet, View } from "react-native";
import { colors, space } from "../theme/tokens";
import { desktop } from "../theme/desktop";

/**
 * Esqueleto de /item/[id]: misma estructura que la ficha (galería, tarjeta con
 * título/estado/contacto, autor y descripción) para que la espera no parezca
 * otra pantalla. Bloques estáticos, sin animación.
 */
export function ItemSkeleton({
  desktopView = false,
}: {
  desktopView?: boolean;
}) {
  const card = (
    <View style={styles.card}>
      <View style={[styles.block, styles.title]} />
      <View style={[styles.block, styles.status]} />
      <View style={[styles.block, styles.button]} />
      <View style={styles.authorRow}>
        <View style={styles.avatar} />
        <View style={styles.authorText}>
          <View style={[styles.block, styles.authorName]} />
          <View style={[styles.block, styles.authorMeta]} />
        </View>
      </View>
    </View>
  );

  const infoCard = (
    <View style={styles.infoCard}>
      <View style={styles.infoRow}>
        <View style={styles.infoIcon} />
        <View style={styles.infoText}>
          <View style={[styles.block, styles.infoTitle]} />
          <View style={[styles.block, styles.infoDesc]} />
        </View>
      </View>
      <View style={styles.infoRow}>
        <View style={styles.infoIcon} />
        <View style={styles.infoText}>
          <View style={[styles.block, styles.infoTitle]} />
          <View style={[styles.block, styles.infoDesc]} />
        </View>
      </View>
    </View>
  );

  const description = (
    <View style={styles.descriptionBlock}>
      <View style={[styles.block, styles.sectionTitle]} />
      <View style={[styles.block, styles.descLine]} />
      <View style={[styles.block, styles.descLine]} />
      <View style={[styles.block, styles.descLineShort]} />
      <View style={[styles.block, styles.published]} />
    </View>
  );

  if (desktopView) {
    return (
      <View style={styles.columns}>
        <View style={styles.left}>
          <View style={[styles.block, styles.gallery]} />
          {description}
        </View>
        <View style={styles.right}>
          {card}
          {infoCard}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.mobile}>
      <View style={[styles.block, styles.gallery]} />
      {card}
      {infoCard}
      {description}
    </View>
  );
}

const styles = StyleSheet.create({
  mobile: {
    gap: 14,
  },
  columns: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 24,
  },
  left: {
    flex: 1.55,
    gap: 16,
    minWidth: 0,
  },
  right: {
    width: 340,
    gap: 14,
  },
  block: {
    backgroundColor: colors.gris1,
    borderRadius: 4,
  },
  gallery: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 12,
  },
  card: {
    backgroundColor: colors.blanco,
    borderWidth: 1,
    borderColor: desktop.border,
    borderRadius: 12,
    padding: 20,
    gap: 12,
  },
  title: {
    width: "70%",
    height: 28,
  },
  status: {
    width: "35%",
    height: 30,
  },
  button: {
    width: "100%",
    height: 48,
    borderRadius: 999,
  },
  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 4,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.gris1,
  },
  authorText: {
    flex: 1,
    gap: 8,
  },
  authorName: {
    width: "45%",
    height: 15,
  },
  authorMeta: {
    width: "32%",
    height: 12,
  },
  infoCard: {
    backgroundColor: colors.blanco,
    borderWidth: 1,
    borderColor: desktop.border,
    borderRadius: 12,
    padding: 16,
    gap: 14,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  infoIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: colors.gris1,
  },
  infoText: {
    flex: 1,
    gap: 6,
  },
  infoTitle: {
    width: "42%",
    height: 13,
  },
  infoDesc: {
    width: "70%",
    height: 11,
  },
  descriptionBlock: {
    gap: 8,
    paddingTop: 4,
  },
  sectionTitle: {
    width: 120,
    height: 20,
  },
  descLine: {
    width: "100%",
    height: 14,
  },
  descLineShort: {
    width: "62%",
    height: 14,
  },
  published: {
    width: 150,
    height: 12,
    marginTop: 4,
  },
});
