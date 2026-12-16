-- Instant Photoshopper: tickets, messages, admin gate, RPCs
-- Safe to re-run: IF NOT EXISTS / OR REPLACE where possible

create table if not exists public.ps_admins (
  user_id uuid primary key
);

create table if not exists public.ps_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_no bigint generated always as identity (start with 1001),
  user_id uuid not null unique references auth.users on delete cascade,
  name text,
  email text,
  country text,
  request text not null,
  photos int not null default 0,
  videos int not null default 0,
  alias text not null,
  status text not null default 'new' check (status in ('new','paid','closed')),
  price_usd numeric check (price_usd is null or price_usd between 12 and 1000),
  seen_at timestamptz default now(),
  emailed_at timestamptz,
  admin_mailed boolean not null default false,
  last_message_at timestamptz default now()
);

-- Ensure ticket_no exists if table was created earlier without it
do $$ begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'ps_tickets' and column_name = 'ticket_no'
  ) then
    alter table public.ps_tickets
      add column ticket_no bigint generated always as identity (start with 1001);
  end if;
end $$;

create table if not exists public.ps_messages (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references public.ps_tickets on delete cascade,
  from_admin boolean not null default false,
  body text check (body is null or char_length(body) <= 4000),
  file_key text,
  file_name text,
  created_at timestamptz default now()
);

create index if not exists ps_messages_ticket_id_id_desc on public.ps_messages (ticket_id, id desc);

create or replace function public.ps_is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.ps_admins where user_id = auth.uid()) $$;

create or replace function public.ps_can_chat(t uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select public.ps_is_admin() or exists(
  select 1 from public.ps_tickets
  where id = t and user_id = auth.uid() and status = 'paid'
) $$;

create or replace function public.ps_submit(
  p_request text,
  p_photos int,
  p_videos int,
  p_country text
) returns void
language plpgsql security definer set search_path = public as $$
declare u auth.users;
begin
  select * into u from auth.users where id = auth.uid();
  if u.id is null then raise exception 'Sign in first'; end if;
  insert into public.ps_tickets (user_id, name, email, country, request, photos, videos, alias)
  values (
    u.id,
    coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1)),
    u.email,
    left(coalesce(p_country, ''), 60),
    left(p_request, 3000),
    greatest(coalesce(p_photos, 0), 0),
    greatest(coalesce(p_videos, 0), 0),
    (array['Aisha','Daniel','Maya','Ryan','Sofia','Arjun','Lena','Omar'])[1 + floor(random()*8)::int]
  )
  on conflict (user_id) do update set
    request = excluded.request,
    photos = excluded.photos,
    videos = excluded.videos,
    country = excluded.country,
    status = 'new',
    price_usd = null,
    admin_mailed = false,
    last_message_at = now()
  where public.ps_tickets.status = 'closed';
end $$;

create or replace function public.ps_my_chat()
returns table(id uuid, alias text, status text, ticket_no bigint)
language sql stable security definer set search_path = public as
$$ select id, alias, status, ticket_no from public.ps_tickets where user_id = auth.uid() $$;

create or replace function public.ps_seen() returns void
language sql security definer set search_path = public as
$$ update public.ps_tickets set seen_at = now() where user_id = auth.uid() $$;

create or replace function public.ps_touch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.ps_tickets set last_message_at = now() where id = new.ticket_id;
  return new;
end $$;

drop trigger if exists ps_touch on public.ps_messages;
create trigger ps_touch after insert on public.ps_messages
for each row execute function public.ps_touch();

alter table public.ps_admins enable row level security;
alter table public.ps_tickets enable row level security;
alter table public.ps_messages enable row level security;

drop policy if exists admin_all on public.ps_tickets;
create policy admin_all on public.ps_tickets for all
  using (public.ps_is_admin()) with check (public.ps_is_admin());

drop policy if exists read_msg on public.ps_messages;
create policy read_msg on public.ps_messages for select
  using (public.ps_can_chat(ticket_id));

drop policy if exists send_msg on public.ps_messages;
create policy send_msg on public.ps_messages for insert with check (
  public.ps_can_chat(ticket_id)
  and from_admin = public.ps_is_admin()
  and (file_key is null or file_key like ('ps/' || ticket_id::text || '/%'))
);

do $$ begin
  alter publication supabase_realtime add table public.ps_messages;
exception when duplicate_object then null;
end $$;
