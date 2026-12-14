-- M2: hak akses per peran (PRD v3, bagian 9.4).
--
-- Dua lapis:
--   1. GRANT: peran `anon` dan `authenticated` hanya diberi hak yang memang
--      dipakai. Tabel yang ditulis "hanya lewat RPC" tidak diberi hak tulis
--      sama sekali; RPC `security definer` (M3/M4) yang menulisnya.
--   2. RLS policy: membatasi baris mana yang boleh dibaca/ditulis.
--
-- Helper `is_staff()` / `is_owner()` (migrasi M1) sudah memeriksa `is_active`,
-- jadi akun nonaktif otomatis kehilangan semua hak pegawai/owner.
-- Helper dipanggil dalam `(select ...)` agar dievaluasi sekali per query.

-- ---------------------------------------------------------------------------
-- 1. GRANT
-- ---------------------------------------------------------------------------

-- Mulai dari nol (Supabase memberi hak penuh ke anon & authenticated secara default).
revoke all on table
  public.profiles,
  public.villas,
  public.villa_photos,
  public.seasonal_rates,
  public.availability,
  public.availability_notes,
  public.availability_log,
  public.wa_clicks,
  public.settings
from anon, authenticated;

-- Konten villa: publik baca, owner tulis.
grant select on public.villas, public.villa_photos, public.seasonal_rates to anon;
grant select, insert, update, delete
  on public.villas, public.villa_photos, public.seasonal_rates to authenticated;

-- Kalender: publik & pegawai baca; tulis hanya lewat RPC (M3).
grant select on public.availability to anon, authenticated;
grant select on public.availability_notes to authenticated;

-- Log & klik WA: hanya owner baca; tulis hanya lewat RPC (M3/M4).
grant select on public.availability_log, public.wa_clicks to authenticated;

-- Pengaturan: semua baca, owner ubah. Baris tunggal tidak boleh dihapus.
grant select on public.settings to anon;
grant select, insert, update on public.settings to authenticated;

-- Profil: tidak ada akses anon.
grant select, insert, update, delete on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Policy
-- ---------------------------------------------------------------------------

-- profiles: pegawai baca diri sendiri; owner baca & tulis semua.
create policy "profiles: baca diri sendiri atau owner"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_owner()));

create policy "profiles: owner tambah"
  on public.profiles for insert to authenticated
  with check ((select public.is_owner()));

create policy "profiles: owner ubah"
  on public.profiles for update to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));

create policy "profiles: owner hapus"
  on public.profiles for delete to authenticated
  using ((select public.is_owner()));

-- villas: publik baca villa aktif; pegawai & owner baca semua; owner tulis.
create policy "villas: baca"
  on public.villas for select to anon, authenticated
  using (is_active or (select public.is_staff()));

create policy "villas: owner tambah"
  on public.villas for insert to authenticated
  with check ((select public.is_owner()));

create policy "villas: owner ubah"
  on public.villas for update to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));

create policy "villas: owner hapus"
  on public.villas for delete to authenticated
  using ((select public.is_owner()));

-- villa_photos: ikut status villa.
create policy "villa_photos: baca"
  on public.villa_photos for select to anon, authenticated
  using (
    (select public.is_staff())
    or exists (
      select 1 from public.villas v
      where v.id = villa_photos.villa_id and v.is_active
    )
  );

create policy "villa_photos: owner tambah"
  on public.villa_photos for insert to authenticated
  with check ((select public.is_owner()));

create policy "villa_photos: owner ubah"
  on public.villa_photos for update to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));

create policy "villa_photos: owner hapus"
  on public.villa_photos for delete to authenticated
  using ((select public.is_owner()));

-- seasonal_rates: ikut status villa.
create policy "seasonal_rates: baca"
  on public.seasonal_rates for select to anon, authenticated
  using (
    (select public.is_staff())
    or exists (
      select 1 from public.villas v
      where v.id = seasonal_rates.villa_id and v.is_active
    )
  );

create policy "seasonal_rates: owner tambah"
  on public.seasonal_rates for insert to authenticated
  with check ((select public.is_owner()));

create policy "seasonal_rates: owner ubah"
  on public.seasonal_rates for update to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));

create policy "seasonal_rates: owner hapus"
  on public.seasonal_rates for delete to authenticated
  using ((select public.is_owner()));

-- availability: publik baca (villa aktif); pegawai & owner baca semua.
-- Tidak ada policy tulis: hanya lewat RPC set_availability / restore_availability (M3).
create policy "availability: baca"
  on public.availability for select to anon, authenticated
  using (
    (select public.is_staff())
    or exists (
      select 1 from public.villas v
      where v.id = availability.villa_id and v.is_active
    )
  );

-- availability_notes: data pribadi, hanya pegawai & owner aktif. Tulis lewat RPC.
create policy "availability_notes: pegawai baca"
  on public.availability_notes for select to authenticated
  using ((select public.is_staff()));

-- availability_log: hanya owner baca. Ditulis oleh RPC.
create policy "availability_log: owner baca"
  on public.availability_log for select to authenticated
  using ((select public.is_owner()));

-- wa_clicks: hanya owner baca. Ditulis oleh RPC log_wa_click (M4).
create policy "wa_clicks: owner baca"
  on public.wa_clicks for select to authenticated
  using ((select public.is_owner()));

-- settings: semua baca; owner tambah & ubah.
create policy "settings: baca"
  on public.settings for select to anon, authenticated
  using (true);

create policy "settings: owner tambah"
  on public.settings for insert to authenticated
  with check ((select public.is_owner()));

create policy "settings: owner ubah"
  on public.settings for update to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));
