import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Avatar } from "./Avatar";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { Spinner } from "./Spinner";
import { getKarmaTop, messageForError } from "../lib/api";
import type { TopKarmaUser } from "../lib/types";
import { colors, fonts } from "../theme/tokens";
import { desktop } from "../theme/desktop";

/** Lista de escritorio con los usuarios que más karma tienen. */
export function KarmaRanking() {
  const router = useRouter();
  const [users, setUsers] = useState<TopKarmaUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getKarmaTop(20);
      setUsers(result.users);
    } catch (loadError) {
      setError(messageForError(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Spinner label="Cargando ranking de karma…" padded />;

  if (error) {
    return (
      <EmptyState
        action={<Button label="Reintentar" onPress={() => void load()} />}
        description={error}
        title="No se pudo cargar el ranking"
      />
    );
  }

  if (users.length === 0) {
    return (
      <EmptyState
        description="Cuando haya movimientos de karma aparecerán aquí las personas con más karma."
        title="Todavía no hay ranking"
      />
    );
  }

  return (
    <View style={styles.wrap}>
      {users.map((user, index) => (
        <Pressable
          accessibilityLabel={`Ver perfil de @${user.username}`}
          accessibilityRole="link"
          key={user.username}
          onPress={() =>
            router.push({
              pathname: "/persona/[username]",
              params: { username: user.username },
            })
          }
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <Text style={styles.rank}>{index + 1}</Text>
          <Avatar label={user.username} round size={44} />
          <View style={styles.info}>
            <Text style={styles.username}>@{user.username}</Text>
            <Text style={styles.meta}>
              {user.given} entregado{user.given === 1 ? "" : "s"} ·{" "}
              {user.received} recibido{user.received === 1 ? "" : "s"}
            </Text>
          </View>
          <View style={styles.karma}>
            <Text style={styles.total}>{user.total}</Text>
            <Text style={styles.totalLabel}>karma</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: colors.blanco,
    borderWidth: 1,
    borderColor: desktop.border,
    borderRadius: desktop.radius,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  pressed: {
    opacity: 0.75,
  },
  rank: {
    width: 28,
    textAlign: "center",
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 18,
    color: colors.gris4,
  },
  info: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  username: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 16,
    color: colors.negro,
  },
  meta: {
    fontFamily: fonts.main,
    fontSize: 13,
    color: colors.gris4,
  },
  karma: {
    alignItems: "flex-end",
  },
  total: {
    fontFamily: fonts.main,
    fontWeight: "700",
    fontSize: 22,
    lineHeight: 26,
    color: colors.negro,
  },
  totalLabel: {
    fontFamily: fonts.main,
    fontSize: 12,
    color: colors.gris4,
  },
});
