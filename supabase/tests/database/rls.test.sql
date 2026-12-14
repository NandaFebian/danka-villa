-- Uji hak akses M2 (PRD v3, 9.4 & kriteria selesai M2).
-- Jalankan: npx supabase test db   (butuh Supabase lokal berjalan)
-- Semua data uji dibuat di dalam transaksi dan dibatalkan di akhir.

begin;
create extension if not exists pgtap with schema extensions;

select plan(45);

-- ---------------------------------------------------------------------------
-- Data uji
-- ---------------------------------------------------------------------------

-- Bersihkan profil/villa contoh agar jumlah baris pasti (dibatalkan di akhir).
delete from public.profiles;

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'uji-owner@example.com'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'uji-pegawai@example.com'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'uji-nonaktif@example.com'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'uji-tanpa-profil@example.com');

insert into public.profiles (id, full_name, role, is_active) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Owner Uji', 'owner', true),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'Pegawai Uji', 'staff', true),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'Pegawai Nonaktif', 'staff', false);

delete from public.villas;
insert into public.villas (id, slug, name, capacity, base_price, is_active) values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'uji-aktif', 'Villa Aktif', 4, 1000000, true),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'uji-nonaktif', 'Villa Nonaktif', 4, 1000000, false);

insert into public.villa_photos (villa_id, storage_path) values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'aktif/1.jpg'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'nonaktif/1.jpg');

insert into public.seasonal_rates (villa_id, start_date, end_date, price) values
  ('bbbbbbbb-0000-4000-8000-000000000001', '2027-01-01', '2027-01-03', 2000000),
  ('bbbbbbbb-0000-4000-8000-000000000002', '2027-01-01', '2027-01-03', 2000000);

insert into public.availability (villa_id, date, status) values
  ('bbbbbbbb-0000-4000-8000-000000000001', '2027-02-01', 'booked'),
  ('bbbbbbbb-0000-4000-8000-000000000002', '2027-02-01', 'blocked');

insert into public.availability_notes (villa_id, date, note, source) values
  ('bbbbbbbb-0000-4000-8000-000000000001', '2027-02-01', 'Tamu: Budi', 'direct');

insert into public.availability_log (villa_id, date, old_status, new_status) values
  ('bbbbbbbb-0000-4000-8000-000000000001', '2027-02-01', 'available', 'booked');

insert into public.wa_clicks (villa_id, lang, has_dates) values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'id', true);

-- Helper uji: jalankan perintah tulis dan kembalikan jumlah baris yang berubah.
-- (UPDATE/DELETE yang disaring RLS tidak error, tapi tidak mengubah apa pun.)
create schema rls_test;
grant usage on schema rls_test to anon, authenticated;
create function rls_test.affected(cmd text) returns integer
language plpgsql security invoker as $$
declare n integer;
begin
  execute cmd;
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on function rls_test.affected(text) to anon, authenticated;

-- Masuk sebagai pengguna tertentu (meniru JWT yang dikirim PostgREST).
create function rls_test.login_as(uid uuid) returns void
language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claim.sub', uid::text, true),
         set_config('request.jwt.claims',
           json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

-- ---------------------------------------------------------------------------
-- Publik (anon)
-- ---------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_ok('select * from public.availability_notes', '42501', null,
  'anon tidak bisa membaca availability_notes');
select throws_ok('select * from public.profiles', '42501', null,
  'anon tidak bisa membaca profiles');
select throws_ok('select * from public.availability_log', '42501', null,
  'anon tidak bisa membaca availability_log');
select throws_ok('select * from public.wa_clicks', '42501', null,
  'anon tidak bisa membaca wa_clicks langsung');
select throws_ok($$insert into public.wa_clicks (lang, has_dates) values ('id', false)$$, '42501', null,
  'anon tidak bisa menulis wa_clicks langsung (hanya lewat RPC)');
select results_eq('select slug from public.villas', $$values ('uji-aktif')$$,
  'anon hanya melihat villa aktif');
select is((select count(*)::int from public.villa_photos), 1,
  'anon hanya melihat foto villa aktif');
select is((select count(*)::int from public.seasonal_rates), 1,
  'anon hanya melihat tarif musiman villa aktif');
select is((select count(*)::int from public.availability), 1,
  'anon hanya melihat kalender villa aktif');
select is((select count(*)::int from public.settings), 1,
  'anon bisa membaca pengaturan');
select throws_ok($$insert into public.villas (slug, name, capacity, base_price) values ('x', 'X', 1, 1)$$,
  '42501', null, 'anon tidak bisa menambah villa');
select throws_ok($$insert into public.availability (villa_id, date, status) values ('bbbbbbbb-0000-4000-8000-000000000001', '2027-03-01', 'booked')$$,
  '42501', null, 'anon tidak bisa menulis availability');
select is(public.is_staff(), false, 'anon bukan pegawai');

reset role;

-- ---------------------------------------------------------------------------
-- Pegawai aktif
-- ---------------------------------------------------------------------------
select rls_test.login_as('aaaaaaaa-0000-4000-8000-000000000002');

select is(public.is_staff(), true, 'pegawai: is_staff() benar');
select is(public.is_owner(), false, 'pegawai: is_owner() salah');
select throws_ok($$insert into public.villas (slug, name, capacity, base_price) values ('baru', 'Baru', 2, 500000)$$,
  '42501', null, 'pegawai: menambah villa ditolak database');
select is(rls_test.affected($$update public.villas set base_price = 1 where id = 'bbbbbbbb-0000-4000-8000-000000000001'$$), 0,
  'pegawai: mengubah villa tidak mengubah baris apa pun');
select is(rls_test.affected($$delete from public.villas$$), 0,
  'pegawai: menghapus villa tidak menghapus baris apa pun');
select throws_ok($$insert into public.villa_photos (villa_id, storage_path) values ('bbbbbbbb-0000-4000-8000-000000000001', 'x.jpg')$$,
  '42501', null, 'pegawai: menambah foto ditolak database');
select throws_ok($$insert into public.seasonal_rates (villa_id, start_date, end_date, price) values ('bbbbbbbb-0000-4000-8000-000000000001', '2027-05-01', '2027-05-02', 1)$$,
  '42501', null, 'pegawai: menambah tarif musiman ditolak database');
select is((select count(*)::int from public.villas), 2, 'pegawai: melihat semua villa, termasuk nonaktif');
select is((select count(*)::int from public.availability), 2, 'pegawai: melihat kalender semua villa');
select is((select count(*)::int from public.availability_notes), 1, 'pegawai: bisa membaca catatan');
select throws_ok($$insert into public.availability (villa_id, date, status) values ('bbbbbbbb-0000-4000-8000-000000000001', '2027-03-01', 'booked')$$,
  '42501', null, 'pegawai: menulis availability langsung ditolak (hanya lewat RPC)');
select throws_ok($$update public.availability_notes set note = 'x'$$,
  '42501', null, 'pegawai: mengubah catatan langsung ditolak (hanya lewat RPC)');
select is((select count(*)::int from public.availability_log), 0, 'pegawai: tidak melihat riwayat perubahan');
select is((select count(*)::int from public.wa_clicks), 0, 'pegawai: tidak melihat klik WhatsApp');
select results_eq('select full_name from public.profiles', $$values ('Pegawai Uji')$$,
  'pegawai: hanya melihat profil sendiri');
select is(rls_test.affected($$update public.profiles set role = 'owner' where id = 'aaaaaaaa-0000-4000-8000-000000000002'$$), 0,
  'pegawai: tidak bisa mengubah peran sendiri');
select is(rls_test.affected($$update public.settings set site_name = 'Diretas'$$), 0,
  'pegawai: tidak bisa mengubah pengaturan');

reset role;

-- ---------------------------------------------------------------------------
-- Pegawai nonaktif & pengguna tanpa profil
-- ---------------------------------------------------------------------------
select rls_test.login_as('aaaaaaaa-0000-4000-8000-000000000003');

select is(public.is_staff(), false, 'nonaktif: is_staff() salah');
select is((select count(*)::int from public.availability_notes), 0, 'nonaktif: tidak bisa membaca catatan');
select is((select count(*)::int from public.villas), 1, 'nonaktif: hanya melihat villa aktif seperti publik');
select is((select is_active from public.profiles), false, 'nonaktif: masih bisa membaca profil sendiri (untuk ditolak saat login)');

reset role;
select rls_test.login_as('aaaaaaaa-0000-4000-8000-000000000004');

select is(public.is_staff(), false, 'tanpa profil: is_staff() salah');
select is((select count(*)::int from public.availability_notes), 0, 'tanpa profil: tidak bisa membaca catatan');

reset role;

-- ---------------------------------------------------------------------------
-- Owner
-- ---------------------------------------------------------------------------
select rls_test.login_as('aaaaaaaa-0000-4000-8000-000000000001');

select is(public.is_owner(), true, 'owner: is_owner() benar');
select lives_ok($$insert into public.villas (slug, name, capacity, base_price) values ('villa-baru', 'Villa Baru', 2, 500000)$$,
  'owner: bisa menambah villa');
select is(rls_test.affected($$update public.villas set base_price = 1200000 where id = 'bbbbbbbb-0000-4000-8000-000000000001'$$), 1,
  'owner: bisa mengubah villa');
select is(rls_test.affected($$update public.settings set site_name = 'Danka Villa Baru'$$), 1,
  'owner: bisa mengubah pengaturan');
select is((select count(*)::int from public.profiles), 3, 'owner: melihat semua profil');
select is(rls_test.affected($$update public.profiles set is_active = true where id = 'aaaaaaaa-0000-4000-8000-000000000003'$$), 1,
  'owner: bisa mengubah profil pegawai');
select is((select count(*)::int from public.availability_log), 1, 'owner: melihat riwayat perubahan');
select is((select count(*)::int from public.wa_clicks), 1, 'owner: melihat klik WhatsApp');
select throws_ok($$insert into public.availability (villa_id, date, status) values ('bbbbbbbb-0000-4000-8000-000000000001', '2027-03-01', 'booked')$$,
  '42501', null, 'owner: menulis availability langsung juga ditolak (hanya lewat RPC)');

reset role;

select * from finish();
rollback;
