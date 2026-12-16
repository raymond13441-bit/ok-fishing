-- Pond rentals MVP (Phase 4) — DO NOT RUN until Ray decides to offer pond listings
-- and has talked to a lawyer/insurance agent (see docs/COMMUNITY-AND-PONDS-PLAN.md).
-- Requires supabase/schema.sql first.
-- MVP = listings + an inquiry form. No booking, no payments, no exact address in public.

create table if not exists public.pond_listings (
  id               bigint generated always as identity primary key,
  owner_id         uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title            text not null check (char_length(title) between 4 and 100),
  county           text not null check (char_length(county) between 2 and 40),
  nearest_town     text not null check (char_length(nearest_town) between 2 and 60),
  -- Approximate location only (rounded to ~1 km) so the exact gate is not public.
  approx_lat       numeric(5,2) not null check (approx_lat between 33.6 and 37.1),
  approx_lng       numeric(6,2) not null check (approx_lng between -103.1 and -94.4),
  acres            numeric(6,2) check (acres > 0 and acres < 5000),
  species          text[] not null default '{}',
  rules            text check (char_length(rules) <= 2000),      -- catch & release, boats, etc.
  price_note       text check (char_length(price_note) <= 200),  -- free text, e.g. "$20/day per person"
  amenities        text[] not null default '{}',
  photo_paths      text[] not null default '{}' check (cardinality(photo_paths) <= 6), -- Supabase Storage paths
  license_notice_ack boolean not null check (license_notice_ack),  -- owner read the ODWC license note
  owner_attests    boolean not null check (owner_attests),          -- "I own or lease this land and may allow fishing"
  verification     text not null default 'unverified' check (verification in ('unverified','verified')),
  status           text not null default 'pending' check (status in ('pending','active','paused','rejected')),
  created_at       timestamptz not null default now()
);

-- Inquiries: only the angler, the pond owner and admins can read them.
create table if not exists public.pond_inquiries (
  id          bigint generated always as identity primary key,
  listing_id  bigint not null references public.pond_listings(id) on delete cascade,
  sender_id   uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  dates_wanted text check (char_length(dates_wanted) <= 100),
  party_size  int check (party_size between 1 and 20),
  message     text not null check (char_length(message) between 10 and 1000),
  contact     text not null check (char_length(contact) between 5 and 120), -- what the sender chooses to share
  status      text not null default 'new' check (status in ('new','replied','closed')),
  created_at  timestamptz not null default now()
);

-- Rate limit by a named user column (listings use owner_id, inquiries use sender_id).
create or replace function public.rate_limit_by() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; lim int := tg_argv[0]::int; col text := tg_argv[1]; who uuid;
begin
  execute format('select ($1).%I', col) into who using new;
  execute format('select count(*) from public.%I where %I = $1 and created_at > now() - interval ''1 hour''', tg_table_name, col)
    into n using who;
  if n >= lim then raise exception 'Slow down: limit of % per hour reached', lim; end if;
  return new;
end $$;
drop trigger if exists rl_listings on public.pond_listings;
create trigger rl_listings before insert on public.pond_listings for each row execute function public.rate_limit_by(2, 'owner_id');
drop trigger if exists rl_inquiries on public.pond_inquiries;
create trigger rl_inquiries before insert on public.pond_inquiries for each row execute function public.rate_limit_by(5, 'sender_id');

alter table public.pond_listings enable row level security;
alter table public.pond_inquiries enable row level security;

drop policy if exists listings_read on public.pond_listings;
create policy listings_read on public.pond_listings for select
  using (status = 'active' or owner_id = auth.uid() or public.is_admin());
drop policy if exists listings_insert on public.pond_listings;
create policy listings_insert on public.pond_listings for insert to authenticated
  with check (owner_id = auth.uid() and status = 'pending' and verification = 'unverified'
              and public.my_role() in ('user','certified','admin'));
drop policy if exists listings_owner_update on public.pond_listings;
create policy listings_owner_update on public.pond_listings for update to authenticated
  using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
drop policy if exists listings_delete on public.pond_listings;
create policy listings_delete on public.pond_listings for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

drop policy if exists inq_insert on public.pond_inquiries;
create policy inq_insert on public.pond_inquiries for insert to authenticated
  with check (sender_id = auth.uid() and public.my_role() in ('user','certified','admin')
              and exists (select 1 from public.pond_listings l where l.id = listing_id and l.status = 'active'));
drop policy if exists inq_read on public.pond_inquiries;
create policy inq_read on public.pond_inquiries for select to authenticated
  using (sender_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.pond_listings l where l.id = listing_id and l.owner_id = auth.uid()));
drop policy if exists inq_owner_update on public.pond_inquiries;
create policy inq_owner_update on public.pond_inquiries for update to authenticated
  using (exists (select 1 from public.pond_listings l where l.id = listing_id and l.owner_id = auth.uid()) or public.is_admin());

revoke all on public.pond_listings, public.pond_inquiries from anon, authenticated;
grant select on public.pond_listings to anon, authenticated;
-- Owners edit content; only admins can set status/verification (column grants + admin function below).
grant insert (title, county, nearest_town, approx_lat, approx_lng, acres, species, rules, price_note,
              amenities, photo_paths, license_notice_ack, owner_attests) on public.pond_listings to authenticated;
grant update (title, rules, price_note, amenities, photo_paths, species, acres) on public.pond_listings to authenticated;
grant delete on public.pond_listings to authenticated;
grant select on public.pond_inquiries to authenticated;
grant insert (listing_id, dates_wanted, party_size, message, contact) on public.pond_inquiries to authenticated;
grant update (status) on public.pond_inquiries to authenticated;

create or replace function public.set_listing_status(listing bigint, new_status text, new_verification text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  update public.pond_listings set status = new_status, verification = new_verification where id = listing;
end $$;
revoke all on function public.set_listing_status(bigint, text, text) from public, anon;
grant execute on function public.set_listing_status(bigint, text, text) to authenticated;
