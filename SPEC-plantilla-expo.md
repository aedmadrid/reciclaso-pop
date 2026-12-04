# SPEC — Plantilla base Expo de la AEDM

Objetivo: plantilla reutilizable de app nativa (Expo + expo-router) con el sistema de diseño de
la AEDM, login con **VerificASO** y apertura de las webs de la casa en webview con `?app=1` y la
sesión ya inyectada. Base para futuras apps de la asociación.

Repo: este directorio (`aedm-template-expo`). Expo SDK 57, React Native, TypeScript.

---

## 1. Sistema de diseño (obligatorio, copiado de la app ASO y aedm.org.es)

Fuentes ya copiadas en `assets/fonts/` (NO las muevas ni las renombres):

- `StickNoBills-VariableFont_wght.ttf` → familia **`TitleFont`**, **fuente variable**: peso
  **200 en pantallas grandes** (tablet/web/PC) y **300 en teléfono** (`width < 600`), igual que
  `~/Git/asoesd/EditorDeHorarios`. Nunca 400 ni negritas sintéticas en el display.
- `SchibstedGrotesk-VariableFont_wght.ttf` → familia **`MainFont`**.

Se cargan con `expo-font` en `src/app/_layout.tsx` (`useFonts`) y no se renderiza hasta tenerlas.

Colores (idénticos a la web, en `src/theme/tokens.ts`):

```
verde   #36e452    azul    #3cadff    lila  #bacefb    rojo  #fe3d46
negro   #040406    blanco  #fdfdfd
gris1   #f7f7f7    gris2   #e5e5e5    gris3 #afafaf
gris4   #777777    gris5   #4b4b4b
```

Escala de texto: título 40 (móvil) — el equivalente nativo exacto de la web es
`fontFamily: "TitleFont", fontWeight: "300", fontSize: 40, lineHeight: 46`; `h2` 28; cuerpo 16;
auxiliar 13. Esquinas rectas salvo pastillas. Fondo `blanco`, texto `negro`.

## 2. Componentes a entregar (`src/components/`)

`Screen` (SafeArea + scroll), `PageTitle` (TitleFont 300, 40px, padding horizontal 16),
`Button` (primario/secundario/fantasma, estados pressed/disabled/loading), `Card`, `Field`
(label + TextInput + error), `Badge`, `EmptyState`, `Sheet` (Modal nativo, backdrop, handle),
`Spinner`. Sin librerías de UI externas (`tamagui`, `gluestack`, etc. prohibidas).

Catálogo: pestaña **Inicio** del template muestra todos los componentes usados de verdad.

## 3. Login con VerificASO

- `src/lib/verificaso.ts`: `login(email, password)` → `POST {PUBLIC_VERIFICASO_URL}/api/app/login`
  devolviendo `{ token }`; `whoami(token)`; todas con `Authorization: Bearer`.
- `src/store/session.ts`: token en `expo-secure-store` (nunca en AsyncStorage), `login/logout/restore`.
- `src/app/entrar.tsx`: formulario email + contraseña, errores legibles, estados de carga.
- Guard: si no hay sesión y la ruta lo requiere → redirige a `/entrar`; si la hay → tabs.
- **Logout**: limpia token y cookies del webview.

La variable se lee de `process.env.EXPO_PUBLIC_VERIFICASO_URL`
(`https://verificaso.aedm.org.es` por defecto) y se documenta en `.env.example` y `app.json`.

## 4. Apertura de webs de la casa (webview con `?app=1`)

Regla de oro: **las webs que son de la AEDM se abren dentro de la app, con `?app=1`, y sin pedir
login otra vez**.

- `src/lib/appUrl.ts` → `toAppUrl(url)`: añade `app=1` a cualquier URL `*.aedm.org.es`
  (sin duplicar el parámetro, respetando query y hash).
- `src/lib/sessionUrl.ts` → `sessionUrl(rawUrl, token)` con el mismo contrato que la app ASO:
  - **VerificASO**: `/app/enter?token=<t>&next=<ruta>` (deja cookie y entra directo).
  - **VotaSO**: `?app=1&app_token=<t>`.
  - **Resto AEDM**: `?app=1`.
  - Dominios ajenos: navegador del sistema (`Linking.openURL`), nunca webview.
- `src/components/AedmWebView.tsx`: webview con `sharedCookiesEnabled`, `thirdPartyCookiesEnabled`,
  barra superior con título del sitio y botón cerrar, y recarga si el `onError` es de red.
- Pestaña **Webs** del template: lista de ejemplo (VotaSO, Centro de Asociados, Notas VerificASO)
  que abre cada una por `sessionUrl(...)`.

## 5. Reglas que heredarán las apps hechas con esta plantilla

- **VotaSO en modo app**: sus botones de administración y de cerrar sesión no se muestran
  (eso se resuelve en la web con `?app=1`; la app no tiene que hacer nada más).
- Ningún formulario de login dentro del webview: si falta token, se pide en la pantalla nativa
  `/entrar` y luego se reintenta la URL.

## 6. Criterio de cierre (no vale "creo que funciona")

1. `bun install` en verde.
2. `npx tsc --noEmit` sin errores; pega la salida real.
3. `npx expo export --platform android` termina en verde (es el build real de JS/Hermes).
4. `npx expo-doctor` sin problemas críticos.
5. Demuestra que las fuentes están empaquetadas: tras el export, `find dist -name "*.ttf"` debe
   listar los dos ficheros con sus tamaños (277088 y 177392 bytes).
6. Comprueba en el código que los tres casos de `sessionUrl` están cubiertos y escribe un test
   de Node (`node --test`) para `toAppUrl` y `sessionUrl` (no duplica `app=1`, no toca dominios
   ajenos, escapa el token).
7. `AGENTS.md` con la estructura, cómo se añade una pantalla nueva y cómo se cambia de app.

No instales ni compiles módulos nativos personalizados: si algo necesita código nativo, dilo y
para; el build real de Android lo hago yo con Android Studio.
