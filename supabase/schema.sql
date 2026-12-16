-- OK Fishing community schema (Phase 3)
-- Where it runs: Supabase dashboard > SQL Editor > paste this whole file > Run.
-- Safe to re-run: tables use IF NOT EXISTS, policies/functions are dropped and recreated.
--
-- What we store about people (privacy):
--   profiles: display name you choose, role, banned flag, created date.
--   Your email lives only in Supabase Auth (auth.users), never in these public tables.
--   Catch reports are tied to a WATER BODY id, never to GPS coordinates.
--
-- "water_id" is the id the website already uses: curated ids like "kaw-lake",
-- ODWC-listed ids like "odwc-meadowlake-park", or OpenStreetMap ids like "way/123".

-- ---------- Tables ----------
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Angler' check (char_length(display_name) between 2 and 40),
  role         text not null default 'user' check (role in ('user','certified','admin')),
  banned       boolean not null default false,
  created_at   timestamptz not null default now()
);

create table if not exists public.comments (
  id         bigint generated always as identity primary key,
  water_id   text not null check (char_length(water_id) between 1 and 80),
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 2 and 1000),
  status     text not null default 'visible' check (status in ('visible','hidden')),
  created_at timestamptz not null default now()
);
create index if not exists comments_water_idx on public.comments (water_id, created_at desc);

create table if not exists public.catch_reports (
  id          bigint generated always as identity primary key,
  water_id    text not null check (char_length(water_id) between 1 and 80),
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  species     text not null check (species in ('largemouth bass','catfish','trout','crappie','sunfish',
                'gar','paddlefish','white bass','hybrid bass','striped bass','other')),
  caught_on   date not null check (caught_on <= current_date and caught_on > current_date - 60),
  bait        text check (char_length(bait) <= 80),
  note        text check (char_length(note) <= 300),
  status      text not null default 'visible' check (status in ('visible','hidden')),
  created_at  timestamptz not null default now()
);
create index if not exists catch_water_idx on public.catch_reports (water_id, caught_on desc);

create table if not exists public.flags (
  id          bigint generated always as identity primary key,
  target_type text not null check (target_type in ('comment','catch','spot','media')),
  target_id   bigint not null,
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  reason      text not null check (reason in ('spam','rude','unsafe','private property','wrong info','other')),
  created_at  timestamptz not null default now(),
  unique (target_type, target_id, user_id)
);

create table if not exists public.spot_submissions (
  id              bigint generated always as identity primary key,
  user_id         uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name            text not null check (char_length(name) between 2 and 100),
  county          text not null check (char_length(county) between 2 and 40),
  lat             double precision not null check (lat between 33.6 and 37.1),
  lng             double precision not null check (lng between -103.1 and -94.4),
  access_type     text not null check (access_type in ('public','fee','permit')),
  source_url      text not null check (source_url ~ '^https://'),
  description     text check (char_length(description) <= 1000),
  public_attested boolean not null check (public_attested),   -- must tick "this is public / legal access"
  status          text not null default 'pending' check (status in ('pending','approved','rejected','hidden')),
  admin_note      text,
  created_at      timestamptz not null default now()
);

create table if not exists public.certification_requests (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  reason      text not null check (char_length(reason) between 20 and 1000),
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at  timestamptz not null default now()
);

-- Photos, memes and video links for "Best recent spots".
-- Photos/memes are files in the public Storage bucket "media" (max 2 MB, images only).
-- Videos are LINKS (YouTube, TikTok, Instagram, Facebook) to save free storage/bandwidth.
create table if not exists public.media_posts (
  id           bigint generated always as identity primary key,
  water_id     text not null check (char_length(water_id) between 1 and 80),
  user_id      uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind         text not null check (kind in ('photo','meme','video_link')),
  storage_path text check (storage_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$'),
  video_url    text check (video_url ~ '^https://(www\.|m\.)?(youtube\.com|youtu\.be|tiktok\.com|instagram\.com|facebook\.com)/'),
  caption      text check (char_length(caption) <= 200),
  status       text not null default 'pending' check (status in ('pending','visible','hidden')),
  created_at   timestamptz not null default now(),
  check ((kind = 'video_link') = (video_url is not null)),
  check ((kind = 'video_link') or storage_path is not null)
);
create index if not exists media_water_idx on public.media_posts (water_id, created_at desc);

-- ---------- Helper functions ----------
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select case when p.banned then 'banned' else p.role end from public.profiles p where p.id = auth.uid()
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'admin', false)
$$;

-- New sign-up -> profile row (default role 'user').
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Rate limit: max N rows per user per hour in a table (spam protection).
create or replace function public.rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; lim int := tg_argv[0]::int;
begin
  execute format('select count(*) from public.%I where user_id = $1 and created_at > now() - interval ''1 hour''', tg_table_name)
    into n using new.user_id;
  if n >= lim then
    raise exception 'Slow down: limit of % per hour reached', lim;
  end if;
  return new;
end $$;
drop trigger if exists rl_comments on public.comments;
create trigger rl_comments before insert on public.comments for each row execute function public.rate_limit(5);
drop trigger if exists rl_catch on public.catch_reports;
create trigger rl_catch before insert on public.catch_reports for each row execute function public.rate_limit(10);
drop trigger if exists rl_flags on public.flags;
create trigger rl_flags before insert on public.flags for each row execute function public.rate_limit(20);
drop trigger if exists rl_spots on public.spot_submissions;
create trigger rl_spots before insert on public.spot_submissions for each row execute function public.rate_limit(3);
drop trigger if exists rl_cert on public.certification_requests;
create trigger rl_cert before insert on public.certification_requests for each row execute function public.rate_limit(1);

-- Auto-hide: 3 flags from different users hides the item until an admin reviews it.
create or replace function public.auto_hide() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select count(*) into n from public.flags where target_type = new.target_type and target_id = new.target_id;
  if n >= 3 then
    if new.target_type = 'comment' then update public.comments set status = 'hidden' where id = new.target_id;
    elsif new.target_type = 'catch' then update public.catch_reports set status = 'hidden' where id = new.target_id;
    elsif new.target_type = 'spot' then update public.spot_submissions set status = 'hidden' where id = new.target_id and status = 'approved';
    elsif new.target_type = 'media' then update public.media_posts set status = 'hidden' where id = new.target_id;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists flags_auto_hide on public.flags;
create trigger flags_auto_hide after insert on public.flags for each row execute function public.auto_hide();

-- Admin approves a certification request -> user becomes 'certified'.
create or replace function public.apply_certification() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and old.status <> 'approved' then
    update public.profiles set role = 'certified' where id = new.user_id and role = 'user';
  end if;
  return new;
end $$;
drop trigger if exists cert_apply on public.certification_requests;
create trigger cert_apply after update on public.certification_requests for each row execute function public.apply_certification();

-- ---------- Public views ----------
-- Comments with the author's display name (no emails, no user ids).
create or replace view public.comments_public with (security_invoker = true) as
  select c.id, c.water_id, c.body, c.created_at, p.display_name,
         (p.role in ('certified','admin')) as certified
  from public.comments c join public.profiles p on p.id = c.user_id
  where c.status = 'visible' and not p.banned;

-- "Hotspots" from community reports: count of visible reports per water + species, last 21 days.
-- Labeled on the site as "Community reports (not verified)".
create or replace view public.catch_hotspots with (security_invoker = true) as
  select water_id, species, count(*)::int as reports, max(caught_on) as latest
  from public.catch_reports
  where status = 'visible' and caught_on > current_date - 21
  group by water_id, species;

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.comments enable row level security;
alter table public.catch_reports enable row level security;
alter table public.flags enable row level security;
alter table public.spot_submissions enable row level security;
alter table public.certification_requests enable row level security;

-- profiles: anyone can read display names; users can rename themselves only; admins can change role/ban.
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select using (true);
drop policy if exists profiles_self_update on public.profiles;
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- comments
drop policy if exists comments_read on public.comments;
create policy comments_read on public.comments for select
  using (status = 'visible' or user_id = auth.uid() or public.is_admin());
drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments for insert to authenticated
  with check (user_id = auth.uid() and public.my_role() in ('user','certified','admin'));
drop policy if exists comments_delete on public.comments;
create policy comments_delete on public.comments for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists comments_admin_update on public.comments;
create policy comments_admin_update on public.comments for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- catch reports (same rules as comments)
drop policy if exists catch_read on public.catch_reports;
create policy catch_read on public.catch_reports for select
  using (status = 'visible' or user_id = auth.uid() or public.is_admin());
drop policy if exists catch_insert on public.catch_reports;
create policy catch_insert on public.catch_reports for insert to authenticated
  with check (user_id = auth.uid() and public.my_role() in ('user','certified','admin'));
drop policy if exists catch_delete on public.catch_reports;
create policy catch_delete on public.catch_reports for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists catch_admin_update on public.catch_reports;
create policy catch_admin_update on public.catch_reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- flags: signed-in users file them; only admins read them.
drop policy if exists flags_insert on public.flags;
create policy flags_insert on public.flags for insert to authenticated
  with check (user_id = auth.uid() and public.my_role() in ('user','certified','admin'));
drop policy if exists flags_admin_read on public.flags;
create policy flags_admin_read on public.flags for select to authenticated using (public.is_admin());
drop policy if exists flags_admin_delete on public.flags;
create policy flags_admin_delete on public.flags for delete to authenticated using (public.is_admin());

-- spot submissions: only CERTIFIED (or admin) can submit; public sees approved only.
drop policy if exists spots_read on public.spot_submissions;
create policy spots_read on public.spot_submissions for select
  using (status = 'approved' or user_id = auth.uid() or public.is_admin());
drop policy if exists spots_insert on public.spot_submissions;
create policy spots_insert on public.spot_submissions for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and public.my_role() in ('certified','admin'));
drop policy if exists spots_admin_update on public.spot_submissions;
create policy spots_admin_update on public.spot_submissions for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists spots_delete on public.spot_submissions;
create policy spots_delete on public.spot_submissions for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- certification requests: users see/create their own; admins see and decide all.
drop policy if exists cert_read on public.certification_requests;
create policy cert_read on public.certification_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists cert_insert on public.certification_requests;
create policy cert_insert on public.certification_requests for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and public.my_role() = 'user');
drop policy if exists cert_admin_update on public.certification_requests;
create policy cert_admin_update on public.certification_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Column-level grants ----------
-- Non-admins can only change their display_name, even on their own row
-- (stops a user from setting role='admin'). Admin role/ban changes go through set_user_role().
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant update (display_name) on public.profiles to authenticated;

revoke all on public.comments, public.catch_reports, public.flags,
              public.spot_submissions, public.certification_requests from anon, authenticated;
grant select on public.comments, public.catch_reports, public.spot_submissions to anon, authenticated;
grant insert (water_id, body) on public.comments to authenticated;
grant insert (water_id, species, caught_on, bait, note) on public.catch_reports to authenticated;
grant insert (target_type, target_id, reason) on public.flags to authenticated;
grant insert (name, county, lat, lng, access_type, source_url, description, public_attested)
  on public.spot_submissions to authenticated;
grant insert (reason) on public.certification_requests to authenticated;
grant select on public.flags, public.certification_requests to authenticated;
grant delete on public.comments, public.catch_reports, public.spot_submissions, public.flags to authenticated;
grant update (status) on public.comments, public.catch_reports to authenticated;
grant update (status, admin_note) on public.spot_submissions to authenticated;
grant update (status) on public.certification_requests to authenticated;
grant select on public.comments_public, public.catch_hotspots to anon, authenticated;

-- Admin-only: change a user's role or ban flag.
create or replace function public.set_user_role(target uuid, new_role text, new_banned boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if new_role not in ('user','certified','admin') then raise exception 'bad role'; end if;
  update public.profiles set role = new_role, banned = new_banned where id = target;
end $$;
revoke all on function public.set_user_role(uuid, text, boolean) from public, anon;
grant execute on function public.set_user_role(uuid, text, boolean) to authenticated;

-- ---------- Photos, memes, video links ----------
-- New registered users' media waits for an admin (status 'pending').
-- Certified anglers and admins post straight to 'visible'. 3 reports hide anything.
create or replace function public.media_default_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.status := case when public.my_role() in ('certified','admin') then 'visible' else 'pending' end;
  -- a photo must live in the poster's own folder
  if new.storage_path is not null and split_part(new.storage_path, '/', 1) <> new.user_id::text then
    raise exception 'storage_path must start with your user id';
  end if;
  return new;
end $$;
drop trigger if exists media_status on public.media_posts;
create trigger media_status before insert on public.media_posts for each row execute function public.media_default_status();
drop trigger if exists rl_media on public.media_posts;
create trigger rl_media before insert on public.media_posts for each row execute function public.rate_limit(5);

create or replace view public.media_public with (security_invoker = true) as
  select m.id, m.water_id, m.kind, m.storage_path, m.video_url, m.caption, m.created_at, p.display_name,
         (p.role in ('certified','admin')) as certified
  from public.media_posts m join public.profiles p on p.id = m.user_id
  where m.status = 'visible' and not p.banned;

-- "Best recent spots" from anglers: catch reports + visible posts per water, last 14 days.
create or replace view public.best_spots_community with (security_invoker = true) as
  with c as (select water_id, count(*) n from public.catch_reports
             where status = 'visible' and caught_on > current_date - 14 group by water_id),
       m as (select water_id, count(*) n from public.media_posts
             where status = 'visible' and created_at > now() - interval '14 days' group by water_id)
  select coalesce(c.water_id, m.water_id) as water_id,
         coalesce(c.n, 0)::int as catch_reports, coalesce(m.n, 0)::int as posts,
         (coalesce(c.n, 0) + coalesce(m.n, 0))::int as score
  from c full join m on m.water_id = c.water_id
  order by score desc limit 20;

alter table public.media_posts enable row level security;
drop policy if exists media_read on public.media_posts;
create policy media_read on public.media_posts for select
  using (status = 'visible' or user_id = auth.uid() or public.is_admin());
drop policy if exists media_insert on public.media_posts;
create policy media_insert on public.media_posts for insert to authenticated
  with check (user_id = auth.uid() and public.my_role() in ('user','certified','admin'));
drop policy if exists media_delete on public.media_posts;
create policy media_delete on public.media_posts for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists media_admin_update on public.media_posts;
create policy media_admin_update on public.media_posts for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.media_posts from anon, authenticated;
grant select on public.media_posts to anon, authenticated;
grant insert (water_id, kind, storage_path, video_url, caption) on public.media_posts to authenticated;
grant delete on public.media_posts to authenticated;
grant update (status) on public.media_posts to authenticated;
grant select on public.media_public, public.best_spots_community to anon, authenticated;

-- Storage bucket: public read, images only, 2 MB max. Files go in a folder named after the user id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 2097152, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists media_upload on storage.objects;
create policy media_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text
              and public.my_role() in ('user','certified','admin'));
drop policy if exists media_owner_delete on storage.objects;
create policy media_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- Make yourself admin ONCE after you sign up (run in SQL Editor, which bypasses RLS):
--   update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR-EMAIL');
