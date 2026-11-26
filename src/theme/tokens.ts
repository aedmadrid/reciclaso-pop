import type { TextStyle } from "react-native";

/**
 * Tokens del sistema de diseño de la AEDM.
 * Copiados literalmente de aedm.org.es (src/styles/main.css).
 */
export const colors = {
  verde: "#36e452",
  azul: "#3cadff",
  lila: "#bacefb",
  rojo: "#fe3d46",
  negro: "#040406",
  blanco: "#fdfdfd",
  gris1: "#f7f7f7",
  gris2: "#e5e5e5",
  gris3: "#afafaf",
  gris4: "#777777",
  gris5: "#4b4b4b",
} as const;

/** Familias registradas en `src/app/_layout.tsx` con `useFonts`. */
export const fonts = {
  /**
   * Stick No Bills, variable. Los dos pesos del sistema se aplican con
   * `fontWeight`; no se registran ficheros estáticos distintos.
   */
  title: "TitleFont",
  /** Schibsted Grotesk, variable. */
  main: "MainFont",
} as const;

/**
 * Ancho a partir del cual la app se considera tablet/web (el mismo corte que
 * usa la web de la AEDM: `width >= 600`).
 */
export const TITLE_PHONE_MAX_WIDTH = 600;

/**
 * TitleFont es variable: un solo fichero expone todo el eje `wght`. El peso
 * editorial cambia con el tamaño de pantalla, como en EditorDeHorarios:
 * 300 en teléfono y 200 en tablet/web. Nunca 400 ni negritas sintéticas.
 */
export const titleWeight = {
  phone: "300",
  large: "200",
} as const;

export type TitleWeight = (typeof titleWeight)[keyof typeof titleWeight];

/** Peso de TitleFont para un ancho dado: 300 en teléfono, 200 en tablet/web. */
export function titleWeightForWidth(width: number): TitleWeight {
  return width < TITLE_PHONE_MAX_WIDTH
    ? titleWeight.phone
    : titleWeight.large;
}

const titleBase = {
  fontFamily: fonts.title,
  fontSize: 40,
  lineHeight: 46,
} as const;

const h2Base = {
  fontFamily: fonts.title,
  fontSize: 28,
  lineHeight: 34,
} as const;

/**
 * Escala tipográfica nativa:
 * - display / displayLarge: equivalente exacto del h1 móvil de la web.
 * - h2 / h2Large: 28px (el h2 de la web en móvil).
 * - body: 16px.
 * - caption: 13px (auxiliar).
 *
 * Los pares `*Large` son la variante de tablet/web; el par base conserva el
 * valor móvil exacto del sistema. `useTitleWeight()` elige entre ambos.
 */
export const typography = {
  display: {
    ...titleBase,
    fontWeight: titleWeight.phone,
  },
  displayLarge: {
    ...titleBase,
    fontWeight: titleWeight.large,
  },
  h2: {
    ...h2Base,
    fontWeight: titleWeight.phone,
  },
  h2Large: {
    ...h2Base,
    fontWeight: titleWeight.large,
  },
  body: {
    fontFamily: fonts.main,
    fontWeight: "400",
    fontSize: 16,
    lineHeight: 22,
  },
  bodyStrong: {
    fontFamily: fonts.main,
    fontWeight: "600",
    fontSize: 16,
    lineHeight: 22,
  },
  caption: {
    fontFamily: fonts.main,
    fontWeight: "400",
    fontSize: 13,
    lineHeight: 18,
  },
  label: {
    fontFamily: fonts.main,
    fontWeight: "600",
    fontSize: 13,
    lineHeight: 18,
  },
} satisfies Record<string, TextStyle>;

/** Espaciado base de 4. */
export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Esquinas rectas salvo las pastillas (badges y el asa de las hojas). */
export const radius = {
  none: 0,
  pill: 999,
} as const;

export const layout = {
  /** Padding horizontal de la web en móvil. */
  gutter: 16,
} as const;
