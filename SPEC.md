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

- opciones de contacto más allá del chat de ASO.app: email, teléfono y mensajería propia **no existen**;
  con sesión iniciada, la ficha del material ofrece **Contactar**, que abre
  `asoapp://chat/user/<@usuario>` (chat 1-1 nativo de ASO.app) con el autor;
- notificaciones push, moderación, reportes, búsqueda avanzada, edición de items;
- que la web de VerificASO pinte ese karma en el perfil: fase aparte (`aso-portal`);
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
en este orden, la API (`/api/*`), las fotos (`/media/*`), el OAuth de servidor (`/auth/login` y
`/auth/callback`) y el handler SSR de Expo Router para el resto. Así no hay CORS. **No hay cookie
de sesión**: solo la cookie temporal httpOnly `rso_oauth` del baile OAuth (state + verifier, 10
min); cada llamada autenticada lleva `Authorization: Bearer`.

```
Coolify (VPS)  docker compose
├── app      Node 22 + Fastify + SSR de Expo Router → /, /api/*, /media/*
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

## 4. Sesión: OAuth de VerificASO con canje en el servidor

ReciclASO POP es un **cliente OAuth confidencial de VerificASO** (creado en el
panel Admin → Apps OAuth, con `client_id` `sp_cid_…` y `client_secret`). El
canje del código usa el secreto y ocurre SOLO servidor-a-servidor; el navegador
nunca lo ve. El `access_token` resultante se guarda en `localStorage` y viaja
como `Bearer` en cada petición (igual que EditorDeHorarios).

Flujo en navegador (local y producción):

1. El botón «Entrar con VerificASO» navega a `GET /auth/login`. El servidor
   genera `code_verifier` + `state` (cookie httpOnly `rso_oauth`, 10 min) y
   redirige 302 a `{VERIFICASO_URL}/oauth/authorize?response_type=code&`
   `client_id=<OAUTH_CLIENT_ID>&redirect_uri=<PUBLIC_ORIGIN>/auth/callback&`
   `scope=identity%20profile.name%20profile.username&state=…&code_challenge=…&`
   `code_challenge_method=S256`.
2. VerificASO devuelve `GET /auth/callback?code=…&state=…` **al servidor**, que
   valida el `state`, canjea el código con `POST {VERIFICASO_URL}/api/oauth/token`
   (`grant_type`, `code`, `redirect_uri`, `client_id`, `client_secret`,
   `code_verifier`) y valida el token contra `/api/oauth/userinfo`.
3. El servidor responde una página mínima que guarda el `access_token` en
   `localStorage` (`rso_token`) y redirige a `/` (o a `?next=`). Cada petición
   a la API manda `Authorization: Bearer *** el servidor lo valida en cada
   petición contra userinfo y hace upsert en `users` (caché de directorio).
4. `logout()` borra el token de `localStorage`; no hay llamada de red ni cookie
   que invalidar. El `access_token` caduca en VerificASO.

Dentro del webview de ASO.app (Google bloquea los logins en webview) se mantiene
el **puente** del ecosistema: la app abre `/?app=1&app_token=<access_token>`,
`consumeAppToken()` lo guarda en `localStorage` y limpia `app_token` de la URL.
Si el token no vale, `GET /api/me` responde 401 y la app sigue en anónimo.

`?app=1` en la UI: sin cabecera propia de web, sin footer, `safe-area-inset` y sin ningún chrome de
web; el título de página usa `PageTitle` (TitleFont 300, 40/46 en móvil). En app mode no se ofrece
«Cerrar sesión».

## 5. Modelo de datos

La BD del VPS es solo el contenido. **El karma vive en VerificASO** (Supabase): tablas
`public.reciclaso_karma` y `public.reciclaso_karma_ledger`, más las RPCs de
`docs/verificaso-karma.sql`. El SQL se aplica en el panel de VerificASO; aquí solo se versiona.

```sql
users (                       -- caché de directorio, NO es login ni tiene contadores
  sub          text primary key,
  username     text,          -- sin @, puede cambiar en VerificASO
  display_name text,
  avatar_url   text,          -- picture de VerificASO (?format=png)
  updated_at   timestamptz not null default now()
);
create unique index users_username_lower_idx on users (lower(username));

items (
  id          uuid primary key default gen_random_uuid(),
  author_sub  text not null references users(sub),
  title       text not null check (char_length(title) between 3 and 80),
  description text not null check (char_length(description) between 3 and 600),
  status      text not null default 'disponible' check (status in ('disponible','regalado','borrado')),
  receiver_sub text references users(sub),
  gifted_at   timestamptz,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now()
);

item_photos (
  id       uuid primary key default gen_random_uuid(),
  item_id  uuid not null references items(id) on delete cascade,
  position smallint not null check (position between 1 and 3),
  file     text not null,     -- nombre en el volumen
  bytes    int not null,
  width    int not null, height int not null,
  unique (item_id, position)
);

karma_events (                -- auditoría local, una fila por item regalado
  id           uuid primary key default gen_random_uuid(),
  item_id      uuid not null unique references items(id),
  giver_sub    text not null references users(sub),
  receiver_sub text not null references users(sub),
  created_at   timestamptz not null default now(),
  check (giver_sub <> receiver_sub)
);
```

No existen las tablas `sessions` ni `people`: no hay sesión propia. `users` es solo una caché para
resolver `@usuario` y pintar autores; no guarda karma ni contadores.

Karma total siempre calculado en VerificASO: `5 + given − received` (puede ser negativo). El regalo
es **idempotente por item** en la RPC `app_reciclaso_gift` (ledger con `item_id` único): un doble
clic o un reintento no mueve el karma dos veces. Las otras dos RPCs son
`app_reciclaso_karma_get(p_token_hash)` y `app_reciclaso_karma_public(p_username)`.

## 6. API (todas JSON salvo fotos)

Todas las rutas viven en el mismo origen. La autenticación es **siempre**
`Authorization: Bearer <access_token de VerificASO>`; no hay cookie.

Públicas:

- `GET /api/feed?cursor=<created_at,id>&limit=20`
  → `{ items: [{ id, title, description, status, created_at, photos: [{ id, w, h }], author: null | { username, display_name, avatar_url } }], nextCursor }`
  `author` es **`null` sin Bearer válido**. Sin items `borrado`. `regalado` sí aparece, con su badge.
- `GET /api/items/:id` → mismo shape + `author` según el Bearer.
- `GET /media/:photoId` → bytes WebP, `Cache-Control: public, max-age=31536000, immutable`.
- `GET /api/people/:username` → `{ username, karma: { initial, given, received, total }, items: [...], isMe }`
  Sin sesión: solo `username` + karma (leído de VerificASO) + items; **sin** avatar.
- `GET /api/health` → `{ ok: true, db: true, version }`.

Con Bearer válido:

- `GET /api/me` → `{ sub, username, display_name, avatar_url, karma: { initial, given, received, total }, items: [...], myItems: [...] }`
- `POST /api/items` — `multipart/form-data`: `title`, `description`, `photos` (1–3 archivos)
  → `201 { item }`. Valida: título 3–80, descripción 3–600, 1–3 fotos, cada una ≤ 8 MB de entrada.
  Reencoda **siempre** en servidor con `sharp` a WebP (lado mayor ≤ 1600 px, calidad hasta que
  pese ≤ 150 KB, mínimo 40), quita EXIF y calcula `width`/`height` reales.
- `POST /api/items/:id/gift` — `{ receiver: "@usuario" | "<sub>" }` → `200 { item, karma }`.
  Solo el autor; solo si `status = 'disponible'`; el receptor debe existir en VerificASO
  (si no existe → `404 receptor_desconocido`). Efecto: la RPC mueve el karma (`giver +1`,
  `receiver −1`) de forma idempotente y, en la misma transacción local, el item pasa a
  `status='regalado'` y se apunta en `karma_events`.
- `POST /api/items/:id/delete` → `200 { item }`. Solo el autor. Soft delete (`status='borrado'`).
  Un item regalado **no** se puede borrar (el karma ya se movió) → `409 ya_regalado`.

No existe `POST /api/session/logout`: cerrar sesión es local (borrar el token).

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

**Escritorio (≥ 960 px, fuera de `?app=1`):** layout tipo Wallapop con cabecera
blanca (marca, buscador con filtro/orden en cliente, Entrar/Perfil y Publicar),
barra de filtros (Todo · Disponibles · Regalados), rejilla de tarjetas con foto
cuadrada y pills «Regalo»/«Gratis» y ficha en dos columnas (galería + tarjeta
de acción, autor y karma). En móvil y dentro de ASO.app se mantiene el layout
anterior. Con sesión, si el material está disponible y no es propio y el autor
tiene `@usuario`, aparece **Contactar** (web: `<a href="asoapp://chat/user/<@usuario>">`,
que el webview de ASO.app intercepta para abrir el chat nativo).

## 8. Despliegue

- `docker-compose.yml` + `Dockerfile` en el repo, pensados para Coolify (un servicio `app`, uno
  `db`, volumen de fotos montado en `/data/photos`).
- Variables reales: `DATABASE_URL`, `VERIFICASO_URL`, `PUBLIC_ORIGIN`, `PHOTOS_DIR`, `NODE_ENV`,
  `PORT`, `WEB_DIST=./dist`, `VERIFICASO_SUPABASE_URL`, `VERIFICASO_ANON_KEY`, `APP_VERSION`,
  `LOG_LEVEL`, `OAUTH_CLIENT_ID` y `OAUTH_CLIENT_SECRET` (estos dos solo en el servidor; el
  redirect URI registrado en VerificASO es `<PUBLIC_ORIGIN>/auth/callback`). En compose, además,
  `POSTGRES_DB` / `POSTGRES_USER` / `POSTGRES_PASSWORD` y `APP_PORT`. No hay `SESSION_TTL_DAYS` ni
  sesión de servidor.
- `VERIFICASO_ANON_KEY` es la `anon key` pública del proyecto Supabase de VerificASO (dashboard de
  Supabase → Settings → API). Sin ella, `/api/me` y el regalo responden `503 karma_no_disponible`.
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
