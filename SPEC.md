# SPEC — ReciclASO POP

Mini app de la AEDM: **feed de materiales** que la gente regala (una tabla de madera que te sobra,
un bote de barniz a medias…). Prueba de concepto desplegada en el VPS con Coolify y abierta dentro
de **ASO.app**, en su webview, con la sesión de VerificASO.

> El contrato de la plantilla original (sistema de diseño, login nativo, webviews) está en
> `SPEC-plantilla-expo.md` y `AGENTS.md`. Este documento manda para el producto.

---

## 1. Alcance de la prueba de concepto

Dentro:

- feed público de materiales con **título, descripción y hasta 3 fotos**;
- publicar sin salir de la app, **solo con sesión de VerificASO**;
- **karma**: +1 por regalar material, −1 por recibirlo, arranque en **5**; puede quedar negativo;
- el autor marca un item como **regalado** (elige receptor → se transfiere el karma) o lo **borra**;
- perfil propio y perfil público (karma + materiales publicados).

Fuera (documentado, no se implementa aún):

- opciones de contacto (chat, email, teléfono): **no existen**. El diseño deja hueco para ellas;
- notificaciones push, moderación, reportes, búsqueda avanzada, edición de items;
- karma en el perfil de VerificASO: fase aparte (`aso-portal` + Supabase);
- app nativa publicada: por ahora se consume como **build web** dentro del webview de ASO.app.

## 2. Reglas de visibilidad (no negociables)

| | Anónimo (sin sesión) | Con sesión |
|---|---|---|
| Ver el catálogo (items + fotos) | sí | sí |
| Ver `@usuario`, nombre ni foto de quien publica | **no** | sí |
| Ver opciones de contacto | no existen todavía | no existen todavía |
| Publicar / regalar / borrar | no | solo el autor sobre sus items |

- «Anónimo» es el estado real: el feed se puede leer sin cookie. Nunca se envía el `sub` ni el
  `username` del autor en la respuesta del feed si no hay sesión: se resuelve **en el servidor**,
  no ocultando en el cliente.
- Publicar/regalar/borrar sin sesión → `401` con mensaje legible, y la UI muestra la tarjeta
  «Entra con VerificASO» (nunca un formulario de login propio dentro del webview).

## 3. Arquitectura

**Web dinámica, solo web.** Nada de APK ni iOS: el repo no se compila a nativo ni usa EAS; la app
vive en el navegador y, dentro de ASO.app, en su webview. El HTML se renderiza **en el servidor en
cada petición** (Expo Router `web.output: "server"`, server rendering), no un export estático.

Un solo dominio y un solo contenedor de aplicación: **Fastify** hace de servidor Node y encadena,
en este orden, la API (`/api/*`), las fotos (`/media/*`), las rutas de OAuth (`/auth/*`) y el handler
SSR de Expo Router para el resto. Así no hay CORS y la cookie de sesión es de primera parte.

```
Coolify (VPS)  docker compose
├── app      Node 22 + Fastify + SSR de Expo Router → /, /api/*, /media/*, /auth/*
├── db       postgres:16                            → volumen pgdata
└── volumen  fotos                                  → /data/photos (servido por la API)
```

- Migraciones SQL versionadas en `server/migrations/NNN_*.sql`, aplicadas al arranque de forma
  idempotente (tabla `schema_migrations`).
- El HTML de la app sale del servidor; `EXPO_PUBLIC_API_URL` = `/api` (mismo origen).
- La build de producción es `npx expo export --platform web` con `web.output: "server"` (produce
  cliente + bundle de servidor) y el `dist/` se copia a la imagen en el build de Docker. El `dist/`
  de Expo no se commitea.
- En local: `bun run dev` levanta el servidor en `http://localhost:3000` con el OAuth real.

## 4. Sesión: OAuth de VerificASO (authorization code + PKCE) y puente del webview

La sesión **no** se inventa aquí: ReciclASO POP es un **cliente OAuth de VerificASO**
(`client_id = reciclaso`, cliente público, PKCE S256, scopes `identity profile.name`), como
EdHorario. El intercambio de código se hace **en el servidor**; el `access_token` no toca el JS.

Flujo en navegador (local y producción):

1. `GET /auth/login` → genera `code_verifier` + `state` (se guardan en cookie httpOnly de corta
   duración), `code_challenge = BASE64URL(SHA256(verifier))` y redirige a
   `{VERIFICASO_URL}/oauth/authorize?response_type=code&client_id=reciclaso&redirect_uri=<PUBLIC_ORIGIN>/auth/callback&scope=identity%20profile.name&state=…&code_challenge=…&code_challenge_method=S256`.
2. VerificASO devuelve `GET /auth/callback?code=…&state=…`; se valida el `state` (comparación en
   tiempo constante) y se canjea el código con `POST {VERIFICASO_URL}/api/oauth/token`
   (`grant_type=authorization_code`, `code`, `redirect_uri`, `client_id`, `code_verifier`).
3. Con el `access_token`: `GET {VERIFICASO_URL}/api/oauth/userinfo` → `sub`, `username`,
   `nombre`, `picture`. `upsert` en `people` (karma inicial 5 si es nuevo), sesión opaca propia,
   cookie **`rso_session` HttpOnly, SameSite=Lax, Secure en https** y `302` a `/`.
4. `GET /auth/logout` (y `POST /api/session/logout`) borran cookie y sesión.

Dentro del webview de ASO.app (Google bloquea los logins en webview) se mantiene el **puente** del
ecosistema: `GET /?app=1&app_token=<access_token>` valida el token contra
`{VERIFICASO_URL}/api/oauth/userinfo`, crea la misma sesión y redirige a `/?app=1` para que el token
no se quede en la URL. Si el token no vale, la app sigue en anónimo.

La API también acepta `Authorization: Bearer <token opaco>` para pruebas desde terminal.

`?app=1` en la UI: sin cabecera propia de web, sin footer, `safe-area-inset` y sin ningún chrome de
web; el título de página usa `PageTitle` (TitleFont 300, 40/46 en móvil).

## 5. Modelo de datos (Postgres)

```sql
people (
  sub            text primary key,          -- sub de VerificASO
  username       text,                      -- sin @, null si no tiene
  display_name   text,
  avatar_url     text,                      -- picture de VerificASO (?format=png)
  karma_initial  int not null default 5,
  karma_given    int not null default 0,    -- suma de +1 por regalar
  karma_received int not null default 0,    -- suma de −1 por recibir
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (lower(username))
);

items (
  id          uuid primary key default gen_random_uuid(),
  author_sub  text not null references people(sub),
  title       text not null check (char_length(title) between 3 and 80),
  description text not null check (char_length(description) between 3 and 600),
  status      text not null default 'disponible' check (status in ('disponible','regalado','borrado')),
  receiver_sub text references people(sub),
  gifted_at   timestamptz,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now()
);

item_photos (
  id       uuid primary key default gen_random_uuid(),
  item_id  uuid not null references items(id) on delete cascade,
  position smallint not null check (position between 1 and 3),
  file     text not null,                   -- nombre en el volumen
  bytes    int not null,
  width    int not null, height int not null,
  unique (item_id, position)
);

karma_events (
  id           uuid primary key default gen_random_uuid(),
  item_id      uuid not null unique references items(id),   -- 1 evento por item
  giver_sub    text not null references people(sub),
  receiver_sub text not null references people(sub),
  created_at   timestamptz not null default now(),
  check (giver_sub <> receiver_sub)
);

sessions (
  token_hash text primary key,               -- sha256 del token opaco
  sub        text not null references people(sub),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
```

Karma total **siempre se calcula**: `karma_initial + karma_given - karma_received`. Las columnas
`karma_*` son contadores desnormalizados que solo escribe la transacción de regalo; la fuente de
verdad auditable es `karma_events`. Un item solo puede regalarse **una vez** (`unique(item_id)`),
así que un doble clic o un reintento no mueve el karma dos veces.

## 6. API (todas JSON salvo fotos)

Públicas:

- `GET /api/feed?cursor=<created_at,id>&limit=20`
  → `{ items: [{ id, title, description, status, created_at, photos: [{ id, w, h }], author: null | { username, display_name, avatar_url } }], nextCursor }`
  `author` es **`null` sin sesión**. Sin items `borrado`. `regalado` sí aparece, con su badge.
- `GET /api/items/:id` → mismo shape + `author` según sesión.
- `GET /media/:photoId` → bytes WebP, `Cache-Control: public, max-age=31536000, immutable`.
- `GET /api/people/:username` → `{ username, karma: { initial, given, received, total }, items: [...], isMe }`
  Sin sesión: solo `username` + karma + items (los materiales son públicos) y **sin** avatar.

Con sesión (cookie o Bearer):

- `GET /api/me` → `{ sub, username, display_name, avatar_url, karma: { initial, given, received, total }, items: [...], myItems: [...] }`
- `POST /api/items` — `multipart/form-data`: `title`, `description`, `photos` (1–3 archivos)
  → `201 { item }`. Valida: título 3–80, descripción 3–600, 1–3 fotos, cada una ≤ 8 MB de entrada.
  Reencoda **siempre** en servidor con `sharp` a WebP (lado mayor ≤ 1600 px, calidad hasta que
  pese ≤ 150 KB, mínimo 40), quita EXIF y calcula `width`/`height` reales.
- `POST /api/items/:id/gift` — `{ receiver: "@usuario" | "<sub>" }` → `200 { item, karma }`.
  Solo el autor; solo si `status = 'disponible'`; el receptor debe existir en `people`
  (si no existe → `404 receptor_desconocido`). Efecto: `status='regalado'`, `giver +1`,
  `receiver −1`, fila en `karma_events`, todo en **una transacción**.
- `POST /api/items/:id/delete` → `200 { item }`. Solo el autor. Soft delete (`status='borrado'`).
  Un item regalado **no** se puede borrar (el karma ya se movió) → `409 ya_regalado`.
- `POST /api/session/logout` → `204`, borra cookie y sesión.

Errores: `{ error: "<codigo_snake>", message: "<texto legible en español>" }` y códigos HTTP
honestos (401 / 403 / 404 / 409 / 413 / 422 / 429). Nunca un 500 mudo: se registra el error real.

Rótulos de la UI para el karma: `«N karma por regalar material»`, `«−M karma por recibir material»`,
`«total: K karma»`.

## 7. Pantallas

Tab inferior de 3: **Feed · Publicar · Perfil** (componentes del design system AEDM; esquinas
rectas, `blanco #fdfdfd`, `negro #040406`, verde `#36e452` para la acción principal).

1. **Feed** — lista de tarjetas: primera foto (o hueco gris con `EmptyState` si no hay), título,
   descripción corta y estado. Si hay sesión, `@usuario` + avatar pequeño del autor. Pull-to-refresh
   y scroll infinito con `nextCursor`. CTA «Publicar algo» arriba.
2. **Item** — ficha con las 3 fotos en carrusel, descripción completa, autor (solo con sesión) y,
   si eres el autor y está disponible, los botones **Regalar** y **Borrar**.
3. **Publicar** — título, descripción, hasta 3 fotos (input de cámara/fichero; se recomprimen en el
   cliente a WebP antes de subir), botón Publicar con estados loading/error. Sin sesión: tarjeta
   «Entra con VerificASO desde ASO.app».
4. **Perfil** — `@usuario`, bloque de karma con las tres líneas y **lista de mis materiales** con
   acciones Regalar/Borrar. «Cerrar sesión» solo en web (`?app=1` lo oculta).

Regalar abre una hoja (`Sheet`) con un campo de búsqueda por `@usuario` y confirmación explícita:
«Vas a dar este material a @x: tú +1 karma, @x −1 karma. No se puede deshacer.»

## 8. Despliegue

- `docker-compose.yml` + `Dockerfile` en el repo, pensados para Coolify (un servicio `app`, uno
  `db`, volumen de fotos montado en `/data/photos`).
- Variables: `DATABASE_URL`, `VERIFICASO_URL`, `PUBLIC_ORIGIN`, `PHOTOS_DIR`, `SESSION_TTL_DAYS`,
  `NODE_ENV`, `PORT`.
- Healthcheck `GET /api/health` → `{ ok: true, db: true, version }`.
- Dominio previsto: `reciclaso.aedm.org.es` (se confirma antes de tocar DNS).

## 9. Criterios de cierre (verificables, sin fe ciega)

1. `cd server && bun run typecheck` (o `npx tsc --noEmit`) sin errores.
2. `bun test` en `server/`: como mínimo — karma inicial 5, regalo +1/−1 una sola vez, autoregalo
   rechazado, borrar item regalado rechazado, feed anónimo sin `author`, límites de fotos.
3. Levantado en local contra un Postgres de verdad (podman): publicar con 3 fotos devuelve `201`,
   las fotos se sirven desde `/media/:id` con su tamaño real y ≤ 150 KB, y el karma del perfil
   cuadra con `karma_events`.
4. `npx tsc --noEmit` y `npx expo export --platform web` en verde, y la app servida se ve a 390 px
   sin chrome de web con `?app=1` (captura).
5. `docker build` de la imagen pasa (verificado en local antes de Coolify).
