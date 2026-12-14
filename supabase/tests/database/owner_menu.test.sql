-- Uji menu owner M5 (PRD v3, 9.2, 9.4 & kriteria selesai M5):
--   ringkasan bulanan cocok dengan kalender & wa_clicks, hanya untuk owner;
--   foto villa hanya bisa diunggah/dihapus owner (Storage);
--   owner bisa menambah villa sampai terlihat publik; pegawai ditolak database.
-- Jalankan: npm run test:db   (butuh Supabase lokal berjalan)
-- Semua data uji dibuat di dalam transaksi dan dibatalkan di akhir.

begin;
create extension if not exists pgtap with schema extensions;

select plan(30);

-- ---------------------------------------------------------------------------
-- Data uji
-- ---------------------------------------------------------------------------
delete from public.profiles;
delete from public.wa_clicks;
delete from public.villas;

insert into auth.users (id, email) values
  ('cccccccc-0000-4000-8000-000000000001', 'uji-owner-m5@example.com'),
  ('cccccccc-0000-4000-8000-000000000002', 'uji-pegawai-m5@example.com');
insert into public.profiles (id, full_name, role, is_active) values
  ('cccccccc-0000-4000-8000-000000000001', 'Owner Uji', 'owner', true),
  ('cccccccc-0000-4000-8000-000000000002', 'Pegawai Uji', 'staff', true);

insert into public.villas (id, slug, name, capacity, base_price, is_active, sort_order) values
  ('dddddddd-0000-4000-8000-000000000001', 'uji-a', 'Villa A', 4, 1000000, true, 1),
  ('dddddddd-0000-4000-8000-000000000002', 'uji-b', 'Villa B', 4, 1000000, false, 2);

-- Kalender Desember 2026 (malam = tanggal).
insert into public.availability (villa_id, date, status) values
  ('dddddddd-0000-4000-8000-000000000001', '2026-11-30', 'booked'),   -- bulan lain
  ('dddddddd-0000-4000-8000-000000000001', '2026-12-01', 'booked'),
  ('dddddddd-0000-4000-8000-000000000001', '2026-12-02', 'booked'),
  ('dddddddd-0000-4000-8000-000000000001', '2026-12-03', 'booked'),
  ('dddddddd-0000-4000-8000-000000000001', '2026-12-31', 'booked'),
  ('dddddddd-0000-4000-8000-000000000001', '2026-12-20', 'blocked'),  -- bukan booked
  ('dddddddd-0000-4000-8000-000000000001', '2027-01-01', 'booked'),   -- bulan lain
  ('dddddddd-0000-4000-8000-000000000002', '2026-12-10', 'booked');
insert into public.availability_notes (villa_id, date, note, source) values
  ('dddddddd-0000-4000-8000-000000000001', '2026-12-01', 'Tamu Budi', 'direct'),
  ('dddddddd-0000-4000-8000-000000000001', '2026-12-02', 'Tamu Budi', 'direct'),
  ('dddddddd-0000-4000-8000-000000000001', '2026-12-03', null, 'ota'),
  ('dddddddd-0000-4000-8000-000000000001', '2026-12-31', 'tanpa sumber', null),
  ('dddddddd-0000-4000-8000-000000000002', '2026-12-10', null, 'other');

-- Klik WhatsApp; batas bulan dihitung di WITA (UTC+8).
insert into public.wa_clicks (villa_id, lang, has_dates, created_at) values
  ('dddddddd-0000-4000-8000-000000000001', 'id', true,  '2026-12-01 00:30+08'), -- 30 Nov di UTC
  ('dddddddd-0000-4000-8000-000000000001', 'en', false, '2026-12-15 12:00+08'),
  ('dddddddd-0000-4000-8000-000000000001', 'id', true,  '2026-12-31 23:30+08'),
  ('dddddddd-0000-4000-8000-000000000001', 'id', true,  '2027-01-01 00:10+08'), -- Januari
  ('dddddddd-0000-4000-8000-000000000001', 'id', true,  '2026-11-30 23:50+08'), -- November
  (null,                                   'id', false, '2026-12-05 09:00+08'),
  (null,                                   'en', false, '2026-12-06 09:00+08');

create schema m5_test;
grant usage on schema m5_test to anon, authenticated;
create function m5_test.login_as(uid uuid) returns void
language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', uid::text, true),
         set_config('request.jwt.claims',
           json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create function m5_test.affected(cmd text) returns integer
language plpgsql security invoker as $$
declare n integer;
begin
  execute cmd;
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on all functions in schema m5_test to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Ringkasan bulanan sebagai owner
-- ---------------------------------------------------------------------------
select m5_test.login_as('cccccccc-0000-4000-8000-000000000001');

select results_eq(
  $$select villa_id, booked_nights, nights_direct, nights_ota, nights_other, nights_no_source,
           wa_clicks, wa_clicks_with_dates
      from public.get_monthly_summary('2026-12-01', 'Asia/Makassar')$$,
  $$values
      ('dddddddd-0000-4000-8000-000000000001'::uuid, 4, 2, 1, 0, 1, 3, 2),
      ('dddddddd-0000-4000-8000-000000000002'::uuid, 1, 0, 0, 1, 0, 0, 0),
      (null::uuid, 0, 0, 0, 0, 0, 2, 0)$$,
  'ringkasan Desember: malam per sumber & klik per villa (WITA), plus klik umum');

select is(
  (select sum(booked_nights)::int from public.get_monthly_summary('2026-12-15', 'Asia/Makassar')),
  (select count(*)::int from public.availability
     where status = 'booked' and date >= '2026-12-01' and date < '2027-01-01'),
  'total malam Sudah Dipesan sama dengan kalender (tanggal di tengah bulan pun diterima)');

select is(
  (select sum(wa_clicks)::int from public.get_monthly_summary('2026-12-01', 'Asia/Makassar')),
  (select count(*)::int from public.wa_clicks
     where created_at >= '2026-12-01 00:00+08' and created_at < '2027-01-01 00:00+08'),
  'total klik sama dengan wa_clicks bulan itu');

select is(
  (select wa_clicks from public.get_monthly_summary('2026-12-01', 'UTC')
     where villa_id = 'dddddddd-0000-4000-8000-000000000001'),
  3,
  'zona waktu menggeser batas bulan (UTC: klik 1 Des 00.30 WITA masuk November, 1 Jan 00.10 WITA masuk Desember)');

select results_eq(
  $$select villa_name, is_active from public.get_monthly_summary('2026-12-01', 'Asia/Makassar')$$,
  $$values ('Villa A'::text, true), ('Villa B'::text, false), (null::text, null::boolean)$$,
  'villa nonaktif ikut, urut sort_order; baris terakhir = tombol mengambang');

select is(
  (select sum(booked_nights)::int from public.get_monthly_summary('2027-01-01', 'Asia/Makassar')),
  1, 'ringkasan Januari hanya menghitung malam Januari');

select throws_ok(
  $$select * from public.get_monthly_summary('2026-12-01', 'Planet/Mars')$$,
  '22023', 'INVALID_TIMEZONE', 'zona waktu tak dikenal ditolak');
select throws_ok(
  $$select * from public.get_monthly_summary(null, 'Asia/Makassar')$$,
  '22023', 'INVALID_MONTH', 'bulan kosong ditolak');

-- Owner menambah villa baru sampai bisa tampil publik (kriteria M5).
select lives_ok(
  $$insert into public.villas (id, slug, name, capacity, base_price, is_active)
    values ('dddddddd-0000-4000-8000-000000000009', 'villa-baru', 'Villa Baru', 6, 2000000, true)$$,
  'owner bisa menambah villa');
select lives_ok(
  $$insert into public.villa_photos (villa_id, storage_path, alt, sort_order)
    values ('dddddddd-0000-4000-8000-000000000009', 'dddddddd-0000-4000-8000-000000000009/a.webp', 'Kolam', 0)$$,
  'owner bisa menambah foto villa');
select lives_ok(
  $$insert into public.seasonal_rates (villa_id, label, start_date, end_date, price, min_nights)
    values ('dddddddd-0000-4000-8000-000000000009', 'Lebaran', '2027-03-20', '2027-03-25', 3000000, 2)$$,
  'owner bisa menambah tarif musiman');
select is(
  m5_test.affected($$update public.settings set site_name = 'Danka Uji', whatsapp_number = '6281111111111' where id = 1$$),
  1, 'owner bisa mengubah pengaturan');
select throws_ok(
  $$update public.settings set whatsapp_number = '081234' where id = 1$$,
  '23514', null, 'nomor WhatsApp yang tidak diawali 62 ditolak database');
select throws_ok(
  $$insert into public.villas (slug, name, capacity, base_price) values ('villa-baru', 'Kembar', 2, 1)$$,
  '23505', null, 'slug villa harus unik');

-- Storage: owner unggah & hapus foto.
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('villa-photos', 'dddddddd-0000-4000-8000-000000000009/a.webp')$$,
  'owner bisa mengunggah foto ke bucket villa-photos');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('lain', 'x.webp')$$,
  '42501', null, 'owner tidak bisa mengunggah ke bucket lain');
select is(
  m5_test.affected($$delete from storage.objects where bucket_id = 'villa-photos' and name = 'dddddddd-0000-4000-8000-000000000009/a.webp'$$),
  1, 'owner bisa menghapus foto');
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('villa-photos', 'dddddddd-0000-4000-8000-000000000009/b.webp')$$,
  'owner mengunggah foto kedua (untuk uji pegawai)');
reset role;

-- ---------------------------------------------------------------------------
-- Pegawai
-- ---------------------------------------------------------------------------
select m5_test.login_as('cccccccc-0000-4000-8000-000000000002');

select throws_ok(
  $$select * from public.get_monthly_summary('2026-12-01', 'Asia/Makassar')$$,
  '42501', 'NOT_OWNER', 'pegawai tidak bisa membuka ringkasan');
select throws_ok(
  $$insert into public.villas (slug, name, capacity, base_price) values ('x', 'X', 1, 1)$$,
  '42501', null, 'pegawai tidak bisa menambah villa (ditolak database)');
select throws_ok(
  $$insert into public.villa_photos (villa_id, storage_path) values ('dddddddd-0000-4000-8000-000000000001', 'x.webp')$$,
  '42501', null, 'pegawai tidak bisa menambah foto');
select throws_ok(
  $$insert into public.seasonal_rates (villa_id, start_date, end_date, price) values ('dddddddd-0000-4000-8000-000000000001', '2027-01-01', '2027-01-02', 1)$$,
  '42501', null, 'pegawai tidak bisa menambah tarif musiman');
select is(
  m5_test.affected($$update public.settings set site_name = 'Diubah pegawai' where id = 1$$),
  0, 'pegawai tidak bisa mengubah pengaturan');
select is(
  m5_test.affected($$update public.profiles set is_active = false where role = 'staff'$$),
  0, 'pegawai tidak bisa mengubah profil');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('villa-photos', 'pegawai.webp')$$,
  '42501', null, 'pegawai tidak bisa mengunggah foto');
select is(
  m5_test.affected($$delete from storage.objects where bucket_id = 'villa-photos'$$),
  0, 'pegawai tidak bisa menghapus foto');
reset role;

-- ---------------------------------------------------------------------------
-- Tamu (anon)
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(
  $$select * from public.get_monthly_summary('2026-12-01', 'Asia/Makassar')$$,
  '42501', null, 'anon tidak bisa memanggil ringkasan');
select results_eq(
  $$select slug from public.villas where slug = 'villa-baru'$$,
  $$values ('villa-baru'::text)$$,
  'villa baru yang aktif langsung terlihat publik');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('villa-photos', 'anon.webp')$$,
  '42501', null, 'anon tidak bisa mengunggah foto');
reset role;

select results_eq(
  $$select public, allowed_mime_types from storage.buckets where id = 'villa-photos'$$,
  $$values (true, array['image/webp', 'image/jpeg']::text[])$$,
  'bucket villa-photos publik & hanya menerima WebP/JPEG');

select * from finish();
rollback;
