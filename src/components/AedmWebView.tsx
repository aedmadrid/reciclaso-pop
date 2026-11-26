import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView, type WebViewNavigation } from "react-native-webview";
import { isAedmUrl, sessionUrl } from "../lib/sessionUrl";
import {
  CLEAR_WEBVIEW_STORAGE_SCRIPT,
  registerWebViewClearer,
} from "../lib/webviewCookies";
import { useSessionToken } from "../store/session";
import { useTitleWeight } from "../theme/title";
import { colors, space, typography } from "../theme/tokens";
import { Button } from "./Button";
import { Spinner } from "./Spinner";

export interface AedmWebViewProps {
  /** URL original (se resuelve con `sessionUrl` y el token actual). */
  url: string;
  /** Botón cerrar de la barra superior. */
  onClose: () => void;
  /**
   * La web ha pedido login (por ejemplo, redirigió a /login). La app debe
   * llevar al login NATIVO, nunca mostrar un formulario dentro del webview.
   */
  onLoginRequired?: (nextUrl: string) => void;
}

type ErrorEvent = {
  nativeEvent: {
    description?: string;
    code?: number;
    url?: string;
  };
};

function labelForUrl(url: string): string {
  if (/^https?:\/\/verificaso\./i.test(url)) return "VerificASO";
  if (/^https?:\/\/votaso\./i.test(url)) return "VotaSO";
  if (/(^|\.)aedm\.org\.es(?::\d+)?(?:[/?#]|$)/i.test(url)) return "AEDM";
  return "Web";
}

function isNetworkError(description: string): boolean {
  return /net::|ERR_(INTERNET|CONNECTION|CONNECTION_REFUSED|NETWORK|TIMED_OUT|NAME_NOT_RESOLVED|ADDRESS_UNREACHABLE)|internet connection appears to be offline|no internet/i.test(
    description,
  );
}

function isLoginPage(url: string): boolean {
  return /^https?:\/\/[^/]*aedm\.org\.es(?::\d+)?\/(?:login|entrar|signin|sign-in)(?:[/?#]|$)/i.test(
    url,
  );
}

/**
 * WebView de las webs de la casa.
 *
 * - Inyecta la sesión con `sessionUrl` (VerificASO / VotaSO / `?app=1`).
 * - Comparte cookies y habilita cookies de terceros.
 * - Barra superior con el título de la página y botón cerrar.
 * - Reintenta una vez los errores de red y deja un botón de recarga.
 * - Los enlaces a dominios ajenos salen al navegador del sistema.
 */
export function AedmWebView({
  url,
  onClose,
  onLoginRequired,
}: AedmWebViewProps) {
  const token = useSessionToken();
  const titleWeight = useTitleWeight();
  const target = useMemo(() => sessionUrl(url, token), [url, token]);

  const webViewRef = useRef<WebView>(null);
  const canGoBackRef = useRef(false);
  const retriedNetworkRef = useRef(false);
  const loginNotifiedRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [currentUrl, setCurrentUrl] = useState(target.url);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target.needsLogin) setCurrentUrl(target.url);
  }, [target.needsLogin, target.url]);

  // Logout: limpia cookies visibles, storage, caché e historial del webview.
  useEffect(
    () =>
      registerWebViewClearer(() => {
        const webView = webViewRef.current;
        if (!webView) return;
        webView.stopLoading();
        webView.clearCache(true);
        webView.clearHistory?.();
        webView.injectJavaScript(CLEAR_WEBVIEW_STORAGE_SCRIPT);
      }),
    [],
  );

  useEffect(() => {
    if (target.needsLogin) {
      onLoginRequired?.(url);
    }
  }, [onLoginRequired, target.needsLogin, url]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (canGoBackRef.current && webViewRef.current) {
          webViewRef.current.goBack();
          return true;
        }
        return false;
      },
    );
    return () => subscription.remove();
  }, []);

  useEffect(
    () => () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    },
    [],
  );

  const handleClose = useCallback(() => {
    setError(null);
    onClose();
  }, [onClose]);

  const handleShouldStart = useCallback((request: { url: string }) => {
    const next = request.url;
    if (
      next === "about:blank" ||
      next.startsWith("data:") ||
      next.startsWith("blob:")
    ) {
      return true;
    }
    if (/^https?:/i.test(next)) {
      if (isAedmUrl(next)) return true;
      void Linking.openURL(next).catch(() => {});
      return false;
    }
    // mailto:, tel:, intent://, etc. siempre fuera del webview.
    void Linking.openURL(next).catch(() => {});
    return false;
  }, []);

  const handleNavigation = useCallback(
    (navState: WebViewNavigation) => {
      canGoBackRef.current = Boolean(navState.canGoBack);
      setError(null);

      // Nunca mostrar el login de la web: se pide en la pantalla nativa.
      if (isLoginPage(navState.url) && !loginNotifiedRef.current) {
        loginNotifiedRef.current = true;
        onLoginRequired?.(navState.url);
        return;
      }

      const raw = (navState.title ?? "").trim();
      const looksLikeUrl =
        !raw || /^https?:\/\//i.test(raw) || raw === navState.url;
      setTitle(
        looksLikeUrl
          ? ""
          : raw.replace(/\s*\|\s*aedm.*$/i, "").trim(),
      );
    },
    [onLoginRequired],
  );

  const handleError = useCallback((event: ErrorEvent) => {
    const description = event.nativeEvent.description ?? "";
    if (isNetworkError(description)) {
      if (!retriedNetworkRef.current) {
        retriedNetworkRef.current = true;
        retryTimerRef.current = setTimeout(() => {
          webViewRef.current?.reload();
        }, 800);
        return;
      }
      setError("No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.");
      return;
    }
    setError("No se pudo cargar la página.");
  }, []);

  const retry = useCallback(() => {
    setError(null);
    retriedNetworkRef.current = false;
    webViewRef.current?.reload();
  }, []);

  if (target.needsLogin) {
    return (
      <View style={styles.pending}>
        <Spinner label="Pidiendo sesión…" />
      </View>
    );
  }

  const headerTitle = title || labelForUrl(currentUrl);

  return (
    <View style={styles.root}>
      <SafeAreaView edges={["top", "left", "right"]} style={styles.topSafe}>
        <View style={styles.bar}>
          <Text numberOfLines={1} style={styles.barTitle}>
            {headerTitle}
          </Text>
          <Pressable
            accessibilityLabel="Cerrar web"
            accessibilityRole="button"
            hitSlop={12}
            onPress={handleClose}
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          >
            <Text style={styles.closeText}>Cerrar</Text>
          </Pressable>
        </View>
      </SafeAreaView>

      <View style={styles.web}>
        <WebView
          ref={webViewRef}
          allowsBackForwardNavigationGestures
          domStorageEnabled
          javaScriptEnabled
          onError={handleError}
          onLoad={() => {
            retriedNetworkRef.current = false;
            setError(null);
          }}
          onLoadStart={() => setError(null)}
          onNavigationStateChange={handleNavigation}
          onShouldStartLoadWithRequest={handleShouldStart}
          originWhitelist={["*"]}
          renderLoading={() => (
            <View style={styles.loading}>
              <Spinner />
            </View>
          )}
          setSupportMultipleWindows={false}
          sharedCookiesEnabled
          source={{ uri: currentUrl }}
          startInLoadingState
          style={styles.webview}
          thirdPartyCookiesEnabled
        />

        {error ? (
          <View style={styles.errorOverlay}>
            <Text style={[styles.errorTitle, { fontWeight: titleWeight }]}>
              No se pudo cargar
            </Text>
            <Text style={styles.errorText}>{error}</Text>
            <Button label="Reintentar" onPress={retry} style={styles.errorButton} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.blanco,
  },
  pending: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.blanco,
  },
  topSafe: {
    backgroundColor: colors.blanco,
  },
  bar: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    paddingHorizontal: space.md,
    borderBottomWidth: 2,
    borderBottomColor: colors.verde,
  },
  barTitle: {
    ...typography.bodyStrong,
    color: colors.negro,
    flex: 1,
  },
  close: {
    paddingVertical: space.xs,
    paddingHorizontal: space.xs,
  },
  closeText: {
    ...typography.label,
    color: colors.negro,
    textDecorationLine: "underline",
  },
  pressed: {
    opacity: 0.6,
  },
  web: {
    flex: 1,
    backgroundColor: colors.blanco,
  },
  webview: {
    flex: 1,
    backgroundColor: colors.blanco,
  },
  loading: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.blanco,
  },
  errorOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    padding: space.lg,
    backgroundColor: colors.blanco,
  },
  errorTitle: {
    ...typography.h2,
    color: colors.negro,
    textAlign: "center",
  },
  errorText: {
    ...typography.body,
    color: colors.gris4,
    textAlign: "center",
    maxWidth: 320,
  },
  errorButton: {
    marginTop: space.sm,
    alignSelf: "stretch",
  },
});
