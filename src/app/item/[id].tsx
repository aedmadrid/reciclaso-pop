import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Avatar } from "../../components/Avatar";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ContactButton } from "../../components/ContactButton";
import { DesktopPage } from "../../components/DesktopPage";
import { DesktopPhotoGallery } from "../../components/DesktopPhotoGallery";
import { ShareButton, siteUrl } from "../../components/ShareButton";
import { EmptyState } from "../../components/EmptyState";
import { GiftSheet } from "../../components/GiftSheet";
import { ItemSkeleton } from "../../components/ItemSkeleton";
import { PageTitle } from "../../components/PageTitle";
import { PhotoCarousel } from "../../components/PhotoCarousel";
import { Screen } from "../../components/Screen";
import {
  ApiError,
  deleteItem,
  dismissReports,
  getItem,
  messageForError,
  reportItem,
  retireItem,
} from "../../lib/api";
import { isAppMode } from "../../lib/appMode";
import { openInAppOr, postNativeMessage } from "../../lib/nativeLink";
import { confirmAction } from "../../lib/confirm";
import { useDesktop } from "../../lib/responsive";
import { relativeTime } from "../../lib/time";
import type { GiftResult, Item } from "../../lib/types";
import { refreshSession, startLogin, useSession } from "../../store/session";
import { colors, fonts, space, typography } from "../../theme/tokens";
import { desktop } from "../../theme/desktop";

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default function ItemScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = firstParam(params.id);
  const { me } = useSession();
  const desktopView = useDesktop();

  const [item, setItem] = useState<Item | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [reported, setReported] = useState(false);
  const [retireBusy, setRetireBusy] = useState(false);
  const [dismissBusy, setDismissBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) {
      setError("Este reciclaje no existe.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setReported(false);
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
      "Borrar reciclaje",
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

  const openGift = useCallback(() => {
    if (!item) return;
    if (isAppMode()) {
      postNativeMessage({
        type: "reciclaso-gift",
        itemId: item.id,
        title: item.title,
      });
      return;
    }
    setGiftOpen(true);
  }, [item]);

  const author = item?.author;
  const authorName =
    author?.username !== null && author?.username !== undefined
      ? `@${author.username}`
      : author?.display_name ?? null;
  const authorUsername = author?.username ?? null;
  const canContact = Boolean(
    me &&
      !isMine &&
      authorUsername &&
      item &&
      item.status === "disponible",
  );

  const report = useCallback(async () => {
    if (!item) return;
    const confirmed = await confirmAction(
      "Reportar reciclaje",
      `¿Reportar «${item.title}»? Lo revisará un administrador.`,
      "Reportar",
    );
    if (!confirmed) return;
    setReportBusy(true);
    setError(null);
    try {
      await reportItem(item.id);
      setReported(true);
    } catch (reportError) {
      setError(messageForError(reportError));
    } finally {
      setReportBusy(false);
    }
  }, [item]);

  const retire = useCallback(async () => {
    if (!item) return;
    const confirmed = await confirmAction(
      "Retirar producto",
      `Vas a retirar «${item.title}». Dejará de aparecer en el feed.`,
      "Retirar",
    );
    if (!confirmed) return;
    setRetireBusy(true);
    setError(null);
    try {
      await retireItem(item.id);
      await refreshSession().catch(() => undefined);
      router.navigate("/");
    } catch (retireError) {
      setError(messageForError(retireError));
    } finally {
      setRetireBusy(false);
    }
  }, [item, router]);

  const dismissItemReports = useCallback(async () => {
    if (!item) return;
    const confirmed = await confirmAction(
      "Quitar reportes",
      `Se borrarán los ${item.reports_count ?? 0} reportes de «${item.title}».`,
      "Quitar reportes",
    );
    if (!confirmed) return;
    setDismissBusy(true);
    setError(null);
    try {
      await dismissReports(item.id);
      await load();
    } catch (dismissError) {
      setError(messageForError(dismissError));
    } finally {
      setDismissBusy(false);
    }
  }, [item, load]);

  const moderationActions = item ? (
    <>
      {me?.is_admin && (item.reports_count ?? 0) > 0 ? (
        <>
          <Text style={d.muted}>
            Reportes recibidos: {item.reports_count}
          </Text>
          <Button
            disabled={dismissBusy}
            icon={
              <MaterialIcons
                color={colors.gris5}
                name="flag"
                size={20}
              />
            }
            label="Quitar reportes"
            loading={dismissBusy}
            onPress={() => {
              void dismissItemReports();
            }}
            style={d.pillButton}
            textStyle={d.reportText}
            variant="ghost"
          />
          <Button
            disabled={retireBusy}
            icon={
              <MaterialIcons
                color={colors.rojo}
                name="delete-outline"
                size={20}
              />
            }
            label="Retirar producto"
            loading={retireBusy}
            onPress={() => {
              void retire();
            }}
            style={d.pillButton}
            textStyle={d.danger}
            variant="ghost"
          />
        </>
      ) : null}
      {me && !isMine ? (
        <Button
          disabled={reportBusy || reported}
          label={reported ? "Reportado" : "Reportar"}
          loading={reportBusy}
          onPress={() => {
            void report();
          }}
          style={d.pillButton}
          textStyle={d.reportText}
          variant="ghost"
        />
      ) : null}
    </>
  ) : null;

  const giftSheet = (
    <GiftSheet
      item={giftOpen ? item : null}
      onClose={() => setGiftOpen(false)}
      onGifted={(result) => {
        void gifted(result);
      }}
      visible={giftOpen}
    />
  );

  if (desktopView) {
    return (
      <DesktopPage>
        <View style={d.topRow}>
          <Button
            icon={
              <MaterialIcons
                color={colors.gris5}
                name="arrow-back"
                size={20}
              />
            }
            label="Volver"
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.navigate("/");
            }}
            style={d.backButton}
            variant="ghost"
          />
        </View>

        {loading ? <ItemSkeleton desktopView /> : null}

        {!loading && error && !item ? (
          <EmptyState
            action={<Button label="Reintentar" onPress={() => void load()} />}
            description={error}
            title="No se pudo cargar el reciclaje"
          />
        ) : null}

        {item ? (
          <View style={d.columns}>
            <View style={d.left}>
              <DesktopPhotoGallery
                itemId={item.id}
                photos={item.photos}
                shareUrl={siteUrl(`/item/${item.id}`)}
                title={item.title}
                isMine={isMine}
                onEdit={() => router.push(`/publicar?edit=${encodeURIComponent(item.id)}` as never)}
              />
            </View>

            <View style={d.right}>
              <View style={d.card}>
                <Text style={d.title}>{item.title}</Text>
                <Text style={d.price}>
                  {item.status === "regalado" ? "Ya entregado" : "Disponible"}
                </Text>

                <View style={d.statsRow}>
                  <View style={d.statItem}>
                    <MaterialIcons
                      color={colors.gris4}
                      name="visibility"
                      size={16}
                    />
                    <Text style={d.statText}>
                      {item.views_count ?? 0}{" "}
                      {(item.views_count ?? 0) === 1 ? "visita" : "visitas"}
                    </Text>
                  </View>
                  <View style={d.statItem}>
                    <MaterialIcons
                      color={colors.gris4}
                      name="favorite-border"
                      size={16}
                    />
                    <Text style={d.statText}>
                      {item.favorites_count ?? 0}{" "}
                      {(item.favorites_count ?? 0) === 1 ? "fav" : "favs"}
                    </Text>
                  </View>
                </View>

                {error ? (
                  <Text accessibilityLiveRegion="polite" style={d.error}>
                    {error}
                  </Text>
                ) : null}

                {isMine && item.status === "disponible" ? (
                  <View style={d.actions}>
                    <Button
                      disabled={busy}
                      icon={
                        <MaterialIcons
                          color={colors.negro}
                          name="card-giftcard"
                          size={22}
                        />
                      }
                      label="Entregar"
                      onPress={openGift}
                      style={d.pillButton}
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
                      style={d.pillButton}
                      textStyle={d.danger}
                      variant="ghost"
                    />
                  </View>
                ) : null}

                {canContact && authorUsername ? (
                  <ContactButton
                    itemUrl={siteUrl(`/item/${item.id}`)}
                    username={authorUsername}
                  />
                ) : null}

                {moderationActions}

                {!me ? (
                  <Button
                    icon={
                      <MaterialIcons
                        color={colors.negro}
                        name="login"
                        size={20}
                      />
                    }
                    label="Entrar con VerificASO"
                    onPress={() => startLogin()}
                    style={d.pillButton}
                  />
                ) : null}

                {me &&
                !isMine &&
                item.status === "disponible" &&
                !authorUsername ? (
                  <Text style={d.muted}>
                    Este perfil no tiene @usuario para abrir el chat.
                  </Text>
                ) : null}

                {item.status === "regalado" ? (
                  <Text style={d.muted}>
                    Este reciclaje ya está entregado.
                  </Text>
                ) : null}
              </View>

              <View style={d.authorCard}>
                {authorName ? (
                  <>
                    <Avatar
                      label={authorName}
                      round
                      size={44}
                      uri={author?.avatar_url ?? undefined}
                    />
                    <View style={d.authorText}>
                      <Text style={d.authorName}>{authorName}</Text>
                      {author?.display_name && author.username ? (
                        <Text style={d.authorMeta}>
                          {author.display_name}
                        </Text>
                      ) : null}
                    </View>
                    {author?.username ? (
                      <Button
                        label="Ver perfil público"
                        onPress={() =>
                          openInAppOr(
                            `/persona/${encodeURIComponent(author.username as string)}`,
                            () =>
                              router.push({
                                pathname: "/persona/[username]",
                                params: { username: author.username as string },
                              }),
                          )
                        }
                        style={d.profileButton}
                        textStyle={d.profileButtonText}
                        variant="ghost"
                      />
                    ) : null}
                  </>
                ) : (
                  <View style={d.anonymousBlock}>
                    <Text style={d.anonymous}>
                      Entra con VerificASO para ver quién publica este
                      reciclaje.
                    </Text>
                  </View>
                )}
              </View>

              <View style={d.infoCard}>
                <View style={d.infoRow}>
                  <MaterialIcons
                    color={colors.negro}
                    name="volunteer-activism"
                    size={22}
                  />
                  <View style={d.infoText}>
                    <Text style={d.infoTitle}>Karma al entregar</Text>
                    <Text style={d.infoDesc}>
                      Quien lo entrega suma +1 karma.
                    </Text>
                  </View>
                </View>
                <View style={d.infoRow}>
                  <MaterialIcons
                    color={colors.negro}
                    name="favorite-border"
                    size={22}
                  />
                  <View style={d.infoText}>
                    <Text style={d.infoTitle}>Karma al recibirlo</Text>
                    <Text style={d.infoDesc}>
                      Quien lo recibe resta 1 karma.
                    </Text>
                  </View>
                </View>
              </View>

              <View style={d.descriptionBlock}>
                <Text style={d.sectionTitle}>Descripción</Text>
                <Text style={d.description}>{item.description}</Text>
                <Text style={d.published}>
                  Publicado {relativeTime(item.created_at)}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        {giftSheet}
      </DesktopPage>
    );
  }

  const backButton = (
    <Button
      icon={
        <MaterialIcons color={colors.gris5} name="arrow-back" size={20} />
      }
      label="Volver"
      onPress={() => {
        if (router.canGoBack()) router.back();
        else router.navigate("/");
      }}
      style={d.backButton}
      variant="ghost"
    />
  );

  return (
    <Screen>
      <View style={m.page}>
        {isAppMode() ? null : (
          <View style={d.topRow}>{backButton}</View>
        )}

        {loading ? <ItemSkeleton /> : null}

        {!loading && error && !item ? (
          <EmptyState
            action={<Button label="Reintentar" onPress={() => void load()} />}
            description={error}
            title="No se pudo cargar el reciclaje"
          />
        ) : null}

        {item ? (
          <View style={m.columns}>
            <DesktopPhotoGallery
              itemId={item.id}
              photos={item.photos}
              shareUrl={siteUrl(`/item/${item.id}`)}
              title={item.title}
              isMine={isMine}
              onEdit={() => router.push(`/publicar?edit=${encodeURIComponent(item.id)}` as never)}
            />

            <View style={d.card}>
              <Text style={d.title}>{item.title}</Text>
              <Text style={d.price}>
                {item.status === "regalado" ? "Ya entregado" : "Disponible"}
              </Text>

              <View style={d.statsRow}>
                <View style={d.statItem}>
                  <MaterialIcons
                    color={colors.gris4}
                    name="visibility"
                    size={16}
                  />
                  <Text style={d.statText}>
                    {item.views_count ?? 0}{" "}
                    {(item.views_count ?? 0) === 1 ? "visita" : "visitas"}
                  </Text>
                </View>
                <View style={d.statItem}>
                  <MaterialIcons
                    color={colors.gris4}
                    name="favorite-border"
                    size={16}
                  />
                  <Text style={d.statText}>
                    {item.favorites_count ?? 0}{" "}
                    {(item.favorites_count ?? 0) === 1 ? "fav" : "favs"}
                  </Text>
                </View>
              </View>

              {error ? (
                <Text accessibilityLiveRegion="polite" style={d.error}>
                  {error}
                </Text>
              ) : null}

              {isMine && item.status === "disponible" ? (
                <View style={d.actions}>
                  <Button
                    disabled={busy}
                    icon={
                      <MaterialIcons
                        color={colors.negro}
                        name="card-giftcard"
                        size={22}
                      />
                    }
                    label="Entregar"
                    onPress={openGift}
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
                    textStyle={d.danger}
                    variant="ghost"
                  />
                </View>
              ) : null}

              {canContact && authorUsername ? (
                <ContactButton
                  itemUrl={siteUrl(`/item/${item.id}`)}
                  username={authorUsername}
                />
              ) : null}

              {moderationActions}

              {!me ? (
                <Button
                  icon={
                    <MaterialIcons
                      color={colors.negro}
                      name="login"
                      size={20}
                    />
                  }
                  label="Entrar con VerificASO"
                  onPress={() => startLogin()}
                />
              ) : null}

              {me &&
              !isMine &&
              item.status === "disponible" &&
              !authorUsername ? (
                <Text style={d.muted}>
                  Este perfil no tiene @usuario para abrir el chat.
                </Text>
              ) : null}

              {item.status === "regalado" ? (
                <Text style={d.muted}>Este reciclaje ya está entregado.</Text>
              ) : null}
            </View>

            <View style={d.authorCard}>
              {authorName ? (
                <>
                  <Avatar
                    label={authorName}
                    round
                    size={44}
                    uri={author?.avatar_url ?? undefined}
                  />
                  <View style={d.authorText}>
                    <Text style={d.authorName}>{authorName}</Text>
                    {author?.display_name && author.username ? (
                      <Text style={d.authorMeta}>{author.display_name}</Text>
                    ) : null}
                  </View>
                  {author?.username ? (
                    <Button
                      label="Ver perfil público"
                      onPress={() =>
                        openInAppOr(
                          `/persona/${encodeURIComponent(author.username as string)}`,
                          () =>
                            router.push({
                              pathname: "/persona/[username]",
                              params: { username: author.username as string },
                            }),
                        )
                      }
                      style={d.profileButton}
                      textStyle={d.profileButtonText}
                      variant="ghost"
                    />
                  ) : null}
                </>
              ) : (
                <View style={d.anonymousBlock}>
                  <Text style={d.anonymous}>
                    Entra con VerificASO para ver quién publica este reciclaje.
                  </Text>
                </View>
              )}
            </View>

            <View style={d.infoCard}>
              <View style={d.infoRow}>
                <MaterialIcons
                  color={colors.negro}
                  name="volunteer-activism"
                  size={22}
                />
                <View style={d.infoText}>
                  <Text style={d.infoTitle}>Karma al entregar</Text>
                  <Text style={d.infoDesc}>
                    Quien lo entrega suma +1 karma.
                  </Text>
                </View>
              </View>
              <View style={d.infoRow}>
                <MaterialIcons
                  color={colors.negro}
                  name="favorite-border"
                  size={22}
                />
                <View style={d.infoText}>
                  <Text style={d.infoTitle}>Karma al recibirlo</Text>
                  <Text style={d.infoDesc}>
                    Quien lo recibe resta 1 karma.
                  </Text>
                </View>
              </View>
            </View>

            <View style={d.descriptionBlock}>
              <Text style={d.sectionTitle}>Descripción</Text>
              <Text style={d.description}>{item.description}</Text>
              <Text style={d.published}>
                Publicado {relativeTime(item.created_at)}
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      {giftSheet}
    </Screen>
  );
}

const m = StyleSheet.create({
  page: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
    gap: 14,
  },
  columns: {
    gap: 14,
  },
});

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

const d = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  backButton: {
    alignSelf: "flex-start",
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  columns: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 24,
  },
  left: {
    flex: 1.35,
    maxWidth: 680,
    gap: 16,
    minWidth: 0,
  },
  right: {
    flex: 1,
    minWidth: 374,
    gap: 14,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    backgroundColor: colors.gris1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipText: {
    fontFamily: fonts.main,
    fontSize: 14,
    color: colors.negro,
  },
  descriptionBlock: {
    backgroundColor: colors.blanco,
    borderWidth: 1,
    borderColor: desktop.border,
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  sectionTitle: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 18,
    color: colors.negro,
  },
  description: {
    fontFamily: fonts.main,
    fontSize: 15,
    lineHeight: 23,
    color: colors.gris5,
  },
  published: {
    fontFamily: fonts.main,
    fontSize: 13,
    color: colors.gris4,
  },
  card: {
    backgroundColor: colors.blanco,
    borderWidth: 1,
    borderColor: desktop.border,
    borderRadius: 12,
    padding: 20,
    gap: 12,
  },
  statusLine: {
    fontFamily: fonts.main,
    fontSize: 14,
    color: colors.gris4,
  },
  title: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 22,
    lineHeight: 28,
    color: colors.negro,
  },
  price: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 30,
    lineHeight: 36,
    color: colors.negro,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  statText: {
    fontFamily: fonts.main,
    fontSize: 13,
    color: colors.gris4,
  },
  actions: {
    gap: 8,
  },
  pillButton: {
    borderRadius: 999,
  },
  profileButton: {
    borderRadius: 999,
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 14,
    flexShrink: 0,
  },
  profileButtonText: {
    fontSize: 13,
    fontWeight: "600",
  },
  danger: {
    color: colors.rojo,
  },
  reportText: {
    color: colors.gris4,
    fontWeight: "600",
  },
  muted: {
    fontFamily: fonts.main,
    fontSize: 13,
    lineHeight: 18,
    color: colors.gris4,
  },
  error: {
    fontFamily: fonts.main,
    fontSize: 13,
    color: colors.rojo,
  },
  authorCard: {
    backgroundColor: colors.blanco,
    borderWidth: 1,
    borderColor: desktop.border,
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  authorText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  authorName: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 15,
    color: colors.negro,
  },
  authorMeta: {
    fontFamily: fonts.main,
    fontSize: 13,
    color: colors.gris4,
  },
  anonymousBlock: {
    flex: 1,
  },
  anonymous: {
    fontFamily: fonts.main,
    fontSize: 14,
    lineHeight: 20,
    color: colors.gris5,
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
    alignItems: "flex-start",
    gap: 12,
  },
  infoText: {
    flex: 1,
    gap: 2,
  },
  infoTitle: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 14,
    color: colors.negro,
  },
  infoDesc: {
    fontFamily: fonts.main,
    fontSize: 13,
    lineHeight: 18,
    color: colors.gris4,
  },
});
