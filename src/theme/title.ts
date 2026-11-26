import { useWindowDimensions, type TextStyle } from "react-native";
import {
  titleWeight,
  titleWeightForWidth,
  typography,
  type TitleWeight,
} from "./tokens";

export { titleWeightForWidth };

/**
 * Peso actual de TitleFont. El ancho se recalcula al rotar o redimensionar,
 * así que la variante cambia en caliente (también en la web).
 */
export function useTitleWeight(): TitleWeight {
  const { width } = useWindowDimensions();
  return titleWeightForWidth(width);
}

/**
 * Estilo editorial de TitleFont ya adaptado al dispositivo. Úsalo cuando
 * necesites el estilo completo; si solo vas a corregir el peso de un estilo
 * ya creado, `useTitleWeight()` es suficiente.
 */
export function useTitleStyle(
  role: "display" | "h2" = "display",
): TextStyle {
  const weight = useTitleWeight();

  if (role === "h2") {
    return weight === titleWeight.phone ? typography.h2 : typography.h2Large;
  }

  return weight === titleWeight.phone
    ? typography.display
    : typography.displayLarge;
}
