import { useCallback, useEffect, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { ApiError, deleteItem, messageForError } from "../../lib/api";
import { isAppMode } from "../../lib/appMode";
import { openInAppOr, postNativeMessage } from "../../lib/nativeLink";
import { confirmAction } from "../../lib/confirm";
import { useDesktop } from "../../lib/responsive";
import { openPublishDialog } from "../../lib/publishState";
import type { GiftResult, Item } from "../../lib/types";
import { Avatar } from "../../components/Avatar";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { DesktopHeading, DesktopPage } from "../../components/DesktopPage";
import { DesktopItemCard } from "../../components/DesktopItemCard";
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
import { desktop } from "../../theme/desktop";

export default function PerfilScreen() {
  const router = useRouter();
  const { me, status } = useSession();
  const sectionTitle = useTitleStyle("h2");
  const desktopView = useDesktop();
  const appMode = isAppMode();
  const { width } = useWindowDimensions();

  const [giftItem, setGiftItem] = useState<Item | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const remove = useCallback(async (item: Item) => {
    const confirmed = await confirmAction(
      "Borrar reciclaje",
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

  const openGift = useCallback((item: Item) => {
    if (isAppMode()) {
      postNativeMessage({
        type: "reciclaso-gift",
        itemId: item.id,
        title: item.title,
      });
      return;
    }
    setGiftItem(item);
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

  const name = me
    ? me.username
      ? `@${me.username}`
      : me.display_name ?? "Tu cuenta"
    : "Perfil";
  const fullName = me?.display_name?.trim() || name;

  useEffect(() => {
    if (typeof document === "undefined" || !me) return;
    document.title = name;
    return () => {
      document.title = "ReciclASO POP · AEDM";
    };
  }, [me, name]);

  if (!me) {
    const anonymousBody =
      status === "loading" ? (
        <Spinner label="Cargando tu perfil…" padded />
      ) : (
        <LoginCard />
      );

    if (desktopView) {
      return (
        <DesktopPage>
          <View style={styles.dNarrow}>
            <DesktopHeading
              subtitle="Tu perfil y tus reciclajes publicados."
              title="Perfil"
            />
            <View>{anonymousBody}</View>
          </View>
        </DesktopPage>
      );
    }

    return (
      <Screen>
        <PageTitle
          subtitle="Tu perfil y tus reciclajes publicados."
          title="Perfil"
        />
        <View style={styles.body}>{anonymousBody}</View>
      </Screen>
    );
  }

  const openItem = (itemId: string) => {
    if (typeof window !== "undefined" && isAppMode()) {
      const bridge = new URLSearchParams(window.location.search).get("bridge");
      const rn = (
        window as unknown as {
          ReactNativeWebView?: { postMessage?: (data: string) => void };
        }
      ).ReactNativeWebView;
      if (bridge === "profile" && rn?.postMessage) {
        rn.postMessage(JSON.stringify({ type: "reciclaso-open-item", id: itemId }));
        return;
      }
    }
    router.push({ pathname: "/item/[id]", params: { id: itemId } });
  };

  const giftSheet = (
    <GiftSheet
      item={giftItem}
      onClose={() => setGiftItem(null)}
      onGifted={(result) => {
        void gifted(result);
      }}
      visible={giftItem !== null}
    />
  );

  const itemFooter = (item: Item) =>
    item.status === "disponible" ? (
      <View style={styles.itemActions}>
        <Button
          icon={
            <MaterialIcons
              color={colors.negro}
              name="card-giftcard"
              size={18}
            />
          }
          label="Entregar"
          onPress={() => openGift(item)}
          style={styles.cardAction}
        />
        <Button
          label="Borrar"
          loading={busyId === item.id}
          onPress={() => {
            void remove(item);
          }}
          style={styles.cardAction}
          textStyle={styles.danger}
          variant="ghost"
        />
      </View>
    ) : item.status === "regalado" ? (
      <Text style={styles.gifted}>Este reciclaje ya está entregado.</Text>
    ) : null;

  if (desktopView) {
    const available = Math.max(
      260,
      Math.min(width, desktop.maxWidth) -
        desktop.pagePadding * 2 -
        300 -
        24,
    );
    const gap = 20;
    const columns = available >= 780 ? 3 : available >= 500 ? 2 : 1;
    const cardWidth = Math.floor((available - gap * (columns - 1)) / columns);

    return (
      <DesktopPage>
        <DesktopHeading
          subtitle="Tu karma y los reciclajes que has publicado."
          title="Mi perfil"
        />
        <View style={styles.dColumns}>
          <View style={styles.dSidebar}>
            <Card style={styles.dCard}>
              <View style={styles.identity}>
                <Avatar
                  label={name}
                  size={64}
                  uri={me.avatar_url ?? undefined}
                />
                <View style={styles.identityText}>
                  <Text style={styles.name}>{fullName}</Text>
                  {me.display_name?.trim() && me.username ? (
                    <Text style={styles.displayName}>{name}</Text>
                  ) : null}
                  {!me.username ? (
                    <Badge label="Sin @usuario" tone="neutro" />
                  ) : null}
                </View>
              </View>
            </Card>

            <KarmaBlock karma={me.karma} style={styles.dCard} />

            {me.username ? (
              <Button
                label="Ver mi perfil público"
                onPress={() =>
                  openInAppOr(
                    `/persona/${encodeURIComponent(me.username as string)}`,
                    () =>
                      router.push({
                        pathname: "/persona/[username]",
                        params: { username: me.username as string },
                      }),
                  )
                }
                style={styles.dPill}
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
                style={styles.dPill}
                variant="ghost"
              />
            ) : null}
          </View>

          <View style={styles.dMain}>
            <View style={styles.sectionHeader}>
              <Text style={styles.dSectionTitle}>Mis reciclajes</Text>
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
                  appMode ? undefined : (
                    <Button
                      label="Publicar algo"
                      onPress={() => openPublishDialog()}
                    />
                  )
                }
                description="Lo que publiques aparecerá aquí con las opciones de marcar como entregado o borrar."
                title="Todavía no has publicado nada"
              />
            ) : (
              <View style={styles.dGrid}>
                {me.items.map((item) => (
                  <DesktopItemCard
                    key={item.id}
                    footer={itemFooter(item)}
                    item={item}
                    onPress={() => openItem(item.id)}
                    showAuthor={false}
                    style={{ width: cardWidth }}
                  />
                ))}
              </View>
            )}
          </View>
        </View>
        {giftSheet}
      </DesktopPage>
    );
  }

  return (
    <Screen>
      <PageTitle subtitle="Tu karma y los reciclajes que has publicado." title="Perfil" />

      <View style={styles.body}>
        <Card>
          <View style={styles.identity}>
            <Avatar label={name} size={56} uri={me.avatar_url ?? undefined} />
            <View style={styles.identityText}>
              <Text style={styles.name}>{fullName}</Text>
              {me.display_name?.trim() && me.username ? (
                <Text style={styles.displayName}>{name}</Text>
              ) : null}
              {!me.username ? (
                <Badge label="Sin @usuario" tone="neutro" />
              ) : null}
            </View>
          </View>
        </Card>

        <KarmaBlock karma={me.karma} style={styles.dCard} />

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, sectionTitle]}>
            Mis reciclajes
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
              appMode ? undefined : (
                <Button
                  label="Publicar algo"
                  onPress={() => openPublishDialog()}
                />
              )
            }
            description="Lo que publiques aparecerá aquí con las opciones de marcar como entregado o borrar."
            title="Todavía no has publicado nada"
          />
        ) : (
          <View style={styles.list}>
            {me.items.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                onPress={() => openItem(item.id)}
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
                        label="Entregar"
                        onPress={() => openGift(item)}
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
                      Este reciclaje ya está entregado.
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
              openInAppOr(
                `/persona/${encodeURIComponent(me.username as string)}`,
                () =>
                  router.push({
                    pathname: "/persona/[username]",
                    params: { username: me.username as string },
                  }),
              )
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

      {giftSheet}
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
    flex: 1,
    minWidth: 0,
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
  dNarrow: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    gap: 20,
  },
  dColumns: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 24,
  },
  dSidebar: {
    width: 300,
    gap: 14,
  },
  dCard: {
    borderRadius: 12,
  },
  dPill: {
    borderRadius: 999,
  },
  dMain: {
    flex: 1,
    minWidth: 0,
    gap: 16,
  },
  dSectionTitle: {
    fontFamily: typography.bodyStrong.fontFamily,
    fontWeight: "700",
    fontSize: 20,
    lineHeight: 26,
    color: colors.negro,
  },
  dGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 20,
  },
  cardAction: {
    flex: 1,
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
});
