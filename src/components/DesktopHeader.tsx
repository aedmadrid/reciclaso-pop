import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Avatar } from "./Avatar";
import { useFeedUi, feedUi, type StatusFilter } from "../lib/feedState";
import { openPublishDialog } from "../lib/publishState";
import { startLogin, useSession } from "../store/session";
import { colors, fonts, space } from "../theme/tokens";
import { desktop } from "../theme/desktop";

const FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "disponible", label: "Disponibles" },
  { key: "regalado", label: "Ya entregados" },
  { key: "favoritos", label: "Mis favoritos" },
  { key: "karma", label: "Más karma" },
];

export interface DesktopHeaderProps {
  /** Mismo ancho máximo que el contenido de la página. */
  maxWidth?: number;
  /** La barra de filtros/orden solo se muestra en el inicio. */
  showCategories?: boolean;
}

/** Cabecera blanca tipo Wallapop: marca, buscador y acciones. */
export function DesktopHeader({
  maxWidth = desktop.maxWidth,
  showCategories = true,
}: DesktopHeaderProps) {
  const router = useRouter();
  const { me } = useSession();
  const ui = useFeedUi();
  const [focused, setFocused] = useState(false);
  const filters = me?.is_admin
    ? [...FILTERS, { key: "reportados" as StatusFilter, label: "Más reportados" }]
    : FILTERS;

  const name = me?.username
    ? `@${me.username}`
    : me?.display_name ?? "Mi perfil";

  return (
    <View style={[styles.root, { maxWidth }]}>
      <View style={styles.row}>
        <Pressable
          accessibilityLabel="ReciclASO POP, ir al feed"
          accessibilityRole="link"
          onPress={() => router.navigate("/")}
          style={styles.brand}
        >
          <View style={styles.brandIcon}>
            <MaterialIcons color={colors.negro} name="recycling" size={22} />
          </View>
          <Text style={styles.brandText}>ReciclASO</Text>
          <View style={styles.brandPill}>
            <Text style={styles.brandPillText}>POP</Text>
          </View>
        </Pressable>

        <View style={[styles.search, focused && styles.searchFocused]}>
          <MaterialIcons color={colors.gris4} name="search" size={22} />
          <TextInput
            accessibilityLabel="Buscar reciclajes"
            onBlur={() => setFocused(false)}
            onChangeText={feedUi.setQuery}
            onFocus={() => setFocused(true)}
            onSubmitEditing={() => router.navigate("/")}
            placeholder="Buscar en ReciclASO POP"
            placeholderTextColor={colors.gris4}
            returnKeyType="search"
            style={styles.searchInput}
            value={ui.query}
          />
          {ui.query ? (
            <Pressable
              accessibilityLabel="Limpiar búsqueda"
              accessibilityRole="button"
              onPress={() => feedUi.setQuery("")}
              style={styles.clearSearch}
            >
              <MaterialIcons color={colors.gris4} name="close" size={20} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.actions}>
          {me ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate("/perfil")}
              style={({ pressed }) => [
                styles.outlineButton,
                pressed && styles.pressed,
              ]}
            >
              <Avatar
                label={name}
                round
                size={30}
                uri={me.avatar_url ?? undefined}
              />
              <Text numberOfLines={1} style={styles.outlineText}>
                {name}
              </Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => startLogin()}
              style={({ pressed }) => [
                styles.outlineButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.outlineText}>Entrar con VerificASO</Text>
            </Pressable>
          )}

          <Pressable
            accessibilityRole="button"
            onPress={() => openPublishDialog()}
            style={({ pressed }) => [
              styles.publishButton,
              pressed && styles.pressed,
            ]}
          >
            <MaterialIcons
              color={colors.negro}
              name="add-circle-outline"
              size={22}
            />
            <Text style={styles.publishText}>Publicar</Text>
          </Pressable>
        </View>
      </View>

      {showCategories ? (
      <View style={styles.categoriesRow}>
        <View style={styles.categoriesInner}>
          <View style={styles.categoriesLeft}>
            {filters.map((filter) => {
              const active = ui.status === filter.key;
              return (
                <Pressable
                  accessibilityRole="button"
                  key={filter.key}
                  onPress={() => {
                    feedUi.setStatus(filter.key);
                    router.navigate("/");
                  }}
                  style={({ pressed }) => [
                    styles.categoryLink,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryText,
                      active && styles.categoryTextActive,
                    ]}
                  >
                    {filter.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            accessibilityLabel="Cambiar orden"
            accessibilityRole="button"
            onPress={() =>
              feedUi.setSort(
                ui.sort === "recientes" ? "antiguos" : "recientes",
              )
            }
            style={({ pressed }) => [
              styles.sortButton,
              pressed && styles.pressed,
            ]}
          >
            <MaterialIcons color={colors.gris4} name="swap-vert" size={18} />
            <Text style={styles.sortText}>
              {ui.sort === "recientes" ? "Más recientes" : "Más antiguos"}
            </Text>
          </Pressable>
        </View>
      </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: "100%",
    alignSelf: "center",
    backgroundColor: colors.blanco,
    borderBottomWidth: 1,
    borderBottomColor: desktop.border,
  },
  row: {
    width: "100%",
    paddingHorizontal: desktop.pagePadding,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.verde,
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: {
    fontFamily: fonts.title,
    fontSize: 30,
    lineHeight: 34,
    fontWeight: "300",
    color: colors.negro,
  },
  brandPill: {
    backgroundColor: colors.negro,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 4,
  },
  brandPillText: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 11,
    letterSpacing: 0.6,
    color: colors.blanco,
  },
  search: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: desktop.border,
    backgroundColor: colors.blanco,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  searchFocused: {
    borderColor: colors.negro,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.main,
    fontSize: 16,
    color: colors.negro,
    paddingVertical: 0,
    outlineStyle: "none",
  } as object,
  clearSearch: {
    padding: 2,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  outlineButton: {
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.negro,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    maxWidth: 230,
  },
  outlineText: {
    fontFamily: fonts.main,
    fontWeight: "600",
    fontSize: 15,
    color: colors.negro,
    flexShrink: 1,
  },
  publishButton: {
    height: 44,
    borderRadius: 999,
    backgroundColor: colors.verde,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  publishText: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 15,
    color: colors.negro,
  },
  pressed: {
    opacity: 0.7,
  },
  categoriesRow: {
    borderTopWidth: 1,
    borderTopColor: colors.gris1,
  },
  categoriesInner: {
    width: "100%",
    paddingHorizontal: desktop.pagePadding,
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  categoriesLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 28,
  },
  categoryLink: {
    paddingVertical: 12,
  },
  categoryText: {
    fontFamily: fonts.main,
    fontSize: 15,
    color: colors.gris5,
  },
  categoryTextActive: {
    color: colors.negro,
    fontWeight: "700",
  },
  sortButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 8,
  },
  sortText: {
    fontFamily: fonts.main,
    fontSize: 13,
    color: colors.gris4,
  },
});

export const headerSpacing = space.sm;
