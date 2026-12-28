import { useEffect } from "react";
import { View } from "react-native";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { restoreSession, consumeAppToken } from "../store/session";
import { PublishDialog } from "../components/PublishDialog";
import { ContactDialog } from "../components/ContactDialog";
import { AedmBanner } from "../components/AedmBanner";
import { colors } from "../theme/tokens";

/**
 * Raíz de la app web. Las fuentes se cargan en cliente; durante el render en
 * servidor `useFonts` devuelve `true` y el HTML sale con el sistema de diseño
 * ya aplicado. No se bloquea el SSR esperando a las fuentes.
 */
export default function RootLayout() {
  useFonts({
    TitleFont: require("../../assets/fonts/StickNoBills-VariableFont_wght.ttf"),
    MainFont: require("../../assets/fonts/SchibstedGrotesk-VariableFont_wght.ttf"),
  });

  useEffect(() => {
    // Puente de ASO.app: `?app_token=` se guarda y se limpia antes de pedir
    // `/api/me`.
    consumeAppToken();
    void restoreSession();
  }, []);

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }}>
        <AedmBanner />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.blanco },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="auth/callback" />
          <Stack.Screen name="item/[id]" />
          <Stack.Screen name="persona/[username]" />
        </Stack>
      </View>
      <PublishDialog />
      <ContactDialog />
    </SafeAreaProvider>
  );
}
