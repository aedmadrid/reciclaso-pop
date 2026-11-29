import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Avatar } from "../../components/Avatar";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { EmptyState } from "../../components/EmptyState";
import { GiftSheet } from "../../components/GiftSheet";
import { PageTitle } from "../../components/PageTitle";
import { PhotoCarousel } from "../../components/PhotoCarousel";
import { Screen } from "../../components/Screen";
import { Spinner } from "../../components/Spinner";
import {
  ApiError,
  deleteItem,
  getItem,
  messageForError,
} from "../../lib/api";
import { confirmAction } from "../../lib/confirm";
import type { GiftResult, Item } from "../../lib/types";
import { refreshSession, useSession } from "../../store/session";
import { colors, space, typography } from "../../theme/tokens";

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default function ItemScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = firstParam(params.id);
  const { me } = useSession();

  const [item, setItem] = useState<Item | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);

  const load = useCallback(async () => {
    if (!id) {
      setError("Este material no existe.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      setItem(await getItem(id));
    } catch (loadError) {
      setError(messageForError(loadError));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load, me?.sub]);

  const isMine = Boolean(
    item && me?.items.some((mine) => mine.id === item.id),
  );

  const remove = useCallback(async () => {
    if (!item) return;

    const confirmed = await confirmAction(
      "Borrar material",
      `Vas a borrar «${item.title}». Dejará de aparecer en el feed.`,
      "Borrar",
    );
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    try {
      await deleteItem(item.id);
      await refreshSession().catch(() => undefined);
      router.replace("/");
    } catch (deleteError) {
      setError(messageForError(deleteError));
      if (deleteError instanceof ApiError && deleteError.status === 401) {
        await refreshSession().catch(() => undefined);
      }
    } finally {
      setBusy(false);
    }
  }, [item, router]);

  const gifted = useCallback(
    async (_result: GiftResult) => {
      setGiftOpen(false);
      await load();
      await refreshSession().catch(() => undefined);
    },
    [load],
  );

  const author = item?.author;
  const authorName =
    author?.username !== null && author?.username !== undefined
      ? `@${author.username}`
      : author?.display_name ?? null;

  return (
    <Screen>
      <PageTitle
        subtitle="Ficha del material"
        title={item?.title ?? "Material"}
      />

      <View style={styles.body}>
        <Button
          icon={
            <MaterialIcons color={colors.gris5} name="arrow-back" size={22} />
          }
          label="Volver al feed"
          onPress={() => router.navigate("/")}
          variant="ghost"
        />

        {loading ? <Spinner label="Cargando material…" padded /> : null}

        {!loading && error && !item ? (
          <EmptyState
            action={<Button label="Reintentar" onPress={() => void load()} />}
            description={error}
            title="No se pudo cargar el material"
          />
        ) : null}

        {item ? (
          <>
            <PhotoCarousel photos={item.photos} title={item.title} />

            <View style={styles.statusRow}>
              <Badge
                label={item.status === "regalado" ? "Regalado" : "Disponible"}
                tone={item.status === "regalado" ? "neutro" : "verde"}
              />
            </View>

            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.description}>{item.description}</Text>

            {authorName ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => {
                  if (author?.username) {
                    router.push({
                      pathname: "/persona/[username]",
                      params: { username: author.username },
                    });
                  }
                }}
                style={styles.author}
              >
                <Avatar
                  label={authorName}
                  size={32}
                  uri={author?.avatar_url ?? undefined}
                />
                <Text style={styles.authorName}>{authorName}</Text>
              </Pressable>
            ) : (
              <Card>
                <Text style={styles.anonymous}>
                  Entra con VerificASO para ver quién regala este material.
                </Text>
              </Card>
            )}

            {error ? (
              <Text accessibilityLiveRegion="polite" style={styles.error}>
                {error}
              </Text>
            ) : null}

            {isMine && item.status === "disponible" ? (
              <View style={styles.actions}>
                <Button
                  disabled={busy}
                  icon={
                    <MaterialIcons
                      color={colors.negro}
                      name="card-giftcard"
                      size={22}
                    />
                  }
                  label="Regalar"
                  onPress={() => setGiftOpen(true)}
                  style={styles.flex}
                />
                <Button
                  disabled={busy}
                  icon={
                    <MaterialIcons
                      color={colors.gris5}
                      name="delete-outline"
                      size={22}
                    />
                  }
                  label="Borrar"
                  loading={busy}
                  onPress={() => {
                    void remove();
                  }}
                  style={styles.flex}
                  textStyle={styles.danger}
                  variant="ghost"
                />
              </View>
            ) : null}
          </>
        ) : null}
      </View>

      <GiftSheet
        item={giftOpen ? item : null}
        onClose={() => setGiftOpen(false)}
        onGifted={(result) => {
          void gifted(result);
        }}
        visible={giftOpen}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: space.md,
    paddingTop: space.xs,
    paddingBottom: space.xl,
    gap: space.md,
  },
  statusRow: {
    flexDirection: "row",
  },
  title: {
    ...typography.h2,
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
    ...typography.bodyStrong,
    color: colors.negro,
  },
  anonymous: {
    ...typography.body,
    color: colors.gris5,
  },
  actions: {
    flexDirection: "row",
    gap: space.sm,
  },
  flex: {
    flex: 1,
  },
  danger: {
    color: colors.rojo,
  },
  error: {
    ...typography.caption,
    color: colors.rojo,
  },
});
