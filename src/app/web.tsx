import { useCallback, useEffect, useMemo } from "react";
import { Linking } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AedmWebView } from "../components/AedmWebView";
import { isAedmUrl, sessionUrl } from "../lib/sessionUrl";
import { useSessionToken } from "../store/session";

function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/**
 * Pantalla que aloja el webview de una web de la casa.
 * Los dominios ajenos se abren en el navegador del sistema.
 */
export default function WebScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ url?: string | string[] }>();
  const rawUrl = firstParam(params.url);
  const token = useSessionToken();

  const target = useMemo(() => sessionUrl(rawUrl, token), [rawUrl, token]);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  }, [router]);

  const requireLogin = useCallback(
    (nextUrl: string) => {
      router.replace({
        pathname: "/entrar",
        params: { next: nextUrl || rawUrl },
      });
    },
    [rawUrl, router],
  );

  useEffect(() => {
    if (!rawUrl) {
      close();
      return;
    }

    if (!isAedmUrl(rawUrl)) {
      // Los dominios ajenos jamás se cargan en un webview.
      void Linking.openURL(rawUrl)
        .catch(() => {})
        .finally(close);
      return;
    }

    if (target.needsLogin) requireLogin(rawUrl);
  }, [close, rawUrl, requireLogin, target.needsLogin]);

  if (!rawUrl || !isAedmUrl(rawUrl) || target.needsLogin) return null;

  return (
    <AedmWebView
      onClose={close}
      onLoginRequired={requireLogin}
      url={rawUrl}
    />
  );
}
