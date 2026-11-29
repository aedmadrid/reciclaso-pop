import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Avatar } from "../../components/Avatar";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { EmptyState } from "../../components/EmptyState";
import { ItemCard } from "../../components/ItemCard";
import { KarmaBlock } from "../../components/KarmaBlock";
import { PageTitle } from "../../components/PageTitle";
import { Screen } from "../../components/Screen";
import { Spinner } from "../../components/Spinner";
import { getPerson, messageForError } from "../../lib/api";
import type { Person } from "../../lib/types";
import { useSession } from "../../store/session";
import { colors, space, typography } from "../../theme/tokens";

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default function PersonaScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ username?: string | string[] }>();
  const username = firstParam(params.username);
  const { me } = useSession();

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
                  <Text style={styles.name}>{name}</Text>
                  {person.display_name ? (
                    <Text style={styles.displayName}>
                      {person.display_name}
                    </Text>
                  ) : null}
                  {person.isMe ? (
                    <Badge label="Eres tú" tone="verde" />
                  ) : null}
                </View>
              </View>
            </Card>

            <KarmaBlock karma={person.karma} />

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
