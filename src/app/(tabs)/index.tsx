import { useEffect, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Avatar } from "../../components/Avatar";
import { Button } from "../../components/Button";
import { DesktopHeader } from "../../components/DesktopHeader";
import { DesktopItemCard } from "../../components/DesktopItemCard";
import { EmptyState } from "../../components/EmptyState";
import { KarmaRanking } from "../../components/KarmaRanking";
import { ReportedItems } from "../../components/ReportedItems";
import { Screen } from "../../components/Screen";
import { Spinner } from "../../components/Spinner";
import {
  feedUi,
  applyFeedFilters,
  useFeedUi,
  type StatusFilter,
} from "../../lib/feedState";
import { useFavorites } from "../../lib/favorites";
import { useDesktop } from "../../lib/responsive";
import { useFeedData } from "../../lib/useFeedData";
import { openPublishDialog } from "../../lib/publishState";
import { isAppMode } from "../../lib/appMode";
import { postNativeMessage } from "../../lib/nativeLink";
import { startLogin } from "../../store/session";
import { colors, fonts, space, typography } from "../../theme/tokens";
import { desktop } from "../../theme/desktop";

const MOBILE_FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: "disponible", label: "Disponibles" },
  { key: "regalado", label: "Ya entregados" },
  { key: "favoritos", label: "Mis favoritos" },
  { key: "karma", label: "Más karma" },
];

/** En app la portada es la lista nativa: si caemos en el feed web, volvemos. */
function AppFeedRedirect() {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    postNativeMessage({ type: "reciclaso-open-feed" });
  }, []);
  return (
    <View style={styles.appRedirect}>
      <Spinner label="Abriendo ReciclASO…" />
    </View>
  );
}

export default function FeedScreen() {
  const desktopView = useDesktop();
  if (isAppMode()) return <AppFeedRedirect />;
  if (desktopView) return <DesktopFeed />;
  return <MobileFeed />;
}

function MobileFeed() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const {
    me,
    items,
    initialLoading,
    refreshing,
    loadingMore,
    error,
    load,
    loadMore,
    refresh,
  } = useFeedData();
  const ui = useFeedUi();
  const { ids: favoriteIds } = useFavorites();
  const [focused, setFocused] = useState(false);
  const filtered = applyFeedFilters(items, ui, favoriteIds);

  const available = Math.max(300, Math.min(width, 720) - 32);
  const cardWidth = Math.floor((available - 12) / 2);
  const hasFilter = ui.query.trim() !== "" || ui.status !== "disponible";
  const displayName = me?.username
    ? `@${me.username}`
    : me?.display_name ?? "Perfil";
  const filters = me?.is_admin
    ? [
        ...MOBILE_FILTERS,
        { key: "reportados" as StatusFilter, label: "Más reportados" },
      ]
    : MOBILE_FILTERS;

  const header = (
    <View style={m.header}>
      <View style={m.topRow}>
        <Pressable
          accessibilityLabel="ReciclASO POP, ir al feed"
          accessibilityRole="link"
          onPress={() => router.navigate("/")}
          style={m.brand}
        >
          <View style={m.brandIcon}>
            <MaterialIcons color={colors.negro} name="recycling" size={18} />
          </View>
          <Text style={m.brandText}>ReciclASO</Text>
          <View style={m.brandPill}>
            <Text style={m.brandPillText}>POP</Text>
          </View>
        </Pressable>

        <View style={m.actions}>
          {me ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate("/perfil")}
              style={({ pressed }) => [m.outlineButton, pressed && m.pressed]}
            >
              <Avatar
                label={displayName}
                round
                size={24}
                uri={me.avatar_url ?? undefined}
              />
              <Text numberOfLines={1} style={m.outlineButtonText}>
                {displayName}
              </Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => startLogin()}
              style={({ pressed }) => [m.outlineButton, pressed && m.pressed]}
            >
              <Text style={m.outlineButtonText}>Entrar</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => openPublishDialog()}
            style={({ pressed }) => [m.publishButton, pressed && m.pressed]}
          >
            <MaterialIcons
              color={colors.negro}
              name="add-circle-outline"
              size={18}
            />
            <Text style={m.publishButtonText}>Publicar</Text>
          </Pressable>
        </View>
      </View>

      <View style={[m.search, focused && m.searchFocused]}>
        <MaterialIcons color={colors.gris4} name="search" size={20} />
        <TextInput
          accessibilityLabel="Buscar reciclajes"
          onBlur={() => setFocused(false)}
          onChangeText={feedUi.setQuery}
          onFocus={() => setFocused(true)}
          onSubmitEditing={() => router.navigate("/")}
          placeholder="Buscar en ReciclASO POP"
          placeholderTextColor={colors.gris4}
          returnKeyType="search"
          style={m.searchInput}
          value={ui.query}
        />
        {ui.query ? (
          <Pressable
            accessibilityLabel="Limpiar búsqueda"
            accessibilityRole="button"
            onPress={() => feedUi.setQuery("")}
            style={m.clearSearch}
          >
            <MaterialIcons color={colors.gris4} name="close" size={18} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={m.tabsRow}
        horizontal
        showsHorizontalScrollIndicator={false}
      >
        {filters.map((filter) => {
          const active = ui.status === filter.key;
          return (
            <Pressable
              accessibilityRole="button"
              key={filter.key}
              onPress={() => feedUi.setStatus(filter.key)}
              style={m.tab}
            >
              <Text style={[m.tabText, active && m.tabTextActive]}>
                {filter.label}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityLabel="Cambiar orden"
          accessibilityRole="button"
          onPress={() =>
            feedUi.setSort(ui.sort === "recientes" ? "antiguos" : "recientes")
          }
          style={m.sortButton}
        >
          <MaterialIcons color={colors.gris4} name="swap-vert" size={16} />
          <Text style={m.sortText}>
            {ui.sort === "recientes" ? "Recientes" : "Antiguos"}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );

  if (ui.status === "karma" || ui.status === "reportados") {
    return (
      <Screen edges={["top"]} scroll={false}>
        <ScrollView
          contentContainerStyle={m.karmaScroll}
          showsVerticalScrollIndicator={false}
        >
          {header}
          <View style={m.karmaWrap}>
            {ui.status === "karma" ? <KarmaRanking /> : <ReportedItems />}
          </View>
        </ScrollView>
      </Screen>
    );
  }

  const empty = initialLoading ? (
    <Spinner label="Cargando reciclajes…" padded />
  ) : error ? (
    <EmptyState
      action={<Button label="Reintentar" onPress={() => void load("initial")} />}
      description={error}
      title="No se pudo cargar el feed"
    />
  ) : ui.status === "favoritos" && favoriteIds.length === 0 ? (
    <EmptyState
      action={<Button label="Ver disponibles" onPress={() => feedUi.reset()} />}
      description="Pulsa el corazón de un reciclaje para guardarlo aquí."
      title="Todavía no tienes favoritos"
    />
  ) : hasFilter ? (
    <EmptyState
      action={<Button label="Limpiar filtros" onPress={() => feedUi.reset()} />}
      description="Prueba con otra búsqueda o quita los filtros."
      title="No hay reciclajes que coincidan"
    />
  ) : (
    <EmptyState
      action={
        me ? (
          <Button
            label="Publicar algo"
            onPress={() => openPublishDialog()}
          />
        ) : undefined
      }
      description="Cuando alguien publique un reciclaje aparecerá aquí."
      title="Todavía no hay reciclajes"
    />
  );

  return (
    <Screen edges={["top"]} scroll={false}>
      <FlatList
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={m.list}
        data={filtered}
        key="mobile-feed-grid"
        keyExtractor={(item) => item.id}
        ListEmptyComponent={<View style={m.emptyWrap}>{empty}</View>}
        ListFooterComponent={
          loadingMore ? <Spinner label="Cargando más…" padded /> : null
        }
        ListHeaderComponent={
          <>
            {header}
            {hasFilter && !initialLoading ? (
              <Text style={m.results}>
                {filtered.length} resultado{filtered.length === 1 ? "" : "s"}
                {ui.query.trim() ? ` para «${ui.query.trim()}»` : ""}
              </Text>
            ) : null}
          </>
        }
        numColumns={2}
        onEndReached={() => {
          void loadMore();
        }}
        onEndReachedThreshold={0.4}
        refreshControl={
          <RefreshControl
            colors={[colors.negro]}
            onRefresh={refresh}
            refreshing={refreshing}
            tintColor={colors.negro}
          />
        }
        renderItem={({ item }) => (
          <DesktopItemCard
            item={item}
            isMine={Boolean(me?.username && item.author?.username && me.username.toLowerCase() === item.author.username.toLowerCase())}
            onEdit={() => router.push(`/publicar?edit=${encodeURIComponent(item.id)}` as never)}
            onPress={() =>
              router.push({
                pathname: "/item/[id]",
                params: { id: item.id },
              })
            }
            style={{ width: cardWidth }}
          />
        )}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

function DesktopFeed() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const {
    me,
    items,
    initialLoading,
    loadingMore,
    error,
    load,
    loadMore,
  } = useFeedData();
  const ui = useFeedUi();
  const { ids: favoriteIds } = useFavorites();
  const filtered = applyFeedFilters(items, ui, favoriteIds);

  const gap = 20;
  const available = Math.max(320, Math.min(width, desktop.maxWidth) - desktop.pagePadding * 2);
  const columns = available >= 1100 ? 5 : available >= 850 ? 4 : available >= 600 ? 3 : 2;
  const cardWidth = Math.floor((available - gap * (columns - 1)) / columns);

  const hasFilter = ui.query.trim() !== "" || ui.status !== "disponible";
  const empty = initialLoading ? (
    <Spinner label="Cargando reciclajes…" padded />
  ) : error ? (
    <EmptyState
      action={<Button label="Reintentar" onPress={() => void load("initial")} />}
      description={error}
      title="No se pudo cargar el feed"
    />
  ) : ui.status === "favoritos" && favoriteIds.length === 0 ? (
    <EmptyState
      action={<Button label="Ver disponibles" onPress={() => feedUi.reset()} />}
      description="Pulsa el corazón de un reciclaje para guardarlo aquí."
      title="Todavía no tienes favoritos"
    />
  ) : hasFilter ? (
    <EmptyState
      action={<Button label="Limpiar filtros" onPress={() => feedUi.reset()} />}
      description="Prueba con otra búsqueda o quita los filtros."
      title="No hay reciclajes que coincidan"
    />
  ) : (
    <EmptyState
      action={
        me ? (
          <Button
            label="Publicar algo"
            onPress={() => openPublishDialog()}
          />
        ) : undefined
      }
      description="Cuando alguien publique un reciclaje aparecerá aquí."
      title="Todavía no hay reciclajes"
    />
  );

  return (
    <View style={desktopStyles.root}>
      <DesktopHeader />
      {ui.status === "karma" || ui.status === "reportados" ? (
        <ScrollView
          contentContainerStyle={desktopStyles.list}
          showsVerticalScrollIndicator={false}
        >
          {ui.status === "karma" ? <KarmaRanking /> : <ReportedItems />}
        </ScrollView>
      ) : (
        <FlatList
          columnWrapperStyle={
            columns > 1 ? { gap, marginBottom: 24 } : undefined
          }
          contentContainerStyle={desktopStyles.list}
          data={filtered}
          key={`feed-${columns}`}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            <View style={desktopStyles.emptyWrap}>{empty}</View>
          }
          ListFooterComponent={
            loadingMore ? <Spinner label="Cargando más…" padded /> : null
          }
          ListHeaderComponent={
            hasFilter ? (
              <Text style={desktopStyles.results}>
                {filtered.length} resultado{filtered.length === 1 ? "" : "s"}
                {ui.query.trim() ? ` para «${ui.query.trim()}»` : ""}
              </Text>
            ) : null
          }
          numColumns={columns}
          onEndReached={() => {
            void loadMore();
          }}
          onEndReachedThreshold={0.4}
          renderItem={({ item }) => (
            <DesktopItemCard
              item={item}
              isMine={Boolean(me?.username && item.author?.username && me.username.toLowerCase() === item.author.username.toLowerCase())}
              onEdit={() => router.push(`/publicar?edit=${encodeURIComponent(item.id)}` as never)}
              onPress={() =>
                router.push({
                  pathname: "/item/[id]",
                  params: { id: item.id },
                })
              }
              style={{ width: cardWidth }}
            />
          )}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  appRedirect: {
    flex: 1,
    justifyContent: "center",
  },
  gridRow: {
    gap: 12,
    marginBottom: 18,
  },
});

const m = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    gap: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  brandIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.verde,
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: {
    fontFamily: fonts.title,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: "300",
    color: colors.negro,
  },
  brandPill: {
    backgroundColor: colors.negro,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 3,
  },
  brandPillText: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 9,
    letterSpacing: 0.5,
    color: colors.blanco,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  outlineButton: {
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.negro,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    maxWidth: 110,
  },
  outlineButtonText: {
    fontFamily: fonts.main,
    fontWeight: "600",
    fontSize: 13,
    color: colors.negro,
    flexShrink: 1,
  },
  publishButton: {
    height: 36,
    borderRadius: 999,
    backgroundColor: colors.verde,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  publishButtonText: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 13,
    color: colors.negro,
  },
  pressed: {
    opacity: 0.7,
  },
  search: {
    height: 42,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.gris2,
    backgroundColor: colors.blanco,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchFocused: {
    borderColor: colors.negro,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.main,
    fontSize: 15,
    color: colors.negro,
    paddingVertical: 0,
    outlineStyle: "none",
  } as object,
  clearSearch: {
    padding: 2,
  },
  tabsRow: {
    alignItems: "center",
    gap: 18,
    paddingVertical: 4,
    paddingRight: 8,
  },
  tab: {
    paddingVertical: 8,
  },
  tabText: {
    fontFamily: fonts.main,
    fontSize: 14,
    color: colors.gris5,
  },
  tabTextActive: {
    color: colors.negro,
    fontWeight: "700",
  },
  sortButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingVertical: 8,
  },
  sortText: {
    fontFamily: fonts.main,
    fontSize: 13,
    color: colors.gris4,
  },
  list: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingBottom: 96,
    flexGrow: 1,
  },
  results: {
    ...typography.caption,
    color: colors.gris4,
    paddingBottom: 10,
  },
  emptyWrap: {
    paddingVertical: 40,
  },
  karmaScroll: {
    paddingBottom: 96,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
    flexGrow: 1,
  },
  karmaWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
});

const desktopStyles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.blanco,
  },
  list: {
    width: "100%",
    maxWidth: desktop.maxWidth,
    alignSelf: "center",
    paddingHorizontal: desktop.pagePadding,
    paddingTop: 24,
    paddingBottom: 56,
    flexGrow: 1,
  },
  results: {
    ...typography.caption,
    color: colors.gris4,
    paddingBottom: 12,
  },
  emptyWrap: {
    paddingVertical: 48,
  },
});
