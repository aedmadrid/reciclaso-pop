# ReciclASO POP

Mini app web de la AEDM: feed de materiales que la gente regala, con karma en
VerificASO. Se usa en el navegador y dentro del webview de ASO.app (`?app=1`).

- **Dominio:** https://reciclaso.aedm.org.es
- **Stack:** Expo Router SSR (web) + Fastify + Postgres 16 + `sharp` para fotos.
- **Sesión:** OAuth confidencial de VerificASO con PKCE; el canje del código
  ocurre en el servidor (`/auth/login` → `/auth/callback`). El
  `access_token` vive en `localStorage` (`rso_token`) y viaja como Bearer.
- **Karma:** tablas y RPCs en Supabase de VerificASO
  (`docs/verificaso-karma.sql`, ya aplicado). El Postgres del VPS solo guarda
  `users`, `items`, `item_photos` y `karma_events`.

El producto está detallado en `SPEC.md` y las convenciones del repo en
`AGENTS.md`. En escritorio (≥ 960 px, fuera de `?app=1`) la web usa un layout
tipo Wallapop (cabecera con buscador, filtros, rejilla de tarjetas y ficha en
dos columnas) y, con sesión, la ficha ofrece **Contactar** para abrir el chat
1-1 de ASO.app (`asoapp://chat/user/<@usuario>`).

## Desarrollo local

```bash
bun install
cd server && npm ci && npm run build && cd ..

# Postgres local (opcional: usa el de docker/podman en 55432)
docker compose up -d db

# Build web
npx expo export --platform web

# Rellena server/.env a partir de .env.example.server y arranca:
DATABASE_URL=postgres://postgres:reciclaso_dev@127.0.0.1:55432/reciclaso \
WEB_DIST="$PWD/dist" node server/dist/server.js
```

Abre `http://localhost:3000`. Para que el login funcione en local,
`PUBLIC_ORIGIN=http://localhost:3000` y `OAUTH_CLIENT_ID` /
`OAUTH_CLIENT_SECRET` deben corresponder al cliente `ReciclASO POP` de
VerificASO (redirect URI `http://localhost:3000/auth/callback` registrada).

Comprobaciones:

```bash
npx tsc --noEmit
cd server && npx tsc --noEmit && bun test   # api.test necesita Postgres en 55432
node --test tests/
```

## Despliegue en Coolify

El repo incluye `docker-compose.yml` (servicios `app` + `db` y volúmenes
`photos` y `pgdata`) y `Dockerfile`. En Coolify se crea un recurso **Docker
Compose desde Git** apuntando a este repo (build context raíz,
`docker-compose.yml`).

> El repo `aedmadrid/reciclaso-pop` es privado y en la org `aedmadrid` las
> deploy keys están desactivadas: para que Coolify lo clone hay que hacerlo
> público o conectar un GitHub App. Con "Public GitHub" no basta.

### Variables de entorno (panel de Coolify)

| Variable | Valor |
| --- | --- |
| `POSTGRES_PASSWORD` | aleatoria, larga y alfanumérica (sin `@ : / ?` para no romper la URL) |
| `PUBLIC_ORIGIN` | `https://reciclaso.aedm.org.es` |
| `VERIFICASO_URL` | `https://verificaso.aedm.org.es` |
| `VERIFICASO_SUPABASE_URL` | `https://ibvlczkyeazkrgohlprm.supabase.co` |
| `VERIFICASO_ANON_KEY` | `anon key` pública del proyecto Supabase de VerificASO |
| `OAUTH_CLIENT_ID` | el del cliente `ReciclASO POP` en VerificASO (`sp_cid_…`) |
| `OAUTH_CLIENT_SECRET` | el del mismo cliente (secreto, solo servidor) |
| `POSTGRES_DB` / `POSTGRES_USER` | opcionales, por defecto `reciclaso` |

`DATABASE_URL`, `PHOTOS_DIR`, `PORT`, `NODE_ENV` y `WEB_DIST` los fija el
compose/Dockerfile. Los secretos van solo en Coolify: nunca en el repo.

El cliente OAuth `ReciclASO POP` ya está registrado en VerificASO con:
- `token_endpoint_auth_method = client_secret_post`
- redirect URIs: `http://localhost:3000/auth/callback` y
  `https://reciclaso.aedm.org.es/auth/callback`
- scopes: `identity profile.name profile.username`

### Dominio, proxy y Cloudflare

- En Coolify, dominio del servicio `app`: **`http://reciclaso.aedm.org.es:3000`**
  (en `http`, no `https`: detrás del túnel Cloudflare, Traefik en https entra en
  bucle de redirección; el TLS lo pone Cloudflare).
- DNS: `reciclaso.aedm.org.es` debe ser un CNAME **proxied** a
  `a9230436-2116-429b-b101-e3738f1a1d9c.cfargotunnel.com` (túnel `COOLIFY`).
- Túnel `COOLIFY`: añadir ingress
  `reciclaso.aedm.org.es → http://coolify-proxy:80` (preservando el resto de
  rutas y el `http_status:404` final).
- Healthcheck: `GET /api/health` (el del compose/Dockerfile usa
  `127.0.0.1`, no `localhost`, para evitar el fallo IPv6 `::1`).

### Verificación tras el deploy

```bash
curl -sS https://reciclaso.aedm.org.es/api/health
# {"ok":true,"db":true,"version":"1.0.0"}
curl -sS -o /dev/null -w '%{http_code}\n' https://reciclaso.aedm.org.es/          # 200
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' https://reciclaso.aedm.org.es/auth/login
# 302 hacia https://verificaso.aedm.org.es/oauth/authorize?...
curl -sS https://reciclaso.aedm.org.es/api/feed | head -c 200                     # JSON anónimo sin author
```

Prueba funcional: abrir el feed sin sesión, entrar con VerificASO, publicar un
material con fotos y comprobar que se ve en `/media/:id`; regalar un material y
ver el karma actualizado. Si `/api/me` o el regalo responden 503
`karma_no_disponible`, falta `VERIFICASO_ANON_KEY` o las RPCs de karma no están
aplicadas en Supabase.
