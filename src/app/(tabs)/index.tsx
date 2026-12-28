import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { Button } from "../../components/Button";
import { DesktopHeader } from "../../components/DesktopHeader";
import { DesktopItemCard } from "../../components/DesktopItemCard";
import { EmptyState } from "../../components/EmptyState";
import { ItemCard } from "../../components/ItemCard";
import { LoginCard } from "../../components/LoginCard";
import { PageTitle } from "../../components/PageTitle";
import { Screen } from "../../components/Screen";
import { Spinner } from "../../components/Spinner";
import { feedUi, applyFeedFilters, useFeedUi } from "../../lib/feedState";
import { useFavorites } from "../../lib/favorites";
import { useDesktop } from "../../lib/responsive";
import { useFeedData } from "../../lib/useFeedData";
import { colors, space, typography } from "../../theme/tokens";
import { desktop } from "../../theme/desktop";

export default function FeedScreen() {
  const desktopView = useDesktop();
  if (desktopView) return <DesktopFeed />;
  return <MobileFeed />;
}

function MobileFeed() {
  const router = useRouter();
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
  const viewerName = me?.username ? `@${me.username}` : null;

  const header = (
    <View style={styles.header}>
      <PageTitle
        subtitle={
          viewerName
            ? `Sesión de ${viewerName}. Materiales que la gente comparte.`
            : "Explora materiales. Entra con VerificASO para ver quién los comparte."
        }
        title="Feed"
      />
      {!me ? (
        <View style={styles.guest}>
          <LoginCard />
        </View>
      ) : null}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );

  const empty = initialLoading ? (
    <Spinner label="Cargando materiales…" padded />
  ) : error ? (
    <EmptyState
      action={<Button label="Reintentar" onPress={() => void load("initial")} />}
      description={error}
      title="No se pudo cargar el feed"
    />
  ) : (
    <EmptyState
      action={
        me ? (
          <Button
            label="Publicar algo"
            onPress={() => router.navigate("/publicar")}
          />
        ) : undefined
      }
      description="Cuando alguien publique material aparecerá aquí."
      title="Todavía no hay materiales"
    />
  );

  return (
    <Screen edges={["top", "left", "right"]} scroll={false}>
      <FlatList
        contentContainerStyle={styles.list}
        data={items}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={empty}
        ListFooterComponent={
          loadingMore ? <Spinner label="Cargando más…" padded /> : null
        }
        ListHeaderComponent={header}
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
          <View style={styles.itemWrap}>
            <ItemCard
              item={item}
              onPress={() =>
                router.push({
                  pathname: "/item/[id]",
                  params: { id: item.id },
                })
              }
            />
          </View>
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
    <Spinner label="Cargando materiales…" padded />
  ) : error ? (
    <EmptyState
      action={<Button label="Reintentar" onPress={() => void load("initial")} />}
      description={error}
      title="No se pudo cargar el feed"
    />
  ) : ui.status === "favoritos" && favoriteIds.length === 0 ? (
    <EmptyState
      action={
        <Button label="Ver disponibles" onPress={() => feedUi.reset()} />
      }
      description="Pulsa el corazón de un material para guardarlo aquí."
      title="Todavía no tienes favoritos"
    />
  ) : hasFilter ? (
    <EmptyState
      action={
        <Button label="Limpiar filtros" onPress={() => feedUi.reset()} />
      }
      description="Prueba con otra búsqueda o quita los filtros."
      title="No hay materiales que coincidan"
    />
  ) : (
    <EmptyState
      action={
        me ? (
          <Button
            label="Publicar algo"
            onPress={() => router.navigate("/publicar")}
          />
        ) : undefined
      }
      description="Cuando alguien publique material aparecerá aquí."
      title="Todavía no hay materiales"
    />
  );

  return (
    <View style={desktopStyles.root}>
      <DesktopHeader />
      <FlatList
        columnWrapperStyle={
          columns > 1 ? { gap, marginBottom: 24 } : undefined
        }
        contentContainerStyle={desktopStyles.list}
        data={filtered}
        key={`feed-${columns}`}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={<View style={desktopStyles.emptyWrap}>{empty}</View>}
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
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: space.xl,
    flexGrow: 1,
  },
  header: {
    gap: space.sm,
    marginBottom: space.md,
  },
  error: {
    ...typography.caption,
    color: colors.rojo,
    paddingHorizontal: space.md,
  },
  itemWrap: {
    paddingHorizontal: space.md,
  },
  separator: {
    height: space.md,
  },
  guest: {
    paddingHorizontal: space.md,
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
