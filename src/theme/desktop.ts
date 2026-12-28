import { colors, fonts } from "./tokens";

/**
 * Tokens del layout de escritorio. La paleta sigue siendo la de la AEDM; los
 * radios suaves y la jerarquía de tarjetas buscan el aire de Wallapop.
 */
export const desktop = {
  bg: colors.gris1,
  surface: colors.blanco,
  border: colors.gris2,
  maxWidth: 1280,
  pagePadding: 24,
  headerHeight: 68,
  sidebarWidth: 248,
  gap: 16,
  radius: 10,
  radiusSmall: 8,
  pill: 999,
} as const;

export const desktopFonts = {
  main: fonts.main,
  title: fonts.title,
} as const;
