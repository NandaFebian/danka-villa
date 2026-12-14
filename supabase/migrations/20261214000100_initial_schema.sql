-- M1: skema awal (PRD v3, bagian 9.3)
-- Prinsip:
--   * Tanggal tanpa baris di `availability` = Tersedia.
--   * Primary key (villa_id, date) menjamin satu tanggal hanya punya satu status.
--   * `availability` tidak berisi data pribadi (boleh dibaca publik & Realtime);
--     catatan privat ada di `availability_notes`.

-- ---------------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null,
  role text not null check (role in ('owner','staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
-- hanya boleh ada 1 owner
create unique index one_owner on public.profiles (role) where role = 'owner';

create table public.villas (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description_id text, description_en text,
  rules_id text, rules_en text,
  capacity int not null check (capacity > 0),
  bedrooms int not null default 1 check (bedrooms >= 0),
  bathrooms int not null default 1 check (bathrooms >= 0),
  amenities text[] not null default '{}',
  base_price int not null check (base_price >= 0),    -- Rupiah per malam
  weekend_price int check (weekend_price >= 0),      -- malam yang dimulai hari Jumat & Sabtu
  min_nights int not null default 1 check (min_nights >= 1),
  maps_url text,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.villa_photos (
  id uuid primary key default gen_random_uuid(),
  villa_id uuid not null references public.villas on delete cascade,
  storage_path text not null,
  alt text,
  sort_order int not null default 0
);
create index villa_photos_villa_id_idx on public.villa_photos (villa_id, sort_order);

create table public.seasonal_rates (
  id uuid primary key default gen_random_uuid(),
  villa_id uuid not null references public.villas on delete cascade,
  label text,                                -- mis. "Libur Natal", "Lebaran"
  start_date date not null,                  -- malam pertama (inklusif)
  end_date date not null check (end_date >= start_date), -- malam terakhir (inklusif)
  price int not null check (price >= 0),
  min_nights int check (min_nights >= 1)
);
create index seasonal_rates_villa_id_idx on public.seasonal_rates (villa_id, start_date);

-- PUBLIK: status saja
create table public.availability (
  villa_id uuid not null references public.villas on delete cascade,
  date date not null,
  status text not null check (status in ('booked','blocked')),
  updated_at timestamptz not null default now(),
  primary key (villa_id, date)
);

-- PRIVAT: catatan & sumber booking
create table public.availability_notes (
  villa_id uuid not null,
  date date not null,
  note text,                                 -- data pribadi, mis. nama tamu
  source text check (source in ('direct','ota','other')), -- hanya untuk status booked
  updated_by uuid references public.profiles,
  updated_at timestamptz not null default now(),
  primary key (villa_id, date),
  foreign key (villa_id, date) references public.availability on delete cascade
);

create table public.availability_log (
  id bigint generated always as identity primary key,
  villa_id uuid not null references public.villas on delete cascade,
  date date not null,
  old_status text not null check (old_status in ('available','booked','blocked')),
  new_status text not null check (new_status in ('available','booked','blocked')),
  action text not null default 'set' check (action in ('set','undo')),
  changed_by uuid references public.profiles,
  changed_at timestamptz not null default now()
);
create index availability_log_villa_changed_idx on public.availability_log (villa_id, changed_at desc);

create table public.wa_clicks (
  id bigint generated always as identity primary key,
  villa_id uuid references public.villas on delete set null, -- null = tombol mengambang umum
  lang text not null check (lang in ('id','en')),
  has_dates boolean not null,
  created_at timestamptz not null default now()
);

create table public.settings (
  id int primary key default 1 check (id = 1), -- satu baris saja
  site_name text not null,
  whatsapp_number text not null check (whatsapp_number ~ '^62[0-9]{8,13}$'),
  template_id text not null,
  template_en text not null
);

-- ---------------------------------------------------------------------------
-- Trigger updated_at untuk villas
-- ---------------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger set_updated_at
before update on public.villas
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Helper peran (dipakai RLS & RPC mulai M2)
-- ---------------------------------------------------------------------------

-- Profil aktif dengan peran owner atau staff.
create function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.is_active
      and p.role in ('owner','staff')
  );
$$;

-- Profil aktif dengan peran owner.
create function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.is_active
      and p.role = 'owner'
  );
$$;

revoke execute on function public.is_staff() from public;
revoke execute on function public.is_owner() from public;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.is_owner() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Retensi data (UU PDP): kosongkan catatan untuk tanggal > 12 bulan lalu.
-- Penjadwalan bulanan dengan pg_cron dikerjakan di M6 (lihat DECISIONS.md).
-- ---------------------------------------------------------------------------

create function public.purge_old_notes()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  affected integer;
begin
  update public.availability_notes
     set note = null,
         updated_at = now()
   where note is not null
     and date < (current_date - interval '12 months')::date;
  get diagnostics affected = row_count;
  return affected;
end;
$$;

-- Hanya untuk job terjadwal / service role, tidak untuk klien.
revoke execute on function public.purge_old_notes() from public;

-- ---------------------------------------------------------------------------
-- Row Level Security: aktif di semua tabel.
-- Belum ada policy di M1, jadi anon & authenticated tidak bisa membaca/menulis
-- apa pun (default menolak). Policy per peran (9.4) ditambahkan di M2.
-- ---------------------------------------------------------------------------

alter table public.profiles           enable row level security;
alter table public.villas             enable row level security;
alter table public.villa_photos       enable row level security;
alter table public.seasonal_rates     enable row level security;
alter table public.availability       enable row level security;
alter table public.availability_notes enable row level security;
alter table public.availability_log   enable row level security;
alter table public.wa_clicks          enable row level security;
alter table public.settings           enable row level security;

-- ---------------------------------------------------------------------------
-- Realtime: kalender publik mendengarkan perubahan `availability`.
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.availability;
