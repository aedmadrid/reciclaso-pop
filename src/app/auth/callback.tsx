import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { PageTitle } from "../../components/PageTitle";
import { Screen } from "../../components/Screen";
import { Spinner } from "../../components/Spinner";
import { messageForError } from "../../lib/api";
import {
  completeOAuthIfPresent,
  refreshSession,
  startLogin,
} from "../../store/session";
import { colors, space, typography } from "../../theme/tokens";

/**
 * Vuelta del OAuth de VerificASO. Valida el `state`, canjea el código en el
 * navegador (cliente público con PKCE, sin client_secret) y guarda el token.
 */
export default function AuthCallbackScreen() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    void (async () => {
      try {
        const token = await completeOAuthIfPresent();
        if (!token) {
          setError(
            "No hay ningún código de VerificASO que canjear. Vuelve a entrar desde el feed.",
          );
          return;
        }
        await refreshSession().catch(() => undefined);
        router.replace("/");
      } catch (callbackError) {
        setError(messageForError(callbackError));
      }
    })();
  }, [router]);

  const retry = useCallback(() => {
    setError(null);
    void startLogin();
  }, []);

  return (
    <Screen>
      <PageTitle
        subtitle="Estamos comprobando tu sesión con VerificASO."
        title="Entrando"
      />

      <View style={styles.body}>
        {error ? (
          <Card>
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </Text>
            <Button label="Intentar de nuevo" onPress={retry} />
            <Button
              label="Volver al feed"
              onPress={() => router.replace("/")}
              variant="ghost"
            />
          </Card>
        ) : (
          <Spinner label="Comprobando la sesión…" padded />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    gap: space.md,
  },
  error: {
    ...typography.body,
    color: colors.rojo,
  },
});
