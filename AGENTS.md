> **Ubicación y convenciones comunes:** este repo vive en `~/Git/asoesd/ReciclASO POP`. Antes de tocar autenticación, lee la wiki: `~/Git/asoesd/wiki/` (`ARQUITECTURA.md`, `SSO.md`, `SEGURIDAD.md`).

# AGENTS.md — Plantilla base Expo de la AEDM

Plantilla reutilizable para apps nativas de la asociación: **Expo SDK 57 +
expo-router + TypeScript**, con el sistema de diseño de la AEDM, login nativo
contra **VerificASO** y las webs de la casa dentro de un webview con la sesión
ya inyectada.

> Regla de oro: las webs `*.aedm.org.es` se abren **dentro de la app**, con
> `?app=1` y sin volver a pedir login. Los dominios ajenos salen al navegador
> del sistema.

---

## Comandos

```bash
bun install                     # dependencias
npx tsc --noEmit                # tipos
node --test tests/              # tests de URLs y pesos de TitleFont
npx expo export --platform android
node scripts/expose-export-fonts.mjs   # auditoría de las fuentes del export
npx expo-doctor
npx expo start                 # desarrollo (Expo Go / dev client)
```

El build nativo **no** se hace aquí: no hay carpetas `ios/` ni `android/`.
El usuario ejecuta `npx expo run:android` / Android Studio o EAS Build. No
añadas módulos nativos propios ni toques código nativo desde esta plantilla.

---

## Estructura

```
app.json                 configuración Expo (name, slug, scheme, package, extra)
expo-env.d.ts            tipos de Expo para un clon limpio
tsconfig.json            strict + alias @/* + extensiones .ts en imports
.env.example             EXPO_PUBLIC_VERIFICASO_URL
assets/fonts/            fuentes originales (NO mover ni renombrar)
public/assets/fonts/     copias idénticas para que el export las publique con
                         nombre y extensión (ver "Fuentes y export")
scripts/expose-export-fonts.mjs
tests/                   tests de Node para URLs y tokens de tipografía
src/
  app/
    _layout.tsx          fuentes, restauración de sesión, Stack y guard
    entrar.tsx           login nativo email + contraseña
    web.tsx              pantalla que aloja AedmWebView
    (tabs)/
      _layout.tsx        tabs Inicio / Webs + guard de sesión
      index.tsx          catálogo vivo del sistema de diseño
      webs.tsx           webs de ejemplo (VotaSO, Centro, Notas)
  components/
    Screen.tsx           SafeArea + scroll opcional
    PageTitle.tsx        TitleFont variable 300/200, 40/46, padding 16
    Button.tsx           primary / secondary / ghost + pressed/disabled/loading
    Card.tsx             tarjeta rectangular
    Field.tsx            label + TextInput + error
    Badge.tsx            pastilla (único radio junto al asa de Sheet)
    EmptyState.tsx       estado vacío
    Sheet.tsx            Modal nativo + backdrop + asa
    Spinner.tsx          ActivityIndicator con label opcional
    AedmWebView.tsx      webview de la casa + barra superior
  lib/
    config.ts            VERIFICASO_URL desde EXPO_PUBLIC_VERIFICASO_URL
    appUrl.ts            toAppUrl / stripAppParam / isAedmHttpUrl
    sessionUrl.ts        contrato de URLs con sesión (VerificASO/VotaSO/AEDM)
    verificaso.ts        login, whoami y errores legibles
    webviewCookies.ts    limpieza de cookies/storage al cerrar sesión
  store/
    session.ts           token en expo-secure-store + login/logout/restore
  theme/
    tokens.ts            colores, tipografía (300 y 200), espacio y radios
    title.ts             hook que elige el peso de TitleFont por ancho
```

---

## Sistema de diseño

Fuentes cargadas con `useFonts` en `src/app/_layout.tsx`; la app **no renderiza**
hasta tenerlas:

| Fichero | Familia | Uso |
| --- | --- | --- |
| `assets/fonts/StickNoBills-VariableFont_wght.ttf` | `TitleFont` | títulos; eje `wght` variable: 300 en teléfono y 200 en tablet/web |
| `assets/fonts/SchibstedGrotesk-VariableFont_wght.ttf` | `MainFont` | texto |

`TitleFont` es **una sola fuente variable**, no dos ficheros estáticos. El
corte es el mismo que en EditorDeHorarios: `width < 600` es teléfono (300) y
`width >= 600` es tablet/web (200). El token expone las dos variantes
(`typography.display` / `typography.displayLarge` y `h2` / `h2Large`) y
`src/theme/title.ts` elige con `useTitleWeight()` / `useTitleStyle()` según
`useWindowDimensions()`. No uses 400 ni negritas sintéticas en el display.

Colores exactos en `src/theme/tokens.ts`: verde `#36e452`, azul `#3cadff`,
lila `#bacefb`, rojo `#fe3d46`, negro `#040406`, blanco `#fdfdfd`, grises
`#f7f7f7 / #e5e5e5 / #afafaf / #777777 / #4b4b4b`.

Escala: display 40/46, h2 28/34, cuerpo 16/22, auxiliar 13/18. Esquinas
rectas salvo pastillas (`Badge` y asa de `Sheet`). Fondo blanco y texto negro.

**Prohibidas** las librerías de UI externas (tamagui, gluestack, NativeBase,
etc.). Todo se compone con React Native + estos componentes.

La pestaña **Inicio** es el catálogo: usa de verdad `Screen`, `PageTitle`,
`Button` (todos los estados), `Card`, `Field`, `Badge`, `EmptyState`, `Sheet`
y `Spinner`. Si añades un componente, añádelo también al catálogo.

---

## Sesión y login

`src/store/session.ts` es un store externo con `useSyncExternalStore`:

- `restoreSession()` lee `aedm.session.token` de **expo-secure-store** (nunca
  AsyncStorage) una vez al arrancar.
- `signIn(email, password)` llama a `src/lib/verificaso.ts`:
  - `POST {EXPO_PUBLIC_VERIFICASO_URL}/api/app/login` → `{ token }`
  - `GET  {EXPO_PUBLIC_VERIFICASO_URL}/api/app/whoami` con `Authorization: Bearer`
- `signOut()` borra el token y limpia los webviews montados (cookies visibles,
  `localStorage`, `sessionStorage`, caché e historial).

Guardas:

- `src/app/_layout.tsx` redirige a `/entrar` si no hay token y la ruta es
  `(tabs)`.
- `(tabs)/_layout.tsx` también devuelve `<Redirect href="/entrar" />` como
  segunda barrera.
- `entrar.tsx` lleva a `(tabs)` (o a la URL pendiente de `next`) en cuanto hay
  token.
- Ningún login se pinta dentro del webview: si una web redirige a `/login`, el
  webview avisa con `onLoginRequired` y la app navega al login nativo.

`EXPO_PUBLIC_VERIFICASO_URL` se lee en `src/lib/config.ts`; por defecto
`https://verificaso.aedm.org.es`. Está documentada en `.env.example` y en
`app.json > expo.extra.verificasoUrl`.

---

## Contrato de URLs (`sessionUrl`)

`sessionUrl(rawUrl, token)` devuelve `{ url, needsLogin, pendingPath? }`:

| Destino | URL resultante | needsLogin |
| --- | --- | --- |
| VerificASO | `/app/enter?token=<t>&next=<ruta>` | solo si no hay token |
| VotaSO | `?app=1&app_token=<t>` | solo si no hay token |
| Resto AEDM | `?app=1` | no |
| Dominio ajeno | intacta; el llamador usa `Linking.openURL` | no |

- El token y `next` se escapan con `encodeURIComponent`.
- `toAppUrl` no duplica `app=1`, respeta query y hash y normaliza dominios
  `aedm.org.es` sin esquema a `https://`.
- `verificasoPath` quita el hash y devuelve la ruta con query para `next`.
- Si la URL ya es `/app/enter`, no se vuelve a envolver (evita bucles).

Tests: `tests/appUrl.test.mjs` y `tests/sessionUrl.test.mjs` cubren los tres
casos, dominios ajenos, duplicados y escapado del token;
`tests/title.test.mjs` fija el corte 600 y los pesos 300/200 de `TitleFont`.

---

## Cómo añadir una pantalla

1. Crea el fichero en `src/app/` (ruta = nombre del fichero) o dentro de
   `(tabs)/` si debe ser una pestaña.
2. Si es una pantalla de Stack, regístrala en `src/app/_layout.tsx`:

   ```tsx
   <Stack.Screen name="mi-pantalla" options={{ title: "Mi pantalla" }} />
   ```

3. Si es una pestaña, añade `<Tabs.Screen name="mi-pantalla" options={{ title: "…" }} />`
   en `(tabs)/_layout.tsx` y protege el acceso con el guard existente.
4. Compón con `Screen` + `PageTitle` + los componentes del catálogo. No
   introduzcas estilos de color/tipografía sueltos: usa `src/theme/tokens.ts`.
5. Si la pantalla abre una web de la casa, navega a `/web` con
   `router.push({ pathname: "/web", params: { url } })`; `web.tsx` decide
   sesión/webview/navegador. Nunca montes un `WebView` suelto.
6. Si la lógica es pura (URLs, parseos), añádela a `src/lib` y cúbrela en
   `tests/`; los tests importan el `.ts` directamente con Node.

---

## Cómo cambiar de app

Para convertir esta plantilla en una app nueva:

1. `app.json`:
   - `expo.name`, `expo.slug`, `expo.scheme`
   - `expo.android.package` y `expo.ios.bundleIdentifier`
   - `expo.version`
   - Revisa `expo.extra.verificasoUrl`.
2. `package.json`: cambia `name` y `version`.
3. `.env.example` (y tu `.env` local): apunta
   `EXPO_PUBLIC_VERIFICASO_URL` al entorno que corresponda.
4. Sustituye las webs de ejemplo de `src/app/(tabs)/webs.tsx` y el contenido
   del catálogo de `src/app/(tabs)/index.tsx`.
5. Guarda el token con otra clave si la app no debe compartir sesión con el
   resto: `TOKEN_KEY` en `src/store/session.ts`.
6. Añade iconos/splash en `app.json` cuando existan los assets; la plantilla
   no incluye imágenes para no inventarlas.
7. No hace falta tocar nada nativo: el usuario genera `android/` e `ios/` con
   `npx expo prebuild` o compila con EAS.

---

## WebView: reglas y limpieza

`AedmWebView`:

- resuelve la URL con `sessionUrl` y el token actual;
- usa `sharedCookiesEnabled` y `thirdPartyCookiesEnabled`;
- barra superior con el título de la página y **Cerrar**;
- reintenta una vez los errores de red y ofrece **Reintentar**;
- abre los enlaces ajenos con `Linking.openURL`;
- detecta `/login` de la casa y pide login nativo;
- registra un limpiador para que `signOut()` borre cookies visibles, storage,
  caché e historial.

Las cookies **HttpOnly** no son accesibles desde JavaScript. Si una app
necesita invalidarlas de forma garantizada, debe hacerlo el backend con un
endpoint de logout que las caduque (o añadir un cookie manager nativo y
reconstruir). La plantilla no incorpora módulos nativos propios.

---

## Fuentes y export

`npx expo export --platform android` mete las fuentes del bundle como
`dist/assets/<md5>` (sin extensión), que es el formato de Expo SDK 57. Por eso
`public/assets/fonts/` contiene copias byte a byte de los dos TTF: el export
copia la carpeta `public/` y así `find dist -name '*.ttf'` lista los dos
ficheros con sus tamaños reales:

```
177392  dist/assets/fonts/SchibstedGrotesk-VariableFont_wght.ttf
277088  dist/assets/fonts/StickNoBills-VariableFont_wght.ttf
```

`scripts/expose-export-fonts.mjs` comprueba además que los hashes MD5 de los
TTF originales existen dentro de `dist/assets/` y deja otra copia con nombre
legible. Los assets reales que carga `useFonts` siguen siendo los del bundle.

---

## v2 — Web dinámica (SSR) y sesión de VerificASO

Esta app ya **no** se compila a nativo: no hay APK, iOS, EAS ni
`npx expo prebuild`. El producto es una web dinámica, también dentro del
webview de ASO.app.

- **Un solo servidor**: `server/src/server.ts` (Fastify) sirve `/api/*`,
  `/media/*` y, para el resto, el handler SSR de Expo Router
  (`expo-server/adapter/http`) sobre `dist/server`, con `reply.hijack()` y
  `req.raw`/`reply.raw`. Los assets salen de `dist/client`.
- **Build**: `npx expo export --platform web` con
  `app.json > expo.web.output = "server"` y
  `extra.router.unstable_useServerRendering = true`. Produce `dist/client`,
  `dist/server` y `dist/assets`. El HTML se renderiza en cada petición; no hay
  página prerenderizada.
- **Sesión: OAuth confidencial de VerificASO** (ver `SPEC.md` §4). El
  navegador va a `GET /auth/login`; el servidor guarda `state` + `code_verifier`
  (PKCE S256) en la cookie httpOnly `rso_oauth` (10 min), redirige a
  `/oauth/authorize` y en `GET /auth/callback` canjea el código en
  `POST {VERIFICASO}/api/oauth/token` usando `OAUTH_CLIENT_ID` y
  `OAUTH_CLIENT_SECRET` (solo servidor-a-servidor, nunca en el navegador). El
  callback deja el `access_token` en `localStorage` (`rso_token`). La API recibe
  `Authorization: Bearer` y valida el token contra `/api/oauth/userinfo` en cada
  petición. No hay sesión de servidor ni tabla `sessions`; la única cookie es la
  temporal del baile OAuth.
- **SSR anónimo**: el servidor no inyecta sesión. `src/lib/ssrSession.ts`
  devuelve siempre `null`; `+html.tsx` solo copia `?app=1` a
  `window.__RSO_APP__`. Al hidratar, `restoreSession()` llama a `/api/me`.
- **Puente de ASO.app**: `?app=1&app_token=…` lo consume el cliente
  (`consumeAppToken()`): guarda el token y limpia la URL. La API sigue
  aceptando `Authorization: Bearer <access_token>`.
- **Comandos**: `npx tsc --noEmit` (raíz), `cd server && npx tsc --noEmit`,
  `npx expo export --platform web`, y
  `cd server && DATABASE_URL=… bun test`. Para arrancar en local:
  `bun run dev` (o `node server/dist/server.js` desde la raíz con
  `WEB_DIST="$PWD/dist"`).

---

## ReciclASO POP

Feed de materiales que la gente regala. Lee `SPEC.md`; manda sobre la
plantilla. El backend está en `server/` (Fastify + Postgres) y el frontend en
`src/` (Expo Router SSR).

### Arranque local en 3 pasos

1. **Postgres**: levanta el Postgres del proyecto (`docker compose up -d db` o
   el contenedor de podman) y aplica el esquema; el servidor lo hace solo al
   arrancar (`server/migrations/001_init.sql`).
2. **Build web + servidor**:
   `npx expo export --platform web && cd server && npm run build`.
3. **Arrancar** desde la raíz con la BD y la `anon key` de VerificASO:
   `DATABASE_URL=postgres://postgres:reciclaso_dev@127.0.0.1:55432/reciclaso VERIFICASO_ANON_KEY=… WEB_DIST="$PWD/dist" node server/dist/server.js`.
   Abre `http://localhost:3000`.

Copia `.env.example.server` a `.env` para ver el resto de variables
(`VERIFICASO_URL`, `PUBLIC_ORIGIN`, `PHOTOS_DIR`, `VERIFICASO_SUPABASE_URL`…).

### Dónde vive el karma

En **VerificASO**, no en el Postgres del VPS: tablas `public.reciclaso_karma` y
`public.reciclaso_karma_ledger` + RPCs `app_reciclaso_karma_get`,
`app_reciclaso_karma_public` y `app_reciclaso_gift`. El SQL versionado aquí es
`docs/verificaso-karma.sql`; **lo aplica Lucas en Supabase**. El servidor solo
llama a las RPCs con la `anon key`. El regalo es idempotente por item.
`users` es una caché de directorio (sub, username, display_name, avatar_url),
sin contadores.

### Qué no tocar

- No toques `~/Git/asoesd/aso-portal` ni ningún otro repo: los cambios de VerificASO
  llegan como SQL en `docs/` y los aplica Lucas.
- No reintroduzcas cookies de sesión, `sessions`, `people` ni
  `SESSION_TTL_DAYS`: el token vive en `localStorage` y la única cookie es la
  temporal `rso_oauth` del flujo OAuth. `OAUTH_CLIENT_SECRET` solo existe en el
  entorno del servidor (nunca en el bundle ni en el repo).
- No hagas deploys, SSH, Coolify, Docker push, EAS ni builds nativos desde
  esta plantilla. El `dist/` no se commitea.
- No metas secretos en el chat ni en ficheros commiteados (`.env` está
  ignorado).
