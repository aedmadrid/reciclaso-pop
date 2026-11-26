import { useCallback, useMemo, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { EmptyState } from "../../components/EmptyState";
import { Field } from "../../components/Field";
import { PageTitle } from "../../components/PageTitle";
import { Screen } from "../../components/Screen";
import { Sheet } from "../../components/Sheet";
import { Spinner } from "../../components/Spinner";
import { signOut, useSession } from "../../store/session";
import { useTitleWeight } from "../../theme/title";
import { colors, space, typography } from "../../theme/tokens";

function maskToken(token: string): string {
  if (token.length <= 12) return `${token.slice(0, 3)}…`;
  return `${token.slice(0, 6)}…${token.slice(-4)}`;
}

export default function InicioScreen() {
  const router = useRouter();
  const { token, profile } = useSession();
  const titleWeight = useTitleWeight();

  const [loggingOut, setLoggingOut] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [demoEmail, setDemoEmail] = useState("");
  const [demoPassword, setDemoPassword] = useState("");
  const [demoName, setDemoName] = useState("");
  const [demoError, setDemoError] = useState<string | null>(null);

  const displayName = useMemo(() => {
    const name = profile?.name ?? profile?.display_name ?? profile?.username;
    if (typeof name === "string" && name.trim()) return name.trim();
    if (typeof profile?.email === "string" && profile.email) {
      return profile.email;
    }
    return token ? "Sesión de VerificASO" : "Sin sesión";
  }, [profile, token]);

  const doLogout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await signOut();
      router.replace("/entrar");
    } finally {
      setLoggingOut(false);
    }
  }, [router]);

  const confirmLogout = useCallback(() => {
    Alert.alert(
      "Cerrar sesión",
      "Se borrará el token y la sesión de los webviews. ¿Continuar?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Cerrar sesión",
          style: "destructive",
          onPress: () => {
            void doLogout();
          },
        },
      ],
    );
  }, [doLogout]);

  const validateDemo = useCallback(() => {
    if (!demoEmail.includes("@")) {
      setDemoError("Escribe un correo válido.");
      return;
    }
    if (demoPassword.length < 4) {
      setDemoError("La contraseña es demasiado corta.");
      return;
    }
    setDemoError(null);
    setSheetOpen(true);
  }, [demoEmail, demoPassword]);

  return (
    <Screen>
      <PageTitle
        title="Inicio"
        subtitle="Sistema de diseño y base de las apps de la AEDM"
      />

      <View style={styles.body}>
        <Card>
          <View style={styles.rowBetween}>
            <Badge
              label={token ? "Sesión activa" : "Sin sesión"}
              tone={token ? "verde" : "neutro"}
            />
            <Text style={styles.caption}>VerificASO</Text>
          </View>
          <Text style={[styles.name, { fontWeight: titleWeight }]}>
            {displayName}
          </Text>
          {token ? (
            <Text style={styles.caption}>Token {maskToken(token)}</Text>
          ) : (
            <Text style={styles.caption}>
              Entra para abrir las webs de la casa con la sesión inyectada.
            </Text>
          )}
          {token ? (
            <Button
              label="Cerrar sesión"
              loading={loggingOut}
              onPress={confirmLogout}
              variant="secondary"
            />
          ) : (
            <Button label="Entrar" onPress={() => router.push("/entrar")} />
          )}
        </Card>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { fontWeight: titleWeight }]}>
            Botones
          </Text>
          <Button label="Primario" onPress={() => setSheetOpen(true)} />
          <Button
            label="Secundario"
            onPress={() => setSheetOpen(true)}
            variant="secondary"
          />
          <Button
            label="Fantasma"
            onPress={() => setSheetOpen(true)}
            variant="ghost"
          />
          <Button label="Cargando" loading />
          <Button disabled label="Deshabilitado" />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { fontWeight: titleWeight }]}>
            Formulario
          </Text>
          <Card>
            <Field
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              label="Correo"
              onChangeText={(value) => {
                setDemoEmail(value);
                setDemoError(null);
              }}
              placeholder="tu@educamadrid.es"
              value={demoEmail}
            />
            <Field
              error={demoError}
              label="Contraseña"
              onChangeText={(value) => {
                setDemoPassword(value);
                setDemoError(null);
              }}
              placeholder="••••••••"
              secureTextEntry
              value={demoPassword}
            />
            <Button label="Validar y abrir hoja" onPress={validateDemo} />
          </Card>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { fontWeight: titleWeight }]}>
            Etiquetas
          </Text>
          <View style={styles.rowWrap}>
            <Badge label="Verde" tone="verde" />
            <Badge label="Azul" tone="azul" />
            <Badge label="Lila" tone="lila" />
            <Badge label="Rojo" tone="rojo" />
            <Badge label="Negro" tone="negro" />
            <Badge label="Neutro" />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { fontWeight: titleWeight }]}>
            Estado vacío
          </Text>
          <Card>
            <EmptyState
              action={
                <Button
                  label="Abrir hoja"
                  onPress={() => setSheetOpen(true)}
                  variant="ghost"
                />
              }
              description="Aquí aparecerá el contenido cuando exista. Mientras tanto, este es el estado vacío del sistema."
              title="Todavía no hay nada"
            />
          </Card>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { fontWeight: titleWeight }]}>
            Cargando
          </Text>
          <Card>
            <Spinner label="Sincronizando con VerificASO…" padded />
          </Card>
        </View>
      </View>

      <Sheet
        onClose={() => setSheetOpen(false)}
        title="Hoja de ejemplo"
        visible={sheetOpen}
      >
        <Text style={styles.sheetText}>
          Modal nativo con backdrop y asa. Sirve para formularios y acciones
          rápidas sin añadir librerías de bottom sheets.
        </Text>
        <Field
          label="Nombre para la hoja"
          onChangeText={setDemoName}
          placeholder="Escribe algo"
          value={demoName}
        />
        <Button label="Listo" onPress={() => setSheetOpen(false)} />
        <Button
          label="Cancelar"
          onPress={() => setSheetOpen(false)}
          variant="ghost"
        />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    paddingBottom: space.xl,
    gap: space.lg,
  },
  section: {
    gap: space.sm,
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.negro,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  rowWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  name: {
    ...typography.h2,
    color: colors.negro,
  },
  caption: {
    ...typography.caption,
    color: colors.gris4,
  },
  sheetText: {
    ...typography.body,
    color: colors.gris5,
  },
});
