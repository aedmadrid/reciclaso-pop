import { useCallback, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { ApiError, deleteItem, messageForError } from "../../lib/api";
import { isAppMode } from "../../lib/appMode";
import { confirmAction } from "../../lib/confirm";
import type { GiftResult, Item } from "../../lib/types";
import { Avatar } from "../../components/Avatar";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { EmptyState } from "../../components/EmptyState";
import { GiftSheet } from "../../components/GiftSheet";
import { ItemCard } from "../../components/ItemCard";
import { KarmaBlock } from "../../components/KarmaBlock";
import { LoginCard } from "../../components/LoginCard";
import { PageTitle } from "../../components/PageTitle";
import { Screen } from "../../components/Screen";
import { Spinner } from "../../components/Spinner";
import { logout as clearSession, refreshSession, useSession } from "../../store/session";
import { useTitleStyle } from "../../theme/title";
import { colors, space, typography } from "../../theme/tokens";

export default function PerfilScreen() {
  const router = useRouter();
  const { me, status } = useSession();
  const sectionTitle = useTitleStyle("h2");

  const [giftItem, setGiftItem] = useState<Item | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const remove = useCallback(async (item: Item) => {
    const confirmed = await confirmAction(
      "Borrar material",
      `Vas a borrar «${item.title}». Dejará de aparecer en el feed.`,
      "Borrar",
    );
    if (!confirmed) return;

    setBusyId(item.id);
    setError(null);
    try {
      await deleteItem(item.id);
      await refreshSession();
    } catch (deleteError) {
      setError(messageForError(deleteError));
      if (deleteError instanceof ApiError && deleteError.status === 401) {
        await refreshSession().catch(() => undefined);
      }
    } finally {
      setBusyId(null);
    }
  }, []);

  const gifted = useCallback(async (_result: GiftResult) => {
    setGiftItem(null);
    try {
      await refreshSession();
    } catch (refreshError) {
      setError(messageForError(refreshError));
    }
  }, []);

  const logout = useCallback(async () => {
    const confirmed = await confirmAction(
      "Cerrar sesión",
      "Se cerrará tu sesión de ReciclASO POP en este navegador.",
      "Cerrar sesión",
    );
    if (!confirmed) return;

    setLoggingOut(true);
    clearSession();
    router.replace("/");
  }, [router]);

  if (!me) {
    return (
      <Screen>
        <PageTitle
          subtitle="Tu perfil y tus materiales regalados."
          title="Perfil"
        />
        <View style={styles.body}>
          {status === "loading" ? (
            <Spinner label="Cargando tu perfil…" padded />
          ) : (
            <LoginCard />
          )}
        </View>
      </Screen>
    );
  }

  const name = me.username ? `@${me.username}` : me.display_name ?? "Tu cuenta";

  return (
    <Screen>
      <PageTitle subtitle="Tu karma y los materiales que has publicado." title="Perfil" />

      <View style={styles.body}>
        <Card>
          <View style={styles.identity}>
            <Avatar label={name} size={56} uri={me.avatar_url ?? undefined} />
            <View style={styles.identityText}>
              <Text style={styles.name}>{name}</Text>
              {me.display_name && me.username ? (
                <Text style={styles.displayName}>{me.display_name}</Text>
              ) : null}
              {!me.username ? (
                <Badge label="Sin @usuario" tone="neutro" />
              ) : null}
            </View>
          </View>
        </Card>

        <KarmaBlock karma={me.karma} />

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, sectionTitle]}>
            Mis materiales
          </Text>
          <Badge label={`${me.items.length}`} tone="neutro" />
        </View>

        {error ? (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </Text>
        ) : null}

        {me.items.length === 0 ? (
          <EmptyState
            action={
              <Button
                label="Publicar algo"
                onPress={() => router.navigate("/publicar")}
              />
            }
            description="Lo que publiques aparecerá aquí con las opciones de regalar o borrar."
            title="Todavía no has publicado nada"
          />
        ) : (
          <View style={styles.list}>
            {me.items.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                onPress={() =>
                  router.push({
                    pathname: "/item/[id]",
                    params: { id: item.id },
                  })
                }
                showAuthor={false}
                footer={
                  item.status === "disponible" ? (
                    <View style={styles.itemActions}>
                      <Button
                        icon={
                          <MaterialIcons
                            color={colors.negro}
                            name="card-giftcard"
                            size={22}
                          />
                        }
                        label="Regalar"
                        onPress={() => setGiftItem(item)}
                        style={styles.flex}
                      />
                      <Button
                        icon={
                          <MaterialIcons
                            color={colors.gris5}
                            name="delete-outline"
                            size={22}
                          />
                        }
                        label="Borrar"
                        loading={busyId === item.id}
                        onPress={() => {
                          void remove(item);
                        }}
                        style={styles.flex}
                        textStyle={styles.danger}
                        variant="ghost"
                      />
                    </View>
                  ) : item.status === "regalado" ? (
                    <Text style={styles.gifted}>
                      Este material ya se ha regalado.
                    </Text>
                  ) : null
                }
              />
            ))}
          </View>
        )}

        {me.username ? (
          <Button
            label="Ver mi perfil público"
            onPress={() =>
              router.push({
                pathname: "/persona/[username]",
                params: { username: me.username as string },
              })
            }
            variant="secondary"
          />
        ) : null}

        {!isAppMode() ? (
          <Button
            icon={
              <MaterialIcons color={colors.gris5} name="logout" size={22} />
            }
            label="Cerrar sesión"
            loading={loggingOut}
            onPress={() => {
              void logout();
            }}
            variant="ghost"
          />
        ) : null}
      </View>

      <GiftSheet
        item={giftItem}
        onClose={() => setGiftItem(null)}
        onGifted={(result) => {
          void gifted(result);
        }}
        visible={giftItem !== null}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    paddingBottom: space.xl,
    gap: space.md,
  },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  identityText: {
    flexShrink: 1,
    gap: space.xxs,
  },
  name: {
    ...typography.bodyStrong,
    color: colors.negro,
  },
  displayName: {
    ...typography.caption,
    color: colors.gris4,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  sectionTitle: {
    color: colors.negro,
  },
  list: {
    gap: space.md,
  },
  itemActions: {
    flexDirection: "row",
    gap: space.sm,
  },
  flex: {
    flex: 1,
  },
  danger: {
    color: colors.rojo,
  },
  gifted: {
    ...typography.caption,
    color: colors.gris4,
  },
  error: {
    ...typography.caption,
    color: colors.rojo,
  },
});
