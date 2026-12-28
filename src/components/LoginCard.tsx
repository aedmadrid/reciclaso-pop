import { StyleSheet, Text } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useAppMode } from "../lib/appMode";
import { startLogin } from "../store/session";
import { colors, typography } from "../theme/tokens";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";

export interface LoginCardProps {
  title?: string;
  description?: string;
  /** Ruta a la que volver tras entrar (p. ej. el perfil que se quería ver). */
  next?: string;
}

/**
 * Tarjeta para el estado anónimo. No hay formulario de login propio: el botón
 * inicia el OAuth público de VerificASO con PKCE desde el navegador.
 */
export function LoginCard({ title, description, next }: LoginCardProps) {
  const appMode = useAppMode();

  const finalTitle = title ?? (appMode ? "Abre ASO.app" : "Entra con VerificASO");
  const finalDescription =
    description ??
    (appMode
      ? "Para publicar, contactar y ver quién publica cada reciclaje, abre ReciclASO POP desde ASO.app con tu sesión de VerificASO."
      : "Inicia sesión con tu cuenta de VerificASO para publicar reciclajes, contactar con quien los publica y ver a quién pertenece cada pieza.");

  return (
    <Card>
      <Badge label="Sin sesión" />
      <Text style={styles.title}>{finalTitle}</Text>
      <Text style={styles.description}>{finalDescription}</Text>
      {!appMode ? (
        <Button
          icon={<MaterialIcons color={colors.negro} name="login" size={22} />}
          label="Entrar con VerificASO"
          onPress={() => {
            void startLogin(next);
          }}
        />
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
