import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Avatar } from "../../components/Avatar";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { DesktopHeading, DesktopPage } from "../../components/DesktopPage";
import { DesktopItemCard } from "../../components/DesktopItemCard";
import { EmptyState } from "../../components/EmptyState";
import { ItemCard } from "../../components/ItemCard";
import { KarmaBlock } from "../../components/KarmaBlock";
import { PageTitle } from "../../components/PageTitle";
import { Screen } from "../../components/Screen";
import { ShareButton, siteUrl } from "../../components/ShareButton";
import { Spinner } from "../../components/Spinner";
import { getPerson, messageForError } from "../../lib/api";
import { useDesktop } from "../../lib/responsive";
import type { Person } from "../../lib/types";
import { useSession } from "../../store/session";
import { colors, fonts, space, typography } from "../../theme/tokens";
import { desktop } from "../../theme/desktop";

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default function PersonaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ username?: string | string[] }>();
  const username = firstParam(params.username);
  const { me } = useSession();
  const desktopView = useDesktop();
  const { width } = useWindowDimensions();

  const [person, setPerson] = useState<Person | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!username) {
      setError("No existe ese usuario.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      setPerson(await getPerson(username));
    } catch (loadError) {
      setError(messageForError(loadError));
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    void load();
  }, [load, me?.sub]);

  const name = person?.username ? `@${person.username}` : `@${username}`;
  const fullName = person?.display_name?.trim() || name;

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
        <View style={d.topRow}>
          <PressableBack onPress={() => router.navigate("/")} />
        </View>
        {loading ? <Spinner label="Cargando perfil…" padded /> : null}
        {!loading && error ? (
          <EmptyState
            action={<Button label="Reintentar" onPress={() => void load()} />}
            description={error}
            title="No se pudo cargar el perfil"
          />
        ) : null}
        {person ? (
          <View style={d.columns}>
            <View style={d.sidebar}>
              <Card style={d.card}>
                <View style={d.identity}>
                  <Avatar
                    label={name}
                    round
                    size={64}
                    uri={person.avatar_url ?? undefined}
                  />
                  <View style={d.identityText}>
                    <Text style={d.name}>{fullName}</Text>
                    {person.display_name?.trim() ? (
                      <Text style={d.displayName}>{name}</Text>
                    ) : null}
                    {person.isMe ? <Badge label="Eres tú" tone="verde" /> : null}
                  </View>
                  <ShareButton
                    iconOnly
                    label="Compartir perfil"
                    title={`${fullName} en ReciclASO POP`}
                    url={siteUrl(`/persona/${person.username ?? username}`)}
                  />
                </View>
              </Card>
              <KarmaBlock karma={person.karma} style={d.card} />
            </View>

            <View style={d.main}>
              <View style={d.sectionHeader}>
                <Text style={d.sectionTitle}>Materiales publicados</Text>
                <Badge label={`${person.items.length}`} tone="neutro" />
              </View>
              {person.items.length === 0 ? (
                <EmptyState
                  description="Cuando publique material aparecerá aquí."
                  title="Todavía no ha publicado nada"
                />
              ) : (
                <View style={d.grid}>
                  {person.items.map((item) => (
                    <DesktopItemCard
                      key={item.id}
                      item={item}
                      onPress={() =>
                        router.push({
                          pathname: "/item/[id]",
                          params: { id: item.id },
                        })
                      }
                      showAuthor={false}
                      style={{ width: cardWidth }}
                    />
                  ))}
                </View>
              )}
            </View>
          </View>
        ) : null}
      </DesktopPage>
    );
  }

  return (
    <Screen>
      <PageTitle subtitle="Perfil público" title={name} />

      <View style={styles.body}>
        <Button
          icon={
            <MaterialIcons color={colors.gris5} name="arrow-back" size={22} />
          }
          label="Volver al feed"
          onPress={() => router.navigate("/")}
          variant="ghost"
        />

        {loading ? <Spinner label="Cargando perfil…" padded /> : null}

        {!loading && error ? (
          <EmptyState
            action={<Button label="Reintentar" onPress={() => void load()} />}
            description={error}
            title="No se pudo cargar el perfil"
          />
        ) : null}

        {person ? (
          <>
            <Card>
              <View style={styles.identity}>
                <Avatar
                  label={name}
                  size={56}
                  uri={person.avatar_url ?? undefined}
                />
                <View style={styles.identityText}>
                  <Text style={styles.name}>{fullName}</Text>
                  {person.display_name?.trim() ? (
                    <Text style={styles.displayName}>{name}</Text>
                  ) : null}
                  {person.isMe ? (
                    <Badge label="Eres tú" tone="verde" />
                  ) : null}
                </View>
                <ShareButton
                  iconOnly
                  label="Compartir perfil"
                  title={`${fullName} en ReciclASO POP`}
                  url={siteUrl(`/persona/${person.username ?? username}`)}
                />
              </View>
            </Card>

            <KarmaBlock karma={person.karma} style={d.card} />

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Materiales publicados</Text>
              <Badge label={`${person.items.length}`} tone="neutro" />
            </View>

            {person.items.length === 0 ? (
              <EmptyState
                description="Cuando publique material aparecerá aquí."
                title="Todavía no ha publicado nada"
              />
            ) : (
              <View style={styles.list}>
                {person.items.map((item) => (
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
                  />
                ))}
              </View>
            )}
          </>
        ) : null}
      </View>
    </Screen>
  );
}

function PressableBack({ onPress }: { onPress: () => void }) {
  return (
    <Button
      icon={<MaterialIcons color={colors.gris5} name="arrow-back" size={20} />}
      label="Volver al feed"
      onPress={onPress}
      style={briefStyle}
      variant="ghost"
    />
  );
}

const briefStyle = {
  alignSelf: "flex-start" as const,
  minHeight: 40,
  paddingVertical: 8,
  paddingHorizontal: 14,
  borderRadius: 999,
};

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: space.md,
    paddingTop: space.xs,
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
    ...typography.bodyStrong,
    color: colors.negro,
  },
  list: {
    gap: space.md,
  },
});

const d = StyleSheet.create({
  topRow: {
    flexDirection: "row",
  },
  columns: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 24,
  },
  sidebar: {
    width: 300,
    gap: 14,
  },
  card: {
    borderRadius: 12,
  },
  main: {
    flex: 1,
    minWidth: 0,
    gap: 16,
  },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  identityText: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  name: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 17,
    color: colors.negro,
  },
  displayName: {
    fontFamily: fonts.main,
    fontSize: 13,
    color: colors.gris4,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 20,
    lineHeight: 26,
    color: colors.negro,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 20,
  },
});
