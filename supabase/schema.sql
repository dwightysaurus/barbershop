-- ════════════════════════════════════════════════════════════════
--  Barbershop booking: Supabase database setup
--  Paste this whole file into Supabase → SQL Editor → New query → Run.
--  Safe to run again: it drops and recreates the functions and policies.
-- ════════════════════════════════════════════════════════════════

-- ── 1. Shop admins ───────────────────────────────────────────────
-- Anyone whose email is in this table can open the Shop dashboard.
create table if not exists public.admins (
  email text primary key check (email = lower(email)),
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- No policies on purpose: the table is only read through is_admin() below.

-- ── 2. Booking codes like BK-7Q2XM ──────────────────────────────
create or replace function public.new_booking_ref()
returns text
language plpgsql
volatile
security definer -- sees every booking, so codes never repeat
set search_path = ''
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  code text;
begin
  loop
    code := 'BK-';
    for i in 1..5 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.bookings b where b.ref = code);
  end loop;
  return code;
end;
$$;

-- ── 3. Bookings ──────────────────────────────────────────────────
create table if not exists public.bookings (
  id          uuid primary key default gen_random_uuid(),
  ref         text not null unique,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (length(trim(name)) between 1 and 100),
  email       text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone       text not null check (phone ~ '^09[0-9]{9}$'),
  barber      text not null check (length(barber) <= 40),
  services    text[] not null check (cardinality(services) between 1 and 10),
  date        date not null,
  time        smallint not null check (time between 0 and 23),
  notes       text not null default '' check (length(notes) <= 300),
  status      text not null default 'Pending'
              check (status in ('Pending', 'Confirmed', 'Checked in', 'Declined', 'Cancelled')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- this version has one shop, so no branch column (removes it if an older setup added one)
alter table public.bookings drop column if exists branch;

-- the ref default refers to the table, so it is set after the table exists
alter table public.bookings alter column ref set default public.new_booking_ref();

-- One active booking per barber per hour: stops double-booking even if two
-- people press Submit at the same moment.
create unique index if not exists bookings_slot_unique
  on public.bookings (barber, date, time)
  where status not in ('Declined', 'Cancelled');

create index if not exists bookings_user_idx on public.bookings (user_id);
create index if not exists bookings_date_idx on public.bookings (date);

-- keep updated_at fresh
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists bookings_touch on public.bookings;
create trigger bookings_touch before update on public.bookings
  for each row execute function public.touch_updated_at();

-- ── 4. Helper functions ─────────────────────────────────────────
-- true when the signed-in user's email is in public.admins
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- Booked times for one day. Returns only barber + hour, never names,
-- so the booking form can grey out times without exposing anyone's details.
drop function if exists public.taken_slots(date, text[]);
create or replace function public.taken_slots(p_date date)
returns table (barber text, "time" smallint)
language sql
stable
security definer
set search_path = ''
as $$
  select b.barber, b.time
  from public.bookings b
  where b.date = p_date
    and b.status not in ('Declined', 'Cancelled');
$$;

-- Customers can cancel their own booking up to 2 hours before the slot.
-- (Times are Philippine time.)
create or replace function public.cancel_booking(p_ref text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
begin
  select * into b from public.bookings where ref = p_ref and user_id = auth.uid();
  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  if b.status not in ('Pending', 'Confirmed') then
    raise exception 'This booking can no longer be cancelled' using errcode = 'P0001';
  end if;
  if (b.date + make_interval(hours => b.time)) - interval '2 hours'
     < (now() at time zone 'Asia/Manila') then
    raise exception 'Bookings can only be cancelled up to 2 hours before the slot' using errcode = 'P0001';
  end if;
  update public.bookings set status = 'Cancelled' where id = b.id;
end;
$$;

-- ── 5. Row level security ───────────────────────────────────────
alter table public.bookings enable row level security;

drop policy if exists "customers create own pending bookings" on public.bookings;
drop policy if exists "customers read own bookings" on public.bookings;
drop policy if exists "admins read all bookings" on public.bookings;
drop policy if exists "admins update bookings" on public.bookings;

-- A signed-in customer may only create a Pending booking for themself,
-- for today or later. See the comments inside for which sign-ins count.
create policy "customers create own pending bookings"
  on public.bookings for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'Pending'
    and date >= (now() at time zone 'Asia/Manila')::date
    and (
      -- the email the customer verified with a code…
      lower(email) = lower(auth.jwt() ->> 'email')
      -- …or testing mode: booking without email (Supabase anonymous sign-in)
      or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
      -- …or shop staff adding a booking for a walk-in
      or public.is_admin()
    )
  );

create policy "customers read own bookings"
  on public.bookings for select to authenticated
  using (user_id = auth.uid());

create policy "admins read all bookings"
  on public.bookings for select to authenticated
  using (public.is_admin());

create policy "admins update bookings"
  on public.bookings for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ── 6. Permissions ──────────────────────────────────────────────
revoke all on public.bookings from anon;
grant select, insert, update on public.bookings to authenticated;
revoke all on function public.new_booking_ref() from public;
grant execute on function public.new_booking_ref() to authenticated;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.cancel_booking(text) from public;
grant execute on function public.cancel_booking(text) to authenticated;
grant execute on function public.taken_slots(date) to anon, authenticated;


-- ── 7. Shop content: info, services, barbers (edited from the dashboard) ──
create table if not exists public.shop_settings (
  id          smallint primary key default 1 check (id = 1),  -- always one row
  name        text not null default 'Barbershop' check (length(name) between 1 and 40),
  tagline     text not null default '' check (length(tagline) <= 120),
  hero_title  text not null default '' check (length(hero_title) <= 80),
  hero_text   text not null default '' check (length(hero_text) <= 240),
  address     text not null default '' check (length(address) <= 160),
  phone       text not null default '' check (length(phone) <= 30),
  email       text not null default '' check (length(email) <= 80),
  open_hour   smallint not null default 10 check (open_hour between 0 and 23),
  close_hour  smallint not null default 20 check (close_hour between 1 and 24),
  closed_days smallint[] not null default '{}',
  policy      text[] not null default '{}',
  updated_at  timestamptz not null default now(),
  check (close_hour > open_hour)
);

create table if not exists public.services (
  id          text primary key default gen_random_uuid()::text,
  category    text not null check (length(category) between 1 and 40),
  name        text not null check (length(name) between 1 and 60),
  description text not null default '' check (length(description) <= 100),
  price       integer not null check (price between 0 and 1000000),
  active      boolean not null default true,
  sort        integer not null default 0,
  updated_at  timestamptz not null default now()
);

create table if not exists public.barbers (
  id          text primary key default gen_random_uuid()::text,
  name        text not null check (length(name) between 1 and 60),
  role        text not null default '' check (length(role) <= 60),
  specialty   text not null default '' check (length(specialty) <= 80),
  photo_url   text not null default '' check (photo_url = '' or photo_url ~ '^https://'),
  active      boolean not null default true,
  sort        integer not null default 0,
  updated_at  timestamptz not null default now()
);

drop trigger if exists shop_settings_touch on public.shop_settings;
create trigger shop_settings_touch before update on public.shop_settings for each row execute function public.touch_updated_at();
drop trigger if exists services_touch on public.services;
create trigger services_touch before update on public.services for each row execute function public.touch_updated_at();
drop trigger if exists barbers_touch on public.barbers;
create trigger barbers_touch before update on public.barbers for each row execute function public.touch_updated_at();

alter table public.shop_settings enable row level security;
alter table public.services enable row level security;
alter table public.barbers enable row level security;

drop policy if exists "anyone reads shop settings" on public.shop_settings;
drop policy if exists "admins update shop settings" on public.shop_settings;
create policy "anyone reads shop settings" on public.shop_settings for select to anon, authenticated using (true);
create policy "admins update shop settings" on public.shop_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "visitors read active services" on public.services;
drop policy if exists "signed-in read services" on public.services;
drop policy if exists "admins manage services" on public.services;
create policy "visitors read active services" on public.services for select to anon using (active);
create policy "signed-in read services" on public.services for select to authenticated using (active or public.is_admin());
create policy "admins manage services" on public.services for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "visitors read active barbers" on public.barbers;
drop policy if exists "signed-in read barbers" on public.barbers;
drop policy if exists "admins manage barbers" on public.barbers;
create policy "visitors read active barbers" on public.barbers for select to anon using (active);
create policy "signed-in read barbers" on public.barbers for select to authenticated using (active or public.is_admin());
create policy "admins manage barbers" on public.barbers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.shop_settings, public.services, public.barbers to anon, authenticated;
grant update on public.shop_settings to authenticated;
grant insert, update, delete on public.services, public.barbers to authenticated;

-- Starting content (only added the first time; edit it from the dashboard afterwards)
insert into public.shop_settings (id, name, tagline, hero_title, hero_text, address, phone, email, open_hour, close_hour, closed_days, policy)
values (1, 'Barbershop',
  'Clean cuts and proper grooming, by appointment or walk-in.',
  'Book your next haircut in a minute.',
  'Pick a service, a barber and a time. You''ll get a QR pass to show at the counter.',
  '123 Rizal Street, Poblacion, Your City', '0917 123 4567', 'hello@yourbarbershop.ph',
  10, 20, '{}',
  array['Arrive 10 minutes early. Slots are held for 10 minutes.',
        'Cancel for free up to 2 hours before your time.',
        'Show your QR pass at the counter to check in.'])
on conflict (id) do nothing;

insert into public.services (id, category, name, description, price, sort)
select * from (values
  ('mens', 'Haircuts', 'Men''s Haircut', 'Cut, neck shave and styling', 200, 1),
  ('prem', 'Haircuts', 'Premium Haircut', 'Adds shampoo and hot towel', 350, 2),
  ('kids', 'Haircuts', 'Kid''s Haircut', '7 years old and below', 180, 3),
  ('beard', 'Beard & shave', 'Beard Trim', 'Shape-up with a straight razor', 150, 4),
  ('shave', 'Beard & shave', 'Hot Towel Shave', 'Hot towel, lather and razor', 200, 5),
  ('combo', 'Packages', 'Haircut + Shave', 'Men''s haircut and hot towel shave', 400, 6),
  ('signature', 'Packages', 'Signature Package', 'Premium cut, shave, scalp treatment, massage', 1000, 7),
  ('color', 'Color', 'Hair Color', 'Price may vary by hair length', 700, 8)
) as v(id, category, name, description, price, sort)
where not exists (select 1 from public.services);

insert into public.barbers (id, name, role, specialty, sort)
select * from (values
  ('ken', 'Ken Zoda', 'Senior barber', 'Fades and textured crops', 1),
  ('marco', 'Marco Reyes', 'Master barber', 'Classic cuts and shaves', 2),
  ('jun', 'Jun Dela Cruz', 'Barber', 'Kids cuts and designs', 3),
  ('paolo', 'Paolo Santos', 'Barber', 'Color and styling', 4)
) as v(id, name, role, specialty, sort)
where not exists (select 1 from public.barbers);

-- ── 8. Barber photos (Supabase Storage) ─────────────────────────
-- Public bucket: anyone can view photos, only admins can upload or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('barber-photos', 'barber-photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "admins upload barber photos" on storage.objects;
drop policy if exists "admins update barber photos" on storage.objects;
drop policy if exists "admins delete barber photos" on storage.objects;
create policy "admins upload barber photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'barber-photos' and public.is_admin());
create policy "admins update barber photos" on storage.objects for update to authenticated
  using (bucket_id = 'barber-photos' and public.is_admin());
create policy "admins delete barber photos" on storage.objects for delete to authenticated
  using (bucket_id = 'barber-photos' and public.is_admin());

-- Bookings: also accept only active barbers and services (checked by the database)
create or replace function public.check_booking_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.barbers where id = new.barber and active) then
    raise exception 'That barber is not taking bookings' using errcode = 'P0001';
  end if;
  if exists (select 1 from unnest(new.services) s where not exists (select 1 from public.services v where v.id = s and v.active)) then
    raise exception 'That service is not available' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists bookings_check_items on public.bookings;
create trigger bookings_check_items before insert on public.bookings
  for each row execute function public.check_booking_items();

-- ── 9. Live updates for the dashboard ───────────────────────────
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bookings'
  ) then
    alter publication supabase_realtime add table public.bookings;
  end if;
end;
$$;

-- ── 10. Make yourself an admin ───────────────────────────────────
-- Change the email below to the shop owner's email, then run this line.
-- Add more lines for other staff who should see the dashboard.
insert into public.admins (email) values (lower('owner@yourbarbershop.ph'))
on conflict do nothing;
