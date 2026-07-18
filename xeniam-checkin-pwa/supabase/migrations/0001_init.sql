-- Xeniam Field Check-In: schema, haversine trigger, RLS.
-- Trust model: visits are append-only and the server computes distance_m/flagged
-- itself so a compromised client can't lie about how far off the pin it was.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  role text not null check (role in ('admin', 'salesman')),
  phone text,
  active boolean not null default true
);

alter table profiles enable row level security;

create policy "profiles: read own row"
  on profiles for select
  using (id = auth.uid());

create policy "profiles: admin reads all"
  on profiles for select
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));

create policy "profiles: admin updates all"
  on profiles for update
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));

-- ---------------------------------------------------------------------------
-- outlets
-- ---------------------------------------------------------------------------
create table outlets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('chemist', 'doctor', 'stockist')),
  lat double precision not null,
  lng double precision not null,
  area text,
  status text not null default 'self_reported' check (status in ('verified', 'self_reported')),
  created_by uuid not null references profiles (id),
  created_at timestamptz not null default now()
);

alter table outlets enable row level security;

create policy "outlets: any authenticated user reads all"
  on outlets for select
  using (auth.uid() is not null);

create policy "outlets: salesman inserts as self_reported"
  on outlets for insert
  with check (
    created_by = auth.uid()
    and status = 'self_reported'
  );

create policy "outlets: admin updates all"
  on outlets for update
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));

create policy "outlets: admin deletes all"
  on outlets for delete
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));

-- ---------------------------------------------------------------------------
-- visits (append-only: no update/delete policy for anyone)
-- ---------------------------------------------------------------------------
create table visits (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references outlets (id),
  salesman_id uuid not null references profiles (id),
  lat double precision not null,
  lng double precision not null,
  accuracy_m double precision not null,
  distance_m double precision,
  flagged boolean not null default false,
  outcome text not null check (outcome in ('order', 'no_order', 'not_available', 'revisit')),
  notes text,
  photo_url text,
  captured_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index visits_salesman_created_at_idx on visits (salesman_id, created_at);
create index visits_outlet_created_at_idx on visits (outlet_id, created_at);
create index visits_flagged_idx on visits (flagged) where flagged;

alter table visits enable row level security;

create policy "visits: salesman inserts own"
  on visits for insert
  with check (salesman_id = auth.uid());

create policy "visits: salesman reads own"
  on visits for select
  using (salesman_id = auth.uid());

create policy "visits: admin reads all"
  on visits for select
  using (exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin'));

-- No update/delete policies on visits for anyone (including admin) — append-only
-- is the whole trust model, so the table intentionally has no mutation path.

-- ---------------------------------------------------------------------------
-- haversine distance + flag trigger
-- ---------------------------------------------------------------------------
create function haversine_meters(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision
language sql
immutable
as $$
  select 2 * 6371000 * asin(
    sqrt(
      sin(radians(lat2 - lat1) / 2) ^ 2
      + cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lng2 - lng1) / 2) ^ 2
    )
  )
$$;

create function set_visit_distance_and_flag()
returns trigger
language plpgsql
as $$
declare
  outlet_lat double precision;
  outlet_lng double precision;
begin
  select lat, lng into outlet_lat, outlet_lng from outlets where id = new.outlet_id;

  new.distance_m := haversine_meters(new.lat, new.lng, outlet_lat, outlet_lng);
  new.flagged := new.distance_m > 200;

  return new;
end;
$$;

create trigger visits_set_distance_and_flag
  before insert on visits
  for each row
  execute function set_visit_distance_and_flag();

-- ---------------------------------------------------------------------------
-- storage buckets (photos)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('visit-photos', 'visit-photos', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('outlet-photos', 'outlet-photos', true)
on conflict (id) do nothing;

create policy "visit-photos: authenticated upload"
  on storage.objects for insert
  with check (bucket_id = 'visit-photos' and auth.uid() is not null);

create policy "visit-photos: public read"
  on storage.objects for select
  using (bucket_id = 'visit-photos');

create policy "outlet-photos: authenticated upload"
  on storage.objects for insert
  with check (bucket_id = 'outlet-photos' and auth.uid() is not null);

create policy "outlet-photos: public read"
  on storage.objects for select
  using (bucket_id = 'outlet-photos');
