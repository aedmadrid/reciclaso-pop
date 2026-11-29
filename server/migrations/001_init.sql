-- Esquema de ReciclASO POP (SPEC sección 5).
-- La BD solo guarda el contenido: artículos, fotos y eventos de karma.
-- El login NO vive aquí: cada petición trae `Authorization: Bearer <access_token
-- de VerificASO>` y el servidor lo valida contra VerificASO (/api/oauth/userinfo).
-- `users` es solo una caché de directorio (para resolver @usuario y pintar el
-- feed); la identidad real siempre es la que devuelve VerificASO.

create table users (
  sub          text primary key,   -- sub de VerificASO, estable
  username     text,               -- sin @, puede cambiar en VerificASO
  display_name text,
  avatar_url   text,               -- picture de VerificASO (?format=png)
  updated_at   timestamptz not null default now()
);

-- Único insensible a mayúsculas para resolver `@Usuario` al regalar.
create unique index users_username_lower_idx on users (lower(username));

create table items (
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

create table item_photos (
  id       uuid primary key default gen_random_uuid(),
  item_id  uuid not null references items(id) on delete cascade,
  position smallint not null check (position between 1 and 3),
  file     text not null,          -- nombre en el volumen de fotos
  bytes    int not null,
  width    int not null,
  height   int not null,
  unique (item_id, position)
);

create table karma_events (
  id           uuid primary key default gen_random_uuid(),
  item_id      uuid not null unique references items(id),  -- 1 evento por item
  giver_sub    text not null references users(sub),
  receiver_sub text not null references users(sub),
  created_at   timestamptz not null default now(),
  check (giver_sub <> receiver_sub)
);
