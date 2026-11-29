import { Alert, Platform } from "react-native";

/**
 * Confirmación de acciones destructivas. En web usa `window.confirm` porque
 * `Alert` de React Native Web no muestra botones; en nativo, el diálogo del
 * sistema con Cancelar / confirmar.
 */
export function confirmAction(
  title: string,
  message: string,
  confirmLabel = "Aceptar",
): Promise<boolean> {
  if (Platform.OS === "web") {
    if (typeof window === "undefined" || typeof window.confirm !== "function") {
      return Promise.resolve(false);
    }
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: boolean) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    Alert.alert(
      title,
      message,
      [
        { text: "Cancelar", style: "cancel", onPress: () => finish(false) },
        {
          text: confirmLabel,
          style: "destructive",
          onPress: () => finish(true),
        },
      ],
      { cancelable: true, onDismiss: () => finish(false) },
    );
  });
}
