-- Karma de ReciclASO POP en VerificASO.
--
-- APLICAR: pega este fichero en el SQL Editor de Supabase (proyecto VerificASO).
-- No va en el repo de aso-portal: lo versiona ReciclASO POP en `docs/`.
--
-- QUÉ:
--   * `public.reciclaso_karma`: contadores por usuario (given/recibido).
--   * `public.reciclaso_karma_ledger`: un evento por item regalado (auditoría e
--     idempotencia: `item_id` único, el doble clic no mueve el karma dos veces).
--   * RPCs SECURITY DEFINER con el mismo patrón que `app_horario_get/save`:
--       app_reciclaso_karma_get(p_token_hash)              → karma propio
--       app_reciclaso_karma_public(p_username)             → karma público
--       app_reciclaso_gift(p_token_hash, p_item_id, p_receiver)
--         → mueve el karma de un regalo (idempotente por item)
--
-- El `total` no se almacena: siempre es 5 + given − received (puede ser negativo).
-- ADITIVO.

-- ── Tablas ───────────────────────────────────────────────────────────────────
create table if not exists public.reciclaso_karma (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  given int not null default 0,
  received int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.reciclaso_karma_ledger (
  item_id uuid primary key,
  giver uuid not null references public.profiles(id) on delete cascade,
  receiver uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (giver <> receiver)
);

-- Solo las funciones acceden (igual que el resto de RPCs de app): RLS sin
-- políticas = denegado por defecto; `service_role` sigue pasando.
alter table public.reciclaso_karma enable row level security;
alter table public.reciclaso_karma_ledger enable row level security;

-- ── Karma propio (con sesión) ────────────────────────────────────────────────
create or replace function public.app_reciclaso_karma_get(p_token_hash text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $f$
declare
  v_uid uuid;
  v_given int := 0;
  v_received int := 0;
begin
  select t.user_id into v_uid
    from public.oauth_tokens t
   where t.token_hash = p_token_hash
     and t.revoked_at is null
     and t.expires_at > now()
   limit 1;
  if v_uid is null then return null; end if;

  select coalesce(k.given, 0), coalesce(k.received, 0)
    into v_given, v_received
    from public.reciclaso_karma k
   where k.user_id = v_uid;

  return jsonb_build_object(
    'given', v_given,
    'received', v_received,
    'total', 5 + v_given - v_received
  );
end;
$f$;

-- ── Karma público por @usuario (sin sesión; el karma es público por diseño) ──
create or replace function public.app_reciclaso_karma_public(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $f$
declare
  v_uid uuid;
  v_username text;
  v_given int := 0;
  v_received int := 0;
begin
  if p_username is null or btrim(p_username) = '' then return null; end if;

  select p.id, p.username into v_uid, v_username
    from public.profiles p
   where lower(p.username) = lower(btrim(p_username))
   limit 1;
  if v_uid is null then return null; end if;

  select coalesce(k.given, 0), coalesce(k.received, 0)
    into v_given, v_received
    from public.reciclaso_karma k
   where k.user_id = v_uid;

  return jsonb_build_object(
    'user_id', v_uid,
    'username', v_username,
    'given', v_given,
    'received', v_received,
    'total', 5 + v_given - v_received
  );
end;
$f$;

-- ── Regalo: mueve el karma en UNA transacción, idempotente por item ──────────
create or replace function public.app_reciclaso_gift(
  p_token_hash text,
  p_item_id uuid,
  p_receiver text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $f$
declare
  v_giver uuid;
  v_receiver uuid;
  v_receiver_name text;
  v_given int;
  v_received int;
  v_existing boolean := false;
begin
  select t.user_id into v_giver
    from public.oauth_tokens t
   where t.token_hash = p_token_hash
     and t.revoked_at is null
     and t.expires_at > now()
   limit 1;
  if v_giver is null then return null; end if;

  if p_receiver is null or btrim(p_receiver) = '' then
    return jsonb_build_object('error', 'receptor_invalido');
  end if;

  -- El receptor puede ser el sub (uuid) o el @usuario (con o sin @).
  begin
    if btrim(p_receiver)::uuid = v_giver then
      return jsonb_build_object('error', 'autoregalo');
    end if;
    v_receiver := btrim(p_receiver)::uuid;
  exception when invalid_text_representation then
    v_receiver := null;
  end;

  if v_receiver is null then
    select p.id into v_receiver
      from public.profiles p
     where lower(p.username) = lower(btrim(btrim(p_receiver), '@'))
     limit 1;
  end if;

  if v_receiver is null then
    return jsonb_build_object('error', 'receptor_desconocido');
  end if;
  if v_receiver = v_giver then
    return jsonb_build_object('error', 'autoregalo');
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_receiver) then
    return jsonb_build_object('error', 'receptor_desconocido');
  end if;

  -- Idempotente: si el item ya movió karma, se devuelve lo que hay.
  insert into public.reciclaso_karma_ledger (item_id, giver, receiver)
  values (p_item_id, v_giver, v_receiver)
  on conflict (item_id) do nothing;

  if not found then
    v_existing := true;
  else
    insert into public.reciclaso_karma (user_id, given, received)
    values (v_giver, 1, 0)
    on conflict (user_id) do update
      set given = public.reciclaso_karma.given + 1,
          updated_at = now();

    insert into public.reciclaso_karma (user_id, given, received)
    values (v_receiver, 0, 1)
    on conflict (user_id) do update
      set received = public.reciclaso_karma.received + 1,
          updated_at = now();
  end if;

  select k.given, k.received into v_given, v_received
    from public.reciclaso_karma k
   where k.user_id = v_giver;
  select p.username into v_receiver_name
    from public.profiles p where p.id = v_receiver;

  return jsonb_build_object(
    'moved', not v_existing,
    'giver', jsonb_build_object(
      'given', coalesce(v_given, 0),
      'received', coalesce(
        (select k.received from public.reciclaso_karma k where k.user_id = v_giver), 0),
      'total', 5 + coalesce(v_given, 0) - coalesce(
        (select k.received from public.reciclaso_karma k where k.user_id = v_giver), 0)
    ),
    'receiver', jsonb_build_object(
      'user_id', v_receiver,
      'username', v_receiver_name
    )
  );
end;
$f$;

-- ── Ranking público de karma (usuarios con más karma) ────────────────────────
create or replace function public.app_reciclaso_karma_top(p_limit int default 20)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $f$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'username', username,
        'given', given,
        'received', received,
        'total', 5 + given - received
      )
      order by (5 + given - received) desc, given desc, username asc
    ),
    '[]'::jsonb
  )
  from (
    select p.username, coalesce(k.given, 0) as given, coalesce(k.received, 0) as received
      from public.profiles p
      left join public.reciclaso_karma k on k.user_id = p.id
     where p.username is not null and btrim(p.username) <> ''
     order by (5 + coalesce(k.given, 0) - coalesce(k.received, 0)) desc,
              coalesce(k.given, 0) desc,
              p.username asc
     limit greatest(1, least(coalesce(p_limit, 20), 100))
  ) t;
$f$;

-- ── ¿Es admin de VerificASO? (para moderar ReciclASO POP) ────────────────────
create or replace function public.app_reciclaso_is_admin(p_token_hash text)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $f$
  select coalesce(bool_or(p.is_admin), false)
    from public.oauth_tokens t
    join public.profiles p on p.id = t.user_id
   where t.token_hash = p_token_hash
     and t.revoked_at is null
     and t.expires_at > now();
$f$;

-- ── Identidad completa a partir del hash del token (aunque el token de ASO.app
--    no traiga scope profile.username) ───────────────────────────────────────
create or replace function public.app_reciclaso_identity(p_token_hash text)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $f$
  select jsonb_build_object(
    'sub', p.id,
    'username', p.username,
    'display_name', nullif(btrim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellido, '')), '')
  )
  from public.oauth_tokens t
  join public.profiles p on p.id = t.user_id
  where t.token_hash = p_token_hash
    and t.revoked_at is null
    and t.expires_at > now()
  limit 1;
$f$;

-- ── Permisos ─────────────────────────────────────────────────────────────────
revoke all on function public.app_reciclaso_karma_get(text) from public;
revoke all on function public.app_reciclaso_karma_public(text) from public;
revoke all on function public.app_reciclaso_gift(text, uuid, text) from public;
grant execute on function public.app_reciclaso_karma_get(text) to anon, authenticated;
grant execute on function public.app_reciclaso_karma_public(text) to anon, authenticated;
grant execute on function public.app_reciclaso_gift(text, uuid, text) to anon, authenticated;
revoke all on function public.app_reciclaso_karma_top(int) from public;
grant execute on function public.app_reciclaso_karma_top(int) to anon, authenticated;
revoke all on function public.app_reciclaso_is_admin(text) from public;
grant execute on function public.app_reciclaso_is_admin(text) to anon, authenticated;
revoke all on function public.app_reciclaso_identity(text) from public;
grant execute on function public.app_reciclaso_identity(text) to anon, authenticated;
