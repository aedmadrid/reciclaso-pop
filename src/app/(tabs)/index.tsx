import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Button } from "../../components/Button";
import { EmptyState } from "../../components/EmptyState";
import { ItemCard } from "../../components/ItemCard";
import { LoginCard } from "../../components/LoginCard";
import { PageTitle } from "../../components/PageTitle";
import { Screen } from "../../components/Screen";
import { Spinner } from "../../components/Spinner";
import { getFeed, messageForError } from "../../lib/api";
import { getInitialSession } from "../../lib/ssrSession";
import type { Item } from "../../lib/types";
import { useSession } from "../../store/session";
import { colors, space, typography } from "../../theme/tokens";

const PAGE_LIMIT = 20;

export default function FeedScreen() {
  const router = useRouter();
  const { me } = useSession();
  const initialSession = getInitialSession();
  const viewer = me ?? initialSession;
  const viewerName = viewer?.username ? `@${viewer.username}` : null;

  const [items, setItems] = useState<Item[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generation = useRef(0);

  const load = useCallback(async (mode: "initial" | "refresh") => {
    const id = ++generation.current;
    if (mode === "initial") setInitialLoading(true);
    else setRefreshing(true);
    setError(null);

    try {
      const page = await getFeed(null, PAGE_LIMIT);
      if (id !== generation.current) return;
      setItems(page.items);
      setNextCursor(page.nextCursor);
    } catch (loadError) {
      if (id === generation.current) setError(messageForError(loadError));
    } finally {
      if (id === generation.current) {
        setInitialLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  // La respuesta del feed cambia con la sesión (aparece o no el autor).
  useEffect(() => {
    void load("initial");
  }, [load, me?.sub]);

  const loadMore = useCallback(async () => {
    if (initialLoading || refreshing || loadingMore || !nextCursor) return;

    const id = generation.current;
    setLoadingMore(true);
    try {
      const page = await getFeed(nextCursor, PAGE_LIMIT);
      if (id !== generation.current) return;
      setItems((previous) => {
        const seen = new Set(previous.map((item) => item.id));
        return [
          ...previous,
          ...page.items.filter((item) => !seen.has(item.id)),
        ];
      });
      setNextCursor(page.nextCursor);
    } catch (loadError) {
      if (id === generation.current) setError(messageForError(loadError));
    } finally {
      if (id === generation.current) setLoadingMore(false);
    }
  }, [initialLoading, loadingMore, nextCursor, refreshing]);

  const refresh = useCallback(() => {
    void load("refresh");
  }, [load]);

  const header = (
    <View style={styles.header}>
      <PageTitle
        subtitle={
          viewerName
            ? `Sesión de ${viewerName}. Materiales que la gente regala.`
            : "Explora materiales. Entra con VerificASO para ver quién los regala."
        }
        title="Feed"
      />
      <View style={styles.actions}>
        <Button
          label="Publicar algo"
          onPress={() => router.navigate("/publicar")}
        />
        <Button
          label="Refrescar"
          loading={refreshing}
          onPress={refresh}
          variant="ghost"
        />
      </View>
      {!viewer ? (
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
        viewer ? (
          <Button
            label="Publicar algo"
            onPress={() => router.navigate("/publicar")}
          />
        ) : undefined
      }
      description="Cuando alguien regale material aparecerá aquí."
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

const styles = StyleSheet.create({
  list: {
    paddingBottom: space.xl,
    flexGrow: 1,
  },
  header: {
    gap: space.sm,
    marginBottom: space.md,
  },
  actions: {
    paddingHorizontal: space.md,
    gap: space.sm,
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
