-- =============================================================================
-- Paquito life 3D — Enlaces dinámicos para QR y NFC
-- Cómo usarlo: en Supabase abre "SQL Editor", pega TODO este archivo y presiona "Run".
-- Se puede volver a ejecutar sin perder datos.
-- =============================================================================

-- 1. ADMINISTRADORES ----------------------------------------------------------
-- Solo los usuarios que estén en esta tabla pueden ver y editar enlaces.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

drop policy if exists "admins_select_self" on public.admins;
create policy "admins_select_self" on public.admins
  for select to authenticated using (user_id = auth.uid());

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 2. ENLACES ------------------------------------------------------------------
-- Código corto aleatorio sin caracteres confusos (sin 0, o, 1, l, i).
create or replace function public.random_link_code()
returns text
language plpgsql volatile
set search_path = ''
as $$
declare
  alphabet constant text := '23456789abcdefghjkmnpqrstuvwxyz';
  candidate text;
begin
  loop
    candidate := '';
    for i in 1..6 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.links where code = candidate);
  end loop;
  return candidate;
end;
$$;

create table if not exists public.links (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default public.random_link_code(),
  title text not null,
  client text,
  destination text not null,
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint links_code_format check (code ~ '^[a-z0-9][a-z0-9-]{2,31}$'),
  constraint links_title_length check (char_length(title) between 1 and 120),
  constraint links_client_length check (client is null or char_length(client) <= 120),
  -- Solo http(s): evita enlaces "javascript:" u otros esquemas peligrosos.
  constraint links_destination_format check (
    destination ~* '^https?://[^[:space:]]+$' and char_length(destination) <= 2048
  ),
  constraint links_notes_length check (notes is null or char_length(notes) <= 1000)
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists links_touch_updated_at on public.links;
create trigger links_touch_updated_at
  before update on public.links
  for each row execute function public.touch_updated_at();

alter table public.links enable row level security;

drop policy if exists "links_admin_all" on public.links;
create policy "links_admin_all" on public.links
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 3. ESCANEOS -----------------------------------------------------------------
create table if not exists public.link_scans (
  id bigint generated always as identity primary key,
  link_id uuid not null references public.links (id) on delete cascade,
  source text not null check (source in ('qr', 'nfc')),
  device text not null default 'otro' check (device in ('ios', 'android', 'otro')),
  scanned_at timestamptz not null default now()
);
create index if not exists link_scans_link_id_idx on public.link_scans (link_id, scanned_at desc);

alter table public.link_scans enable row level security;

drop policy if exists "link_scans_admin_select" on public.link_scans;
create policy "link_scans_admin_select" on public.link_scans
  for select to authenticated using (public.is_admin());

-- 4. RESOLVER UN ENLACE (lo usa paquitolife3d.com.mx/t/<código>) -----------------
-- Público, pero solo devuelve el destino de UN código y registra el escaneo.
-- No permite listar enlaces ni ver los de otros.
create or replace function public.resolve_link(
  p_code text,
  p_source text default 'qr',
  p_device text default 'otro'
)
returns table (destination text, active boolean)
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  l public.links%rowtype;
begin
  select * into l from public.links where code = lower(trim(p_code));
  if not found then
    return;
  end if;

  if l.active then
    insert into public.link_scans (link_id, source, device)
    values (
      l.id,
      case when p_source = 'nfc' then 'nfc' else 'qr' end,
      case when p_device in ('ios', 'android') then p_device else 'otro' end
    );
  end if;

  return query select case when l.active then l.destination end, l.active;
end;
$$;

-- 5. ESTADÍSTICAS ---------------------------------------------------------------
create or replace view public.link_stats
with (security_invoker = true) as
select
  l.id as link_id,
  count(s.id)::int as total,
  (count(s.id) filter (where s.source = 'qr'))::int as qr,
  (count(s.id) filter (where s.source = 'nfc'))::int as nfc,
  max(s.scanned_at) as last_scan
from public.links l
left join public.link_scans s on s.link_id = l.id
group by l.id;

-- 6. PERMISOS -------------------------------------------------------------------
revoke all on public.admins, public.links, public.link_scans, public.link_stats from anon;
grant select on public.admins to authenticated;
grant select, insert, update, delete on public.links to authenticated;
grant select on public.link_scans to authenticated;
grant select on public.link_stats to authenticated;

revoke all on function public.resolve_link(text, text, text) from public;
grant execute on function public.resolve_link(text, text, text) to anon, authenticated;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.random_link_code() from public;
grant execute on function public.random_link_code() to authenticated;
