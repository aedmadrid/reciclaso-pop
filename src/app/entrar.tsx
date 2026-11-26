import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Field } from "../components/Field";
import { PageTitle } from "../components/PageTitle";
import { Screen } from "../components/Screen";
import { loginErrorMessage } from "../lib/verificaso";
import { signIn, useSession } from "../store/session";
import { useTitleWeight } from "../theme/title";
import { colors, fonts, space, typography } from "../theme/tokens";

const VERIFICASO_WEB = "https://verificaso.aedm.org.es";

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function EntrarScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ next?: string | string[] }>();
  const next = firstParam(params.next);
  const { token } = useSession();
  const titleWeight = useTitleWeight();

  const passwordRef = useRef<TextInput>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Con sesión (recién iniciada o restaurada) no tiene sentido quedarse aquí.
  useEffect(() => {
    if (!token) return;
    if (next) {
      router.replace({ pathname: "/web", params: { url: next } });
    } else {
      router.replace("/(tabs)");
    }
  }, [next, router, token]);

  const submit = useCallback(async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Escribe tu correo.");
      return;
    }
    if (!cleanEmail.includes("@")) {
      setError("El correo no parece válido.");
      return;
    }
    if (!password) {
      setError("Escribe tu contraseña.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await signIn(cleanEmail, password);
      // La navegación la hace el efecto que observa `token`.
    } catch (loginError) {
      setError(loginErrorMessage(loginError));
    } finally {
      setSubmitting(false);
    }
  }, [email, password]);

  return (
    <Screen contentContainerStyle={styles.screen}>
      <PageTitle
        title="Entrar"
        subtitle="Usa tu cuenta de VerificASO. La sesión se guarda en el almacén seguro del dispositivo."
      />

      <View style={styles.body}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <Text style={[styles.brandLetter, { fontWeight: titleWeight }]}>
              A
            </Text>
          </View>
          <View style={styles.brandText}>
            <Text style={[styles.brandTitle, { fontWeight: titleWeight }]}>
              AEDM
            </Text>
            <Text style={styles.brandCaption}>Asociación de Estudiantes</Text>
          </View>
        </View>

        <Card title="Cuenta">
          <Field
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            editable={!submitting}
            keyboardType="email-address"
            label="Correo"
            onChangeText={(value) => {
              setEmail(value);
              setError(null);
            }}
            onSubmitEditing={() => passwordRef.current?.focus()}
            placeholder="tu@educamadrid.es"
            returnKeyType="next"
            textContentType="username"
            value={email}
          />
          <Field
            autoComplete="current-password"
            editable={!submitting}
            inputRef={passwordRef}
            label="Contraseña"
            onChangeText={(value) => {
              setPassword(value);
              setError(null);
            }}
            onSubmitEditing={() => {
              void submit();
            }}
            placeholder="••••••••"
            returnKeyType="go"
            secureTextEntry
            textContentType="password"
            value={password}
          />

          {error ? (
            <View accessibilityLiveRegion="polite" style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Button
            disabled={submitting}
            label="Iniciar sesión"
            loading={submitting}
            onPress={() => {
              void submit();
            }}
          />
        </Card>

        <Button
          label="Crear cuenta o recuperar contraseña"
          onPress={() => {
            void Linking.openURL(VERIFICASO_WEB).catch(() => {});
          }}
          variant="ghost"
        />

        <Text style={styles.legal}>
          Al entrar aceptas que la app guarde tu token de VerificASO en el
          llavero del dispositivo. Puedes cerrar sesión desde Inicio.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    justifyContent: "center",
    paddingBottom: space.xl,
  },
  body: {
    paddingHorizontal: space.md,
    paddingTop: space.md,
    gap: space.md,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  brandMark: {
    width: 44,
    height: 44,
    backgroundColor: colors.verde,
    alignItems: "center",
    justifyContent: "center",
  },
  brandLetter: {
    fontFamily: fonts.title,
    fontWeight: "300",
    fontSize: 30,
    lineHeight: 36,
    color: colors.negro,
  },
  brandText: {
    gap: 0,
  },
  brandTitle: {
    ...typography.h2,
    color: colors.negro,
  },
  brandCaption: {
    ...typography.caption,
    color: colors.gris4,
  },
  errorBox: {
    borderLeftWidth: 3,
    borderLeftColor: colors.rojo,
    backgroundColor: colors.gris1,
    padding: space.sm,
  },
  errorText: {
    ...typography.caption,
    color: colors.rojo,
  },
  legal: {
    ...typography.caption,
    color: colors.gris4,
    textAlign: "center",
  },
});
