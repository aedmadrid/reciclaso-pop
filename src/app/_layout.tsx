import { useEffect } from "react";
import { useFonts } from "expo-font";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { colors } from "../theme/tokens";
import { restoreSession, useSession } from "../store/session";

SplashScreen.preventAutoHideAsync().catch(() => {});

function useAuthGuard(ready: boolean): void {
  const { token } = useSession();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (!ready || token) return;

    // /web resuelve por sí misma si el destino necesita sesión (las páginas
    // públicas de la casa no la necesitan). El resto de la app, sí.
    const root = segments[0];
    const needsSession = root === "(tabs)";
    if (needsSession) router.replace("/entrar");
  }, [ready, router, segments, token]);
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    TitleFont: require("../../assets/fonts/StickNoBills-VariableFont_wght.ttf"),
    MainFont: require("../../assets/fonts/SchibstedGrotesk-VariableFont_wght.ttf"),
  });
  const { status } = useSession();

  useEffect(() => {
    void restoreSession();
  }, []);

  useEffect(() => {
    if (fontsLoaded && status !== "loading") {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, status]);

  useAuthGuard(fontsLoaded && status !== "loading");

  if (!fontsLoaded || status === "loading") return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.blanco },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="entrar" />
        <Stack.Screen
          name="web"
          options={{ animation: "slide_from_bottom" }}
        />
      </Stack>
    </SafeAreaProvider>
  );
}
