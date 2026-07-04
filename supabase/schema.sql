-- Run this once in the Supabase SQL editor (Project -> SQL Editor -> New query)
-- after creating your project. See README.md for the full setup order.

create extension if not exists "pgcrypto";

create table if not exists routes (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  origin             text not null,        -- 3-letter IATA code, e.g. 'BLR'
  destination        text not null,        -- 3-letter IATA code, e.g. 'DEL'
  depart_date        date not null,
  return_date        date,                 -- null for one-way
  threshold_price    numeric not null,
  currency           text not null default 'INR',
  active             boolean not null default true,
  last_checked_price numeric,
  last_checked_at    timestamptz,
  last_alerted_price numeric,
  last_alerted_at    timestamptz,
  created_at         timestamptz not null default now()
);

create index if not exists routes_user_id_idx on routes (user_id);
create index if not exists routes_active_idx on routes (active);

alter table routes enable row level security;

-- Each signed-in user can only ever see/change their own rows. With a
-- single-user setup this mainly protects against anyone else who ever
-- signs in (e.g. if you add a second account later).
create policy "select own routes" on routes
  for select using (auth.uid() = user_id);

create policy "insert own routes" on routes
  for insert with check (auth.uid() = user_id);

create policy "update own routes" on routes
  for update using (auth.uid() = user_id);

create policy "delete own routes" on routes
  for delete using (auth.uid() = user_id);

-- Note: the scheduled checker script connects with the service_role key,
-- which bypasses RLS entirely by design - that's how it's able to read
-- and update every user's routes to run the price checks.
