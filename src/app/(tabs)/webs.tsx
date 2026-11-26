import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Badge, type BadgeTone } from "../../components/Badge";
import { Card } from "../../components/Card";
import { PageTitle } from "../../components/PageTitle";
import { Screen } from "../../components/Screen";
import { sessionUrl } from "../../lib/sessionUrl";
import { useSessionToken } from "../../store/session";
import { colors, space, typography } from "../../theme/tokens";

interface Site {
  title: string;
  description: string;
  url: string;
  badge: string;
  tone: BadgeTone;
}

const SITES: Site[] = [
  {
    title: "VotaSO",
    description: "Consultas y votaciones de la asociación.",
    url: "https://votaso.aedm.org.es/",
    badge: "Token",
    tone: "azul",
  },
  {
    title: "Centro de Asociados",
    description: "Ficha, datos y servicios de socio en VerificASO.",
    url: "https://verificaso.aedm.org.es/centro",
    badge: "VerificASO",
    tone: "verde",
  },
  {
    title: "Notas VerificASO",
    description: "Tus notas y enlaces guardados.",
    url: "https://verificaso.aedm.org.es/notas",
    badge: "VerificASO",
    tone: "lila",
  },
];

export default function WebsScreen() {
  const router = useRouter();
  const token = useSessionToken();

  const openSite = useCallback(
    (site: Site) => {
      const target = sessionUrl(site.url, token);
      if (target.needsLogin) {
        router.push({ pathname: "/entrar", params: { next: site.url } });
        return;
      }
      router.push({ pathname: "/web", params: { url: site.url } });
    },
    [router, token],
  );

  return (
    <Screen>
      <PageTitle
        title="Webs"
        subtitle="Las webs de la casa se abren dentro de la app, con la sesión puesta y ?app=1"
      />
      <View style={styles.body}>
        {SITES.map((site) => (
          <Card
            accessibilityLabel={`Abrir ${site.title}`}
            key={site.url}
            onPress={() => openSite(site)}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.siteTitle}>{site.title}</Text>
              <Badge label={site.badge} tone={site.tone} />
            </View>
            <Text style={styles.description}>{site.description}</Text>
            <Text style={styles.url}>
              {site.url.replace(/^https?:\/\//, "")}
            </Text>
          </Card>
        ))}

        <Card title="Cómo funciona">
          <Text style={styles.note}>
            VerificASO entra por <Text style={styles.code}>/app/enter</Text> con
            el token; VotaSO recibe <Text style={styles.code}>app_token</Text> y
            el resto de la casa añade <Text style={styles.code}>?app=1</Text>.
          </Text>
          <Text style={styles.note}>
            Los enlaces a dominios ajenos se abren en el navegador del sistema,
            nunca dentro del webview.
          </Text>
        </Card>
      </View>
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
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  siteTitle: {
    ...typography.bodyStrong,
    color: colors.negro,
    flexShrink: 1,
  },
  description: {
    ...typography.body,
    color: colors.gris5,
  },
  url: {
    ...typography.caption,
    color: colors.gris4,
  },
  note: {
    ...typography.caption,
    color: colors.gris5,
  },
  code: {
    ...typography.caption,
    color: colors.negro,
    fontWeight: "600",
  },
});
