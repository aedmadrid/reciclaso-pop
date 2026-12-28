-- Reportes de materiales por usuarios con sesión de VerificASO.
-- Un usuario solo puede reportar un mismo material una vez.

create table if not exists item_reports (
  id           uuid primary key default gen_random_uuid(),
  item_id      uuid not null references items(id) on delete cascade,
  reporter_sub text not null references users(sub),
  reason       text,
  created_at   timestamptz not null default now(),
  unique (item_id, reporter_sub)
);

create index if not exists item_reports_item_id_idx on item_reports (item_id);
