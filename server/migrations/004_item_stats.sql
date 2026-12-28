-- Visitas únicas por usuario/día y conteo de favoritos por material.

create table if not exists item_views (
  item_id    uuid not null references items(id) on delete cascade,
  viewer_key text not null,
  view_date  date not null default current_date,
  created_at timestamptz not null default now(),
  primary key (item_id, viewer_key, view_date)
);

create index if not exists item_views_item_id_idx on item_views (item_id);

create table if not exists item_favorites (
  item_id    uuid not null references items(id) on delete cascade,
  user_key   text not null,
  created_at timestamptz not null default now(),
  primary key (item_id, user_key)
);

create index if not exists item_favorites_item_id_idx on item_favorites (item_id);
