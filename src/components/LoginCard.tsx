import { StyleSheet, Text } from "react-native";
import { useAppMode } from "../lib/appMode";
import { colors, typography } from "../theme/tokens";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";

export interface LoginCardProps {
  title?: string;
  description?: string;
}

function openLogin(): void {
  if (typeof window !== "undefined") {
    window.location.assign("/auth/login");
  }
}

/**
 * Tarjeta para el estado anónimo. No hay formulario de login propio: el botón
 * lleva a `GET /auth/login`, que inicia el OAuth de VerificASO con PKCE.
 */
export function LoginCard({ title, description }: LoginCardProps) {
  const appMode = useAppMode();

  const finalTitle = title ?? (appMode ? "Abre ASO.app" : "Entra con VerificASO");
  const finalDescription =
    description ??
    (appMode
      ? "Para publicar, regalar y ver quién regala cada material, abre ReciclASO POP desde ASO.app con tu sesión de VerificASO."
      : "Inicia sesión con tu cuenta de VerificASO para publicar material, regalarlo y ver a quién pertenece cada pieza.");

  return (
    <Card>
      <Badge label="Sin sesión" />
      <Text style={styles.title}>{finalTitle}</Text>
      <Text style={styles.description}>{finalDescription}</Text>
      {!appMode ? (
        <Button label="Entrar con VerificASO" onPress={openLogin} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.bodyStrong,
    color: colors.negro,
  },
  description: {
    ...typography.body,
    color: colors.gris5,
  },
});
